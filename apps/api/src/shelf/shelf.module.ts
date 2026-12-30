import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import {
  SHELF_HISTORY_MAX,
  SHELF_HISTORY_MIN_HOURS,
  shelfBoardInput,
  shelfBoardKind,
  shelfBoards,
  type ProfileShelf,
  type PublishedListTitle,
  type ShelfBoard,
  type ShelfBoardInput,
  type ShelfBoardKind,
  type ShelfHistory,
  type ShelfItem,
  type Visibility,
} from '@taleshelf/contracts';
import type { Prisma } from '@taleshelf/database';
import { AuthModule } from '../auth/auth.module.js';
import { AuthService, type AuthSession } from '../auth/auth.service.js';
import { displayCover } from '../books/serialization.js';
import { requestLanguage } from '../i18n.js';
import { DB, type PrismaClient } from '../platform.js';
import { loadTitles } from '../public-lists/titles.js';
import { SupportService } from '../support/support.service.js';
import {
  canView,
  entryAudience,
  privacyOf,
  refSelect,
  restrictVisibility,
  sectionAccess,
} from '../users/access.js';
import { assertCanPublish } from '../users/sanctions.js';

type ShelfRow = Prisma.ShelfItemGetPayload<object>;
export interface ShelfOwner {
  id: string;
  visibility: Visibility;
  privacy: unknown;
}
export interface ShelfViewer {
  userId: string | null;
  /** May see the library section, and with it ratings. */
  library: boolean;
  language: string;
}

/** A book as its owner has it: title and cover of the chosen edition, where it has them. */
export function inEdition(
  title: PublishedListTitle,
  edition: { title: string; coverId: bigint | null; coverUrl: string | null } | null | undefined,
): PublishedListTitle {
  if (title.kind !== 'book' || !edition) return title;
  return {
    kind: 'book',
    book: {
      ...title.book,
      title: edition.title || title.book.title,
      coverUrl: displayCover(edition.coverId, edition.coverUrl) ?? title.book.coverUrl,
    },
  };
}

/** The rows of a board that leave it for good and stood there long enough to be remembered. */
export function leavingShelf<T extends { createdAt: Date }>(
  before: ReadonlyMap<string, T>,
  staying: readonly string[],
  now = new Date(),
): T[] {
  const latest = now.getTime() - SHELF_HISTORY_MIN_HOURS * 3_600_000;
  return [...before]
    .filter(([id, row]) => !staying.includes(id) && row.createdAt.getTime() <= latest)
    .map(([, row]) => row);
}

/** Earlier titles without those that are back on the shelf. */
export function goneFromShelf<T extends { mediaId: string | null; workId: string | null }>(
  earlier: readonly T[],
  current: readonly { mediaId: string | null; workId: string | null }[],
): T[] {
  const back = new Set(current.map(({ mediaId, workId }) => mediaId ?? workId));
  return earlier.filter(({ mediaId, workId }) => !back.has(mediaId ?? workId));
}

/**
 * The shelf of a profile. It is as visible as the favourites; a title whose library entry is not
 * meant for the viewer is left out.
 */
@Injectable()
export class ShelfService {
  constructor(
    @Inject(DB) private readonly db: PrismaClient,
    @Inject(SupportService) private readonly support: SupportService,
  ) {}

