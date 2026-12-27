import { Controller, Get, Param, Inject, NotFoundException, Req } from '@nestjs/common';
import { ApiTags, ApiParam } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  parseRef,
  refRange,
  slugify,
  type BookPreview,
  type MediaPreview,
} from '@taleshelf/contracts';
import { mediaCard, mediaInclude, openLibraryCoverUrl } from '@taleshelf/metadata';
import { requestLanguage, requestLocale } from '../i18n.js';
import { DB, type PrismaClient } from '../platform.js';

/**
 * Readable addresses (`5923f600-death-of-a-unicorn`) to ids for the title and book pages. Only
 * the id comes back; each page applies its own access rules afterwards. `/preview` adds the public
 * catalog data a link preview shows.
 */
@ApiTags('Catalog')
@Controller('refs')
export class RefsController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}
  @Get('media/:ref')
  @ApiParam({ name: 'ref', description: 'Full id or first eight hex digits plus optional slug' })
  async media(@Param('ref') ref: string) {
    return this.resolve(ref, async (prefix) =>
      (
        await this.db.media.findMany({
          where: { id: refRange(prefix) },
          select: {
            id: true,
            title: true,
            originalTitle: true,
            translations: { select: { title: true } },
          },
          take: 10,
        })
      ).map((row) => ({
        id: row.id,
        // Links use the title in the reader's language.
        titles: [row.title, row.originalTitle ?? '', ...row.translations.map((item) => item.title)],
      })),
    );
  }
  @Get('books/:ref')
  @ApiParam({ name: 'ref', description: 'Full id or first eight hex digits plus optional slug' })
  async book(@Param('ref') ref: string) {
    const resolved = await this.resolve(ref, async (prefix) => {
      const [works, redirects] = await Promise.all([
        this.db.bookWork.findMany({
          where: { id: refRange(prefix) },
          select: { id: true, title: true, translations: true },
          take: 10,
        }),
        this.db.bookWorkRedirect.findMany({
          where: { id: refRange(prefix) },
          select: { id: true, title: true },
          take: 10,
        }),
      ]);
      return [
        ...works.map((row) => ({
          id: row.id,
          // Community translations: {de: {title, description}, …}.
          titles: [
            row.title,
            ...Object.values((row.translations ?? {}) as Record<string, { title?: unknown }>).map(
              (item) => (typeof item?.title === 'string' ? item.title : ''),
            ),
          ],
        })),
        ...redirects.map(({ id, title }) => ({ id, titles: [title] })),
      ];
    });
    const redirected = await this.db.bookWorkRedirect.findUnique({
      where: { id: resolved.id },
      select: { targetId: true },
    });
    return { id: redirected?.targetId ?? resolved.id };
  }
  /**
   * Link previews in messengers; the web server reads them for the head of the page. Only stored
   * data: a preview service following links must never cost a request to TMDB or a book source.
   */
  @Get('media/:ref/preview')
  async mediaPreview(@Req() req: Request, @Param('ref') ref: string): Promise<MediaPreview> {
    const { id } = await this.media(ref);
    const row = await this.db.media.findUnique({
      where: { id },
      include: mediaInclude(requestLanguage(req)),
    });
    if (!row) throw new NotFoundException('Nicht gefunden.');
    const { title, overview, releaseDate, posterPath, backdropPath } = mediaCard(row);
    return { title, year: releaseDate?.slice(0, 4) ?? null, overview, posterPath, backdropPath };
  }
  @Get('books/:ref/preview')
  async bookPreview(@Req() req: Request, @Param('ref') ref: string): Promise<BookPreview> {
    const { id } = await this.book(ref);
    const row = await this.db.bookWork.findUnique({
      where: { id },
      select: {
        title: true,
        authors: true,
        description: true,
        coverUrl: true,
        coverId: true,
        translations: true,
      },
    });
    if (!row) throw new NotFoundException('Nicht gefunden.');
    const own = (
      (row.translations ?? {}) as Record<string, { title?: string; description?: string }>
    )[requestLocale(req)];
    return {
      title: own?.title || row.title,
      authors: row.authors,
      description: own?.description || row.description,
      coverUrl: row.coverUrl ?? openLibraryCoverUrl(row.coverId),
    };
  }
  private async resolve(
    ref: string,
    find: (prefix: string) => Promise<{ id: string; titles: string[] }[]>,
  ): Promise<{ id: string }> {
    const parsed = parseRef(ref);
    if (!parsed) throw new NotFoundException('Nicht gefunden.');
    if ('id' in parsed) return { id: parsed.id };
    const rows = await find(parsed.prefix);
    // A shared prefix is decided by the slug, which links built here always carry.
    const match =
      rows.length === 1
        ? rows[0]
        : rows.find((row) =>
            row.titles.some((title) => !!parsed.slug && slugify(title) === parsed.slug),
          );
    if (!match) throw new NotFoundException('Nicht gefunden.');
    return { id: match.id };
  }
}
