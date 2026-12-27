import type { PrismaClient } from '@taleshelf/database';
import { TmdbError, anilistMedia, type AnilistMedia } from '@taleshelf/metadata';
import {
  readMediaList,
  type AnimePart,
  type ImportCandidate,
  type ImportPayload,
  type MediaListSource,
} from '@taleshelf/contracts';
import { finishAnime, guessSeasons, planAnime, tvdbShows, unknownEntries } from './anime.js';
import { loadAnimeMap } from './anime-map.js';
import type { ImportMatcher } from './match.js';
import type { ParsedUpload } from './parse.js';

/** Titles for source IDs, by ID. Without AniList the rows wait in the preview with their number. */
async function titlesOf(source: MediaListSource, ids: number[]) {
  const names = new Map<number, AnilistMedia>();
  if (!ids.length) return names;
  try {
    for (const item of await anilistMedia(ids, { type: 'ANIME', by: source })) {
      const id = source === 'anilist' ? item.id : item.malId;
      if (id) names.set(id, item);
    }
  } catch {
    // The preview still offers the search for these rows.
  }
  return names;
}

/** Reads the stored list and plans one row per film or show. */
export async function readAnime(
  matcher: ImportMatcher,
  source: MediaListSource,
  upload: Uint8Array,
): Promise<ParsedUpload> {
  const list = readMediaList(source, 'anime', Buffer.from(upload).toString('utf8'));
  const map = await loadAnimeMap(matcher.redis);
  const tvdb = new Map<string, string>();
  for (const id of tvdbShows(list, map)) {
    const found = await matcher.cached(['tvdb', id], () => matcher.provider.findTvdb(id));
    if (found.length === 1) tvdb.set(id, String(found[0]!.id));
  }
  const unknown = unknownEntries(list, map, tvdb).map((entry) => entry.id);
  const planned = planAnime(list, map, tvdb, await titlesOf(source, unknown));
  return { ...planned, inputRows: list.entries.length, rejected: 0 };
}

interface Outcome {
  status: 'READY' | 'REVIEW';
  payload: ImportPayload;
  mediaId: string | null;
  candidates: ImportCandidate[];
  message: string | null;
}

/** Matches a planned row and turns its parts into the episodes TMDB knows. */
export async function matchAnime(
  db: PrismaClient,
  matcher: ImportMatcher,
  row: ImportPayload,
): Promise<Outcome> {
  const anime = row.anime!;
  let payload = row;
  let result: Awaited<ReturnType<ImportMatcher['match']>>;
  try {
    result = await matcher.match(payload);
  } catch (error) {
    // The mapping points to a title TMDB has removed: search by name instead.
    if (!(error instanceof TmdbError && error.status === 404) || payload.tmdbId !== anime.tmdbId)
      throw error;
    const { id } = anime;
    const name = id ? (await titlesOf(anime.source, [id])).get(id) : undefined;
    payload = { ...payload, title: name?.titles[0] ?? payload.title, year: name?.year ?? null };
    delete payload.tmdbId;
    result = await matcher.match(payload);
  }
  if (!result.mediaId)
    return {
      status: 'REVIEW',
      payload,
      mediaId: null,
      candidates: result.candidates,
      message: 'Keine eindeutige Zuordnung. Bitte TMDB-Titel auswählen.',
    };
  const mediaId = result.mediaId;
  const media = await db.media.findUniqueOrThrow({
    where: { id: mediaId },
    include: { references: { where: { provider: 'tmdb' } } },
  });
  const tmdbId = media.references[0]!.externalId;
  const own = result.candidates.find((candidate) => candidate.tmdbId === tmdbId);
  const title = own?.title || media.title;
  const year = media.releaseDate?.getUTCFullYear() ?? null;
  payload = { ...payload, tmdbId, title, year };
  const outcome: Outcome = {
    status: 'READY',
    payload,
    mediaId,
    candidates: [
      { tmdbId, title, year },
      ...result.candidates.filter((candidate) => candidate.tmdbId !== tmdbId),
    ],
    message: null,
  };
  if (payload.type === 'MOVIE') return outcome;

  const seasons = async (parts: AnimePart[]) => {
    const wanted = new Set(
      parts.flatMap((part) =>
        part.status === 'PLANNING' ? [] : part.seasons.map((season) => season.season),
      ),
    );
    const rows = await db.season.findMany({
      where: { mediaId },
      select: {
        number: true,
        airDate: true,
        episodeCount: true,
        episodesImportedAt: true,
        episodes: { select: { number: true, airDate: true } },
      },
    });
    const now = new Date();
    return rows.map((season) => ({
      number: season.number,
      year: season.airDate?.getUTCFullYear() ?? null,
      aired: season.episodesImportedAt
        ? season.episodes.filter((episode) => episode.airDate && episode.airDate <= now).length
        : season.airDate && season.airDate <= now
          ? (season.episodeCount ?? 0)
          : 0,
      episodes: wanted.has(season.number) ? season.episodes.map((episode) => episode.number) : [],
    }));
  };
  const usable = anime.tmdbId === tmdbId && anime.parts.every((part) => part.seasons.length);
  const parts = usable ? anime.parts : guessSeasons(anime.parts, await seasons([]));
  // Loads the seasons the parts need; an alternative season TMDB does not have stays unknown.
  await matcher.ensureEpisodes(mediaId, tmdbId, {
    ...payload,
    episodes: [],
    episodeRatings: [],
    seasonRatings: parts.flatMap((part) =>
      part.status === 'PLANNING'
        ? []
        : part.seasons.map((season) => ({ season: season.season, rating: 1 })),
    ),
  });
  const finished = finishAnime(payload, parts, await seasons(parts));
  return { ...outcome, payload: finished.payload, message: finished.message };
}