  async read(owner: ShelfOwner, viewer: ShelfViewer): Promise<ProfileShelf> {
    const isSelf = owner.id === viewer.userId;
    const rows = await this.db.shelfItem.findMany({
      where: { userId: owner.id },
      orderBy: { place: 'asc' },
    });
    const media = rows.flatMap(({ mediaId }) => mediaId ?? []);
    const books = rows.flatMap(({ workId }) => workId ?? []);
    const [titles, mediaEntries, bookEntries, audience] = await Promise.all([
      loadTitles(
        this.db,
        [
          ...media.map((id) => ({ kind: 'media' as const, id })),
          ...books.map((id) => ({ kind: 'book' as const, id })),
        ],
        viewer.language,
      ),
      this.db.userMediaEntry.findMany({
        where: { userId: owner.id, mediaId: { in: media } },
        select: { mediaId: true, rating: true, visibility: true },
      }),
      this.db.bookEntry.findMany({
        where: { userId: owner.id, workId: { in: books } },
        select: {
          workId: true,
          rating: true,
          visibility: true,
          edition: { select: { title: true, coverId: true, coverUrl: true } },
        },
      }),
      entryAudience(this.db, viewer.userId, owner.id),
    ]);
    const entries = new Map([
      ...mediaEntries.map(({ mediaId, ...entry }) => [mediaId, entry] as const),
      ...bookEntries.map(({ workId, ...entry }) => [workId, entry] as const),
    ]);
    // The edition the owner chose, as in their library and favourites, not the original work.
    const editions = new Map(bookEntries.map(({ workId, edition }) => [workId, edition]));
    const shared = restrictVisibility(owner.visibility, privacyOf(owner.privacy).favorites);
    const boards = shelfBoards.map((kind): ShelfBoard => {
      const own = rows.filter(({ board }) => board === kind);
      const restricted: string[] = [];
      const items = own.flatMap((row): ShelfItem[] => {
        const id = (row.mediaId ?? row.workId)!;
        const known = titles.get((row.mediaId ? 'media:' : 'book:') + id);
        if (!known) return [];
        const title = inEdition(known, editions.get(id));
        const entry = entries.get(id);
        if (entry && !audience.includes(entry.visibility)) return [];
        // The shelf would show the title to more people than its entry does.
        if (isSelf && entry && restrictVisibility(shared, entry.visibility) !== shared)
          restricted.push(title.kind === 'media' ? title.media.title : title.book.title);
        const noteHidden = row.hiddenAt !== null && row.note !== '';
        const note = isSelf || !noteHidden ? row.note : '';
        return [
          {
            id: row.id,
            place: row.place,
            title,
            note,
            spoiler: row.spoiler && note !== '',
            noteHidden: isSelf && noteHidden,
            rating: viewer.library ? (entry?.rating ?? null) : null,
          },
        ];
      });
      // Others learn nothing about gaps: one of them may be a title they are not meant to see.
      if (!isSelf) items.forEach((item, index) => (item.place = index));
      return { kind, items, restricted };
    });
    return {
      boards: boards.filter(({ items }) => isSelf || items.length),
      audience: isSelf ? shared : null,
    };
  }

  /** Replaces one board. Titles that stay keep their id, and a note hidden by moderation. */
  async save(userId: string, kind: ShelfBoardKind, { items }: ShelfBoardInput) {
    const ids = items.map(({ id }) => id);
    const found =
      kind === 'BOOK'
        ? await this.db.bookWork.count({ where: { id: { in: ids } } })
        : await this.db.media.count({ where: { id: { in: ids }, type: kind } });
    if (found !== ids.length)
      throw new NotFoundException('Titel nicht gefunden. Bitte lade die Seite neu.');
    await this.db.$transaction(async (tx) => {
      // One save at a time, so that two tabs cannot mix their boards.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'shelf:' + userId}, 0))`;
      const where = { userId, board: kind };
      const before = new Map(
        (await tx.shelfItem.findMany({ where })).map((row) => [row.mediaId ?? row.workId!, row]),
      );
      if (items.some(({ id, note }) => note && note !== before.get(id)?.note))
        await assertCanPublish(tx, userId);
      await this.remember(tx, userId, kind, leavingShelf(before, ids));
      await tx.shelfItem.deleteMany({ where });
      await tx.shelfItem.createMany({
        data: items.map(({ id, place, note, spoiler }) => {
          const row = before.get(id);
          return {
            ...(row ? { id: row.id, createdAt: row.createdAt, hiddenAt: row.hiddenAt } : {}),
            userId,
            board: kind,
            place,
            ...(kind === 'BOOK' ? { workId: id } : { mediaId: id }),
            note,
            spoiler: spoiler && note !== '',
          };
        }),
      });
    });
  }

  /** Keeps what leaves the shelf, up to a limit; the oldest titles drop out. */
  private async remember(
    tx: Prisma.TransactionClient,
    userId: string,
    board: ShelfBoardKind,
    rows: ShelfRow[],
  ) {
    if (!rows.length) return;
    await tx.shelfHistory.createMany({
      data: rows.map(({ mediaId, workId, note, createdAt }) => ({
        userId,
        board,
        mediaId,
        workId,
        note,
        since: createdAt,
      })),
    });
    const surplus = await tx.shelfHistory.findMany({
      where: { userId },
      orderBy: [{ until: 'desc' }, { id: 'asc' }],
      skip: SHELF_HISTORY_MAX,
      select: { id: true },
    });
    if (surplus.length)
      await tx.shelfHistory.deleteMany({ where: { id: { in: surplus.map(({ id }) => id) } } });
  }

