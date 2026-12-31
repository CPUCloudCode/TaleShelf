import type { Logger } from 'pino';
import type { PrismaClient } from '@taleshelf/database';
import { persistTitle, TmdbError, type TmdbProvider } from '@taleshelf/metadata';

type Context = {
  db: PrismaClient;
  provider: Pick<TmdbProvider, 'fullDetail'>;
  log: Logger;
  language: string;
  region: string;
};

/** TMDB deletes titles, for example merged duplicates; their ID never comes back. */
export const goneFromTmdb = (error: unknown) => error instanceof TmdbError && error.status === 404;

/**
 * Hourly: full details (also credits and box-office data for the personal statistics) of the
 * titles that were updated longest ago.
 *
 * A single title must not hold up the others: the oldest ones come first, so the next run would
 * start with the same title and stop there again. Whatever cannot be read or stored moves to the
 * end of the line and keeps its stored data. When TMDB itself is not available, the job fails
 * and is repeated; the titles keep their place.
 */
export async function refreshMetadata(context: Context, persist = persistTitle, limit = 50) {
  const { db, provider, log, language, region } = context;
  const references = await db.externalReference.findMany({
    where: {
      provider: 'tmdb',
      media: { metadataUpdatedAt: { lt: new Date(Date.now() - 6 * 3600000) } },
    },
    take: limit,
    orderBy: { media: { metadataUpdatedAt: 'asc' } },
  });
  const result = { updated: 0, gone: 0, failed: 0 };
  for (const { type, externalId, mediaId } of references) {
    let title: Awaited<ReturnType<TmdbProvider['fullDetail']>> | null = null;
    try {
      title = await provider.fullDetail(type, externalId);
    } catch (error) {
      // An answer in an unknown format concerns this title only, everything else concerns TMDB.
      const unreadable = error instanceof Error && error.name === 'ZodError';
      if (!goneFromTmdb(error) && !unreadable) throw error;
      if (unreadable) log.warn({ mediaId, errorType: 'ZodError' }, 'Metadata refresh failed');
      result[unreadable ? 'failed' : 'gone']++;
    }
    if (title)
      try {
        await persist(db, type, title, language, region, { full: true });
        result.updated++;
        continue;
      } catch (error) {
        const errorType = error instanceof Error ? error.name : 'unknown';
        log.warn({ mediaId, errorType }, 'Metadata refresh failed');
        result.failed++;
      }
    // Without a database connection this throws as well, and the job is repeated.
    await db.media.update({ where: { id: mediaId }, data: { metadataUpdatedAt: new Date() } });
  }
  return result;
}
