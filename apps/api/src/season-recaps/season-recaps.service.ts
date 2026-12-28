import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
import {
  SEASON_RECAP_LIMITS,
  type Locale,
  type SeasonRecapCreateInput,
  type SeasonRecapDetail,
  type SeasonRecapGaps,
  type SeasonRecapItem,
  type SeasonRecapProposal,
  type SeasonRecapProposalList,
  type SeasonRecapsForTitle,
  type SeasonRecapUpdateInput,
  type seasonRecapVoteInput,
  type ViewingRouteMedia,
  type ViewingRouteStatus,
  type ViewingRouteVerdict,
} from '@taleshelf/contracts';
import type { Prisma } from '@taleshelf/database';
import type { AuthSession } from '../auth/auth.service.js';
import { CatalogService } from '../catalog/catalog.module.js';
import { settingsOf } from '../notifications/notifications.module.js';
import { DB, type PrismaClient } from '../platform.js';
import { loadTitles } from '../public-lists/titles.js';
import { SpoilerService } from '../spoilers/spoilers.module.js';
import { lockReportTarget, publishReportOutcome } from '../support/report-outcome.js';
import { SupportService } from '../support/support.service.js';
import { refSelect, toRef } from '../users/access.js';
import { activeRestriction, assertCanPublish } from '../users/sanctions.js';
import { routeTally } from '../viewing-routes/rules.js';
import type { Viewer } from '../viewing-routes/viewing-routes.service.js';
import { bestRecap } from './rules.js';

const PAGE = 20;
const GAPS = 12;
const OPEN: ViewingRouteStatus[] = ['PENDING', 'CHANGES_REQUESTED'];
const NOT_FOUND = 'Staffelrückblick nicht gefunden.';

const include = {
  author: { select: refSelect },
  reviews: { include: { reviewer: { select: refSelect } }, orderBy: { createdAt: 'asc' } },
} as const satisfies Prisma.SeasonRecapInclude;
type Row = Prisma.SeasonRecapGetPayload<{ include: { author: (typeof include)['author'] } }>;
type Tx = Prisma.TransactionClient;
/** What there is one published recap for. */
type Slot = { mediaId: string; season: number; language: string };
const slotOf = ({ mediaId, season, language }: Slot) => ({ mediaId, season, language });
const slotKey = ({ mediaId, season, language }: Slot) => [mediaId, season, language].join(':');
const moderates = (viewer: Viewer) => viewer.admin || viewer.moderator;
const recapId = (value: string) => {
  if (!z.uuid().safeParse(value).success) throw new NotFoundException(NOT_FOUND);
  return value;
};

@Injectable()
export class SeasonRecapsService {
  constructor(
    @Inject(DB) private readonly db: PrismaClient,
    @Inject(CatalogService) private readonly catalog: CatalogService,
    @Inject(SpoilerService) private readonly spoilers: SpoilerService,
    @Inject(SupportService) private readonly support: SupportService,
  ) {}

  /* ───────────── Reading ───────────── */

