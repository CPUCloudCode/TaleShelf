import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpException,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import {
  editorDraft,
  editorDraftCreateInput,
  EDITOR_DRAFT_LIMIT,
  editorDraftQuery,
  editorDraftTitle,
  editorDraftUpdateInput,
  type EditorDraft,
  type EditorDraftKind,
  type EditorDraftSaved,
  type EditorDraftSummary,
  type ListDraft,
  type ListDraftDetail,
  type RecapDraftDetail,
  type RouteDraftDetail,
} from '@taleshelf/contracts';
import { AuthModule } from '../auth/auth.module.js';
import { AuthService } from '../auth/auth.service.js';
import { requestLanguage } from '../i18n.js';
import { DB, type PrismaClient } from '../platform.js';
import { loadTitles, pickTitles } from '../public-lists/titles.js';

const NOT_FOUND = 'Entwurf nicht gefunden.';
function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException('Bitte prüfe deine Angaben.');
  return result.data;
}
const draftId = (value: string) => {
  if (!z.uuid().safeParse(value).success) throw new NotFoundException(NOT_FOUND);
  return value;
};

@Injectable()
export class DraftsService {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  async list(
    userId: string,
    kind: EditorDraftKind,
    language: string,
  ): Promise<{ items: EditorDraftSummary[] }> {
    const rows = await this.db.editorDraft.findMany({
      where: { userId, kind },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    });
    const drafts = rows.map((row) => ({ row, content: editorDraft.parse(row.content) }));
    const series = await this.media(
      drafts.flatMap(({ content }) =>
        content.kind === 'RECAP' && content.mediaId ? [content.mediaId] : [],
      ),
      language,
    );
    return {
      items: drafts.map(({ row, content }): EditorDraftSummary => {
        const base = { id: row.id, updatedAt: row.updatedAt.toISOString() };
        if (content.kind === 'RECAP')
          return {
            ...base,
            kind: content.kind,
            title: series.find(({ id }) => id === content.mediaId)?.title ?? '',
            season: content.season,
            listKind: null,
            count: content.text.length,
            change: !!content.proposal,
          };
        const list = content.kind === 'LIST';
        return {
          ...base,
          kind: content.kind,
          title: editorDraftTitle(content),
          season: null,
          listKind: list ? content.listKind : null,
          count: (list ? content.items : content.steps).length,
          change: !!(content.proposal ?? (list ? content.base : content.replacesId)),
        };
      }),
    };
  }
  async detail(
    userId: string,
    id: string,
    language: string,
  ): Promise<ListDraftDetail | RouteDraftDetail | RecapDraftDetail> {
    const row = await this.db.editorDraft.findFirst({ where: { id: draftId(id), userId } });
    if (!row) throw new NotFoundException(NOT_FOUND);
    const base = { id: row.id, revision: row.revision, updatedAt: row.updatedAt.toISOString() };
    const content = editorDraft.parse(row.content);
    if (content.kind === 'LIST') {
      const titles = pickTitles(content.items, await loadTitles(this.db, content.items, language));
      const source = await this.source(userId, content.source);
      return { ...base, content: { ...content, source }, titles };
    }
    if (content.kind === 'RECAP') {
      const [media] = await this.media(content.mediaId ? [content.mediaId] : [], language);
      return { ...base, content, media: media ?? null };
    }
    const ids = [content.goal, ...content.steps].flatMap((step) => (step ? [step.mediaId] : []));
    return { ...base, content, media: await this.media(ids, language) };
  }
  private async media(ids: string[], language: string) {
    const titles = await loadTitles(
      this.db,
      ids.map((id) => ({ kind: 'media', id })),
      language,
    );
    return [...titles.values()].flatMap((item) => (item.kind === 'media' ? [item.media] : []));
  }
  /** The own list a draft belongs to, unless it was deleted in the meantime. */
  private async source(userId: string, source: ListDraft['source']) {
    if (!source) return null;
    const count =
      source.kind === 'media'
        ? await this.db.customList.count({ where: { id: source.id, userId } })
        : await this.db.bookList.count({ where: { id: source.id, ownerId: userId } });
    return count ? source : null;
  }
  async create(userId: string, content: EditorDraft): Promise<EditorDraftSaved> {
    return this.db.$transaction(async (tx) => {
      // Serializes the drafts of one member, so the limit holds.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      if (
        (await tx.editorDraft.count({ where: { userId, kind: content.kind } })) >=
        EDITOR_DRAFT_LIMIT
      )
        throw new HttpException(
          'Du hast schon ' + EDITOR_DRAFT_LIMIT + ' Entwürfe. Bitte lösche zuerst einen.',
          429,
        );
      return tx.editorDraft.create({
        data: { userId, kind: content.kind, content },
        select: { id: true, revision: true },
      });
    });
  }
  async update(
    userId: string,
    id: string,
    { content, revision }: z.infer<typeof editorDraftUpdateInput>,
  ): Promise<EditorDraftSaved> {
    const where = { id: draftId(id), userId, kind: content.kind };
    const { count } = await this.db.editorDraft.updateMany({
      where: { ...where, revision },
      data: { content, revision: { increment: 1 } },
    });
    if (count) return { id, revision: revision + 1 };
    if (!(await this.db.editorDraft.count({ where }))) throw new NotFoundException(NOT_FOUND);
    throw new ConflictException(
      'Dieser Entwurf wurde inzwischen in einem anderen Fenster gespeichert. Bitte dort weitermachen.',
    );
  }
  async remove(userId: string, id: string) {
    const { count } = await this.db.editorDraft.deleteMany({ where: { id: draftId(id), userId } });
    if (!count) throw new NotFoundException(NOT_FOUND);
  }
}

@ApiTags('drafts')
@Controller('drafts')
class DraftsController {
  constructor(
    @Inject(DraftsService) private readonly drafts: DraftsService,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}
  private async user(req: Request) {
    return (await this.auth.require(req)).userId;
  }

  @Get()
  @ApiOperation({ summary: 'Own drafts of lists or viewing routes, the latest first' })
  async list(@Req() req: Request, @Query() query: unknown) {
    const userId = await this.user(req);
    return this.drafts.list(userId, parse(editorDraftQuery, query).kind, requestLanguage(req));
  }
  @Get(':id') async detail(@Req() req: Request, @Param('id') id: string) {
    return this.drafts.detail(await this.user(req), id, requestLanguage(req));
  }
  @Post()
  @ApiOperation({ summary: 'Save an unfinished list or viewing route; only its author sees it' })
  async create(@Req() req: Request, @Body() body: unknown) {
    const userId = await this.user(req);
    return this.drafts.create(userId, parse(editorDraftCreateInput, body).content);
  }
  @Put(':id') async update(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const userId = await this.user(req);
    return this.drafts.update(userId, id, parse(editorDraftUpdateInput, body));
  }
  @Delete(':id') async remove(@Req() req: Request, @Param('id') id: string) {
    await this.drafts.remove(await this.user(req), id);
    return { ok: true };
  }
}

@Module({ imports: [AuthModule], controllers: [DraftsController], providers: [DraftsService] })
export class DraftsModule {}