  /** What used to stand on the own shelf, newest first. */
  async history(userId: string, language: string): Promise<ShelfHistory> {
    const [earlier, current] = await Promise.all([
      this.db.shelfHistory.findMany({
        where: { userId },
        orderBy: [{ until: 'desc' }, { id: 'asc' }],
        take: SHELF_HISTORY_MAX,
      }),
      this.db.shelfItem.findMany({
        where: { userId },
        select: { mediaId: true, workId: true },
      }),
    ]);
    const rows = goneFromShelf(earlier, current);
    const titles = await loadTitles(
      this.db,
      rows.map((row) =>
        row.mediaId
          ? { kind: 'media' as const, id: row.mediaId }
          : { kind: 'book' as const, id: row.workId! },
      ),
      language,
    );
    return {
      items: rows.flatMap((row) => {
        const title = titles.get(row.mediaId ? 'media:' + row.mediaId : 'book:' + row.workId);
        return title
          ? [
              {
                id: row.id,
                kind: shelfBoardKind.parse(row.board),
                title,
                note: row.note,
                since: row.since.toISOString(),
                until: row.until.toISOString(),
              },
            ]
          : [];
      }),
    };
  }
  async forget(userId: string, id: string) {
    const { count } = z.uuid().safeParse(id).success
      ? await this.db.shelfHistory.deleteMany({ where: { id, userId } })
      : { count: 0 };
    if (!count) throw new NotFoundException('Titel nicht gefunden.');
  }

  /** Reports a note the reporter can see. */
  async report(session: AuthSession, id: string, body: unknown, language: string) {
    const row = z.uuid().safeParse(id).success
      ? await this.db.shelfItem.findUnique({
          where: { id },
          select: { user: { select: refSelect } },
        })
      : null;
    if (!row || !(await this.shows(session.userId, row.user, id, language)))
      throw new NotFoundException('Text nicht gefunden.');
    return this.support.reportShelfNote(
      session,
      { id, userId: row.user.id, username: row.user.username },
      body,
    );
  }
  private async shows(userId: string, owner: ShelfOwner, id: string, language: string) {
    if (!(await canView(this.db, userId, owner))) return false;
    const access = await sectionAccess(this.db, userId, owner);
    if (!access.favorites) return false;
    const { boards } = await this.read(owner, { userId, library: false, language });
    return boards.some(({ items }) => items.some((item) => item.id === id && item.note));
  }
}

@ApiTags('Shelf')
@ApiCookieAuth()
@Controller()
class ShelfController {
  constructor(
    @Inject(ShelfService) private readonly shelf: ShelfService,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}
  /** Titles that used to stand on the own shelf; private. */
  @Get('me/shelf/history') async history(@Req() req: Request): Promise<ShelfHistory> {
    const { userId } = await this.auth.require(req);
    return this.shelf.history(userId, requestLanguage(req));
  }
  @Delete('me/shelf/history/:id') @HttpCode(204) async forget(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    const { userId } = await this.auth.require(req);
    await this.shelf.forget(userId, id);
  }
  /** Saves one board of the own shelf from left to right. */
  @Put('me/shelf/:board') @HttpCode(204) async save(
    @Req() req: Request,
    @Param('board') board: string,
    @Body() body: unknown,
  ) {
    const { userId } = await this.auth.require(req);
    const kind = shelfBoardKind.safeParse(board);
    const input = shelfBoardInput.safeParse(body);
    if (!kind.success || !input.success)
      throw new BadRequestException(
        input.error?.issues.find(({ code }) => code === 'custom')?.message ??
          'Bitte prüfe deine Angaben.',
      );
    await this.shelf.save(userId, kind.data, input.data);
  }
  @Post('shelf/:id/reports') @HttpCode(201) async report(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const session = await this.auth.require(req);
    return this.shelf.report(session, id, body, requestLanguage(req));
  }
}
@Module({
  imports: [AuthModule],
  controllers: [ShelfController],
  providers: [ShelfService, SupportService],
  exports: [ShelfService],
})
export class ShelfModule {}