  private async media(ids: string[], language: string) {
    const titles = await loadTitles(
      this.db,
      ids.map((id) => ({ kind: 'media', id })),
      language,
    );
    return new Map(
      [...titles.values()].flatMap((item): [string, ViewingRouteMedia][] =>
        item.kind === 'media' ? [[item.media.id, item.media]] : [],
      ),
    );
  }
  /**
   * The only way a text leaves the API. Everyone needs the episodes up to its limit, except the
   * author and, where they asked for it, moderation (`reveal`).
   */
  private async items(
    rows: Row[],
    media: Map<string, ViewingRouteMedia>,
    viewerId: string,
    reveal = false,
  ): Promise<SeasonRecapItem[]> {
    const gates = await this.spoilers.evaluate(
      viewerId,
      rows.map((row) => {
        const { id, title, posterPath } = media.get(row.mediaId)!;
        return {
          media: { id, title, posterPath },
          until: { season: row.season, episode: row.episode },
        };
      }),
    );
    return rows.map((row, index) => {
      const gate = reveal || row.authorId === viewerId ? null : (gates[index] ?? null);
      return {
        id: row.id,
        season: row.season,
        episode: row.episode,
        language: row.language as Locale,
        text: gate ? null : row.text,
        gate,
        author: row.author ? toRef(row.author) : null,
        version: row.version,
        publishedAt: row.publishedAt?.toISOString() ?? null,
      };
    });
  }
  /** Every regular season of a series with its recap and what the reader could write. */
  async forTitle(id: string, userId: string, language: string): Promise<SeasonRecapsForTitle> {
    const mediaId = z.uuid().safeParse(id).data;
    const media = mediaId ? await this.media([mediaId], language) : null;
    if (!mediaId || media?.get(mediaId)?.type !== 'TV')
      throw new NotFoundException('Serie nicht gefunden.');
    const [seasons, rows, mine, reached] = await Promise.all([
      this.db.season.findMany({
        where: { mediaId, number: { gt: 0 } },
        orderBy: { number: 'asc' },
        select: { number: true },
      }),
      this.db.seasonRecap.findMany({
        where: { mediaId, status: 'APPROVED' },
        orderBy: { publishedAt: 'desc' },
        include: { author: include.author },
      }),
      this.db.seasonRecap.findMany({
        where: { mediaId, authorId: userId, status: { in: OPEN } },
        orderBy: { createdAt: 'asc' },
        select: { id: true, season: true, language: true, status: true },
      }),
      this.spoilers.reached(userId, mediaId),
    ]);
    const recaps = await this.items(rows, media, userId);
    return {
      seasons: seasons.map(({ number }) => {
        const published = recaps.filter((recap) => recap.season === number);
        return {
          season: number,
          reached: reached(number),
          recap: bestRecap(published, language),
          languages: published.map((recap) => recap.language),
          mine: mine
            .filter((row) => row.season === number)
            .map((row) => ({
              id: row.id,
              language: row.language as Locale,
              status: row.status as ViewingRouteStatus,
            })),
        };
      }),
    };
  }
  /** Seasons the member has seen that nobody retold in their language yet, seen last first. */
  async gaps(userId: string, language: string): Promise<SeasonRecapGaps> {
    const rows = await this.db.$queryRaw<{ mediaId: string; season: number; episode: number }[]>`
      SELECT s."mediaId", s.number AS season, max(e.number)::int AS episode
      FROM "Season" s
      JOIN "Episode" e ON e."seasonId" = s.id
      LEFT JOIN "EpisodeProgress" p ON p."episodeId" = e.id AND p."userId" = ${userId}::uuid
      WHERE s.number > 0
        AND s."mediaId" IN (
          SELECT seen."mediaId" FROM "EpisodeProgress" own
          JOIN "Episode" seen ON seen.id = own."episodeId" WHERE own."userId" = ${userId}::uuid)
        AND NOT EXISTS (
          SELECT 1 FROM "SeasonRecap" r
          WHERE r."mediaId" = s."mediaId" AND r.season = s.number AND r.language = ${language}
            AND (r.status = 'APPROVED'
              OR (r."authorId" = ${userId}::uuid AND r.status IN ('PENDING','CHANGES_REQUESTED'))))
      GROUP BY s.id
      HAVING count(*) = count(p."episodeId")
      ORDER BY max(p."completedAt") DESC, s."mediaId", s.number DESC
      LIMIT ${GAPS * 3}`;
    const media = await this.media(
      rows.map((row) => row.mediaId),
      language,
    );
    const known = rows.filter((row) => media.has(row.mediaId));
    // Seasons before it may have gaps; then the recap could not be written yet.
    const gates = await this.spoilers.evaluate(
      userId,
      known.map((row) => ({ media: media.get(row.mediaId)!, until: row })),
    );
    return {
      items: known
        .filter((_, index) => !gates[index])
        .slice(0, GAPS)
        .map((row) => ({ media: media.get(row.mediaId)!, season: row.season })),
    };
  }
  /** Own proposals of a member, or the review queue (oldest first). Never with a text. */
  async proposals(
    page: number,
    language: string,
    authorId?: string,
  ): Promise<SeasonRecapProposalList> {
    const found = await this.db.seasonRecap.findMany({
      where: authorId ? { authorId } : { status: 'PENDING' },
      orderBy: authorId
        ? [{ createdAt: 'desc' }, { id: 'asc' }]
        : [{ submittedAt: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * PAGE,
      take: PAGE + 1,
      omit: { text: true },
      include,
    });
    const rows = found.slice(0, PAGE);
    const open = rows.filter((row) => OPEN.includes(row.status as ViewingRouteStatus));
    const [media, published] = await Promise.all([
      this.media(
        rows.map((row) => row.mediaId),
        language,
      ),
      open.length
        ? this.db.seasonRecap.findMany({
            where: { status: 'APPROVED', OR: open.map(slotOf) },
            select: { mediaId: true, season: true, language: true },
          })
        : [],
    ]);
    const taken = new Set(published.map(slotKey));
    return {
      items: rows.map((row): SeasonRecapProposal => ({
        id: row.id,
        media: media.get(row.mediaId)!,
        season: row.season,
        episode: row.episode,
        language: row.language as Locale,
        status: row.status as ViewingRouteStatus,
        author: row.author ? toRef(row.author) : null,
        change: open.includes(row) && taken.has(slotKey(row)),
        approvals: routeTally(row, row.reviews).approvals,
        decisionReason: row.decisionReason,
        submittedAt: row.submittedAt.toISOString(),
      })),
      nextPage: found.length > PAGE ? page + 1 : null,
    };
  }
  /** Published recaps are open to members; proposals and older versions are not. */
  async detail(
    id: string,
    viewer: Viewer,
    language: string,
    reveal: boolean,
  ): Promise<SeasonRecapDetail> {
    const row = await this.db.seasonRecap.findUnique({ where: { id: recapId(id) }, include });
    const mine = row?.authorId === viewer.userId;
    const inside = mine || moderates(viewer);
    if (!row || (!inside && row.status !== 'APPROVED')) throw new NotFoundException(NOT_FOUND);
    const current = await this.db.seasonRecap.findFirst({
      where: { ...slotOf(row), status: 'APPROVED', id: { not: row.id } },
      include: { author: include.author },
    });
    const media = await this.media([row.mediaId], language);
    const [recap, other] = await this.items(
      current ? [row, current] : [row],
      media,
      viewer.userId,
      reveal && moderates(viewer),
    );
    const status = row.status as ViewingRouteStatus;
    return {
      recap: recap!,
      media: media.get(row.mediaId)!,
      status,
      revision: row.revision,
      decisionReason: inside ? row.decisionReason : '',
      current: other ?? null,
      reviews: inside
        ? row.reviews.map((review) => ({
            reviewer: toRef(review.reviewer),
            role: review.admin ? 'ADMIN' : 'MODERATOR',
            verdict: review.verdict as ViewingRouteVerdict,
            comment: review.comment,
            createdAt: review.createdAt.toISOString(),
            current: review.revision === row.revision,
          }))
        : [],
      approvals: inside ? routeTally(row, row.reviews).approvals : { admins: 0, moderators: 0 },
      mine,
      canEdit: mine && OPEN.includes(status),
      canReview: status === 'PENDING' && moderates(viewer) && (!mine || viewer.admin),
      canArchive: status === 'APPROVED' && moderates(viewer),
      canPropose: status === 'APPROVED' && !recap!.gate,
    };
  }

  /* ───────────── Proposing ───────────── */

  /** The limit is an episode of the catalog, and the author has seen everything up to it. */
  private async check(userId: string, mediaId: string, season: number, episode: number) {
    const media = await this.db.media.findUnique({
      where: { id: mediaId },
      select: { id: true, title: true, posterPath: true, type: true },
    });
    if (media?.type !== 'TV') throw new BadRequestException('Bitte wähl eine Serie aus.');
    await this.catalog.ensureSeason(mediaId, season);
    const until = { season, episode };
    if (!(await this.spoilers.assertMarks([{ mediaId, until }])))
      throw new BadRequestException(
        'Folge ' + episode + ' gibt es in Staffel ' + season + ' nicht.',
      );
    const [gate] = await this.spoilers.evaluate(userId, [{ media, until }]);
    if (gate)
      throw new ForbiddenException(
        'Einen Rückblick kannst du schreiben, sobald du alles bis zu dieser Folge gesehen hast.',
      );
  }
  private async assertSlotFree(tx: Tx, authorId: string, slot: Slot, except?: string) {
    if (
      await tx.seasonRecap.count({
        where: { authorId, ...slotOf(slot), status: { in: OPEN }, id: { not: except } },
      })
    )
      throw new ConflictException(
        'Für diese Staffel und Sprache hast du schon einen offenen Vorschlag.',
      );
  }
  private async dropDraft(tx: Tx, userId: string, id: string | null) {
    if (id) await tx.editorDraft.deleteMany({ where: { id, userId, kind: 'RECAP' } });
  }
  async create(userId: string, { draftId, ...input }: SeasonRecapCreateInput) {
    await assertCanPublish(this.db, userId);
    await this.check(userId, input.mediaId, input.season, input.episode);
    return this.db.$transaction(async (tx) => {
      // Serializes the submissions of one member, so the limits hold.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      await this.assertSlotFree(tx, userId, input);
      const [open, recent] = await Promise.all([
        tx.seasonRecap.count({ where: { authorId: userId, status: { in: OPEN } } }),
        tx.seasonRecap.count({
          where: { authorId: userId, createdAt: { gt: new Date(Date.now() - 86_400_000) } },
        }),
      ]);
      if (open >= SEASON_RECAP_LIMITS.open)
        throw new HttpException(
          'Du hast schon ' + SEASON_RECAP_LIMITS.open + ' offene Rückblicke.',
          429,
        );
      if (recent >= SEASON_RECAP_LIMITS.perDay)
        throw new HttpException(
          'Maximal ' + SEASON_RECAP_LIMITS.perDay + ' neue Rückblicke pro Tag.',
          429,
        );
      const { id } = await tx.seasonRecap.create({
        data: { ...input, authorId: userId },
        select: { id: true },
      });
      await this.dropDraft(tx, userId, draftId);
      return { id };
    });
  }
  /** Saving is a new revision: earlier approvals no longer count. */
  async update(userId: string, id: string, input: SeasonRecapUpdateInput) {
    await assertCanPublish(this.db, userId);
    const { revision, draftId, ...content } = input;
    const own = await this.db.seasonRecap.findFirst({
      where: { id: recapId(id), authorId: userId },
      select: { mediaId: true, season: true },
    });
    if (!own) throw new NotFoundException(NOT_FOUND);
    await this.check(userId, own.mediaId, own.season, input.episode);
    await this.db.$transaction(async (tx) => {
      // As in `create`: two proposals must not end up in the same place.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      const row = await this.lock(tx, id);
      if (!row || !OPEN.includes(row.status as ViewingRouteStatus))
        throw new ConflictException('Dieser Vorschlag ist schon abgeschlossen.');
      if (row.revision !== revision)
        throw new ConflictException('Der Vorschlag wurde inzwischen geändert. Bitte neu laden.');
      await this.assertSlotFree(tx, userId, { ...own, language: input.language }, id);
      await tx.seasonRecap.update({
        where: { id },
        data: {
          ...content,
          status: 'PENDING',
          revision: { increment: 1 },
          decisionReason: '',
          ...(row.status === 'CHANGES_REQUESTED' ? { submittedAt: new Date() } : {}),
        },
      });
      await this.dropDraft(tx, userId, draftId);
    });
    return { id };
  }
  async withdraw(userId: string, id: string) {
    const { count } = await this.db.seasonRecap.updateMany({
      where: { id: recapId(id), authorId: userId, status: { in: OPEN } },
      data: { status: 'WITHDRAWN' },
    });
    if (!count) throw new NotFoundException('Offener Vorschlag nicht gefunden.');
  }
  /** Only what the reporter can read can be reported. */
  async report(session: AuthSession, id: string, body: unknown) {
    const row = await this.db.seasonRecap.findUnique({
      where: { id: recapId(id) },
      select: {
        authorId: true,
        status: true,
        season: true,
        episode: true,
        media: { select: { id: true, title: true, posterPath: true } },
      },
    });
    if (row?.status !== 'APPROVED') throw new NotFoundException(NOT_FOUND);
    const { media, season, episode } = row;
    const [gate] = await this.spoilers.evaluate(session.userId, [
      { media, until: { season, episode } },
    ]);
    if (gate) throw new NotFoundException(NOT_FOUND);
    return this.support.reportRecap(
      session,
      { id, authorId: row.authorId, season, title: media.title },
      body,
    );
  }

  /* ───────────── Moderation ───────────── */

  private async lock(tx: Tx, id: string) {
    await tx.$queryRaw`SELECT id FROM "SeasonRecap" WHERE id = ${recapId(id)}::uuid FOR UPDATE`;
    return tx.seasonRecap.findUnique({ where: { id } });
  }
  private async notice(
    tx: Tx,
    recap: { id: string; authorId: string | null },
    actorId: string,
    event: 'PUBLISHED' | 'CHANGES_REQUESTED' | 'REJECTED' | 'ARCHIVED',
  ) {
    if (!recap.authorId || recap.authorId === actorId) return;
    const recipient = await tx.user.findUnique({
      where: { id: recap.authorId },
      select: { notificationSettings: true },
    });
    if (!recipient || !settingsOf(recipient.notificationSettings).RECAP_PROPOSAL.app) return;
    await tx.notification.create({
      data: {
        userId: recap.authorId,
        actorId,
        type: 'RECAP_PROPOSAL',
        recapId: recap.id,
        proposalEvent: event,
      },
    });
  }
  async vote(viewer: Viewer, id: string, input: z.infer<typeof seasonRecapVoteInput>) {
    await this.db.$transaction(async (tx) => {
      const row = await this.lock(tx, id);
      if (!row) throw new NotFoundException(NOT_FOUND);
      if (row.status !== 'PENDING')
        throw new ConflictException('Der Vorschlag ist gerade nicht in Prüfung.');
      if (row.authorId === viewer.userId && !viewer.admin)
        throw new ForbiddenException('Eigene Vorschläge prüfen andere.');
      if (row.revision !== input.revision)
        throw new ConflictException('Der Vorschlag wurde inzwischen geändert. Bitte neu laden.');
      const key = { recapId: id, reviewerId: viewer.userId, revision: row.revision };
      const review = { verdict: input.verdict, comment: input.comment, admin: viewer.admin };
      await tx.seasonRecapReview.upsert({
        where: { recapId_reviewerId_revision: key },
        create: { ...key, ...review },
        update: { ...review, createdAt: new Date() },
      });
      const tally = routeTally(
        row,
        await tx.seasonRecapReview.findMany({ where: { recapId: id } }),
      );
      const send = async (status: 'CHANGES_REQUESTED' | 'REJECTED') => {
        await tx.seasonRecap.update({
          where: { id },
          data: { status, decisionReason: input.comment },
        });
        await this.notice(tx, row, viewer.userId, status);
      };
      if (input.verdict === 'REQUEST_CHANGES') await send('CHANGES_REQUESTED');
      else if (input.verdict === 'REJECT' && tally.rejected) await send('REJECTED');
      else if (input.verdict === 'APPROVE')
        await this.approve(tx, row, viewer.userId, input.currentId, tally.approved);
      await tx.auditEvent.create({
        data: {
          userId: viewer.userId,
          action: 'recaps.review-' + input.verdict.toLowerCase() + ':' + id,
        },
      });
    });
  }
  /** Takes the place of the published recap, which has to be the one the moderator compared. */
  private async approve(
    tx: Tx,
    row: Slot & { id: string; authorId: string | null },
    actorId: string,
    seenId: string | null,
    enough: boolean,
  ) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'season-recap:' + slotKey(row)}, 0))`;
    const current = await tx.seasonRecap.findFirst({
      where: { ...slotOf(row), status: 'APPROVED' },
      select: { id: true, version: true },
    });
    if ((current?.id ?? null) !== seenId)
      throw new ConflictException(
        'Für diese Staffel wurde inzwischen ein anderer Rückblick veröffentlicht. Bitte neu laden und vergleichen.',
      );
    if (!enough) return;
    if (row.authorId && (await activeRestriction(tx, row.authorId, 'MUTE')))
      throw new ConflictException(
        'Das Konto, von dem der Vorschlag stammt, darf gerade nichts veröffentlichen.',
      );
    if (current)
      await tx.seasonRecap.update({ where: { id: current.id }, data: { status: 'SUPERSEDED' } });
    await tx.seasonRecap.update({
      where: { id: row.id },
      data: {
        status: 'APPROVED',
        publishedAt: new Date(),
        decisionReason: '',
        replacesId: current?.id ?? null,
        version: (current?.version ?? 0) + 1,
      },
    });
    await this.notice(tx, row, actorId, 'PUBLISHED');
  }
  async archive(viewer: Viewer, id: string, reason: string) {
    const target = { targetKind: 'SEASON_RECAP', targetId: recapId(id) } as const;
    await this.db.$transaction(async (tx) => {
      await lockReportTarget(tx, target);
      const row = await this.lock(tx, id);
      if (!row) throw new NotFoundException(NOT_FOUND);
      if (row.status !== 'APPROVED')
        throw new ConflictException('Dieser Rückblick ist nicht veröffentlicht.');
      await tx.seasonRecap.update({
        where: { id },
        data: { status: 'ARCHIVED', decisionReason: reason },
      });
      await this.notice(tx, row, viewer.userId, 'ARCHIVED');
      await publishReportOutcome(tx, target, viewer.userId, 'remove');
      await tx.auditEvent.create({
        data: { userId: viewer.userId, action: 'recaps.archive:' + id },
      });
    });
  }
}
