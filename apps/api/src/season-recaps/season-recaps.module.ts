import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  Module,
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
  seasonRecapCreateInput,
  seasonRecapPageInput,
  seasonRecapUpdateInput,
  seasonRecapVoteInput,
  viewingRouteArchiveInput,
} from '@taleshelf/contracts';
import { AuthModule } from '../auth/auth.module.js';
import { AuthService } from '../auth/auth.service.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { requestLanguage } from '../i18n.js';
import { SpoilersModule } from '../spoilers/spoilers.module.js';
import { SupportService } from '../support/support.service.js';
import type { Viewer } from '../viewing-routes/viewing-routes.service.js';
import { SeasonRecapsService } from './season-recaps.service.js';

function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    // Own rules carry a German sentence, everything else a generic hint.
    const custom = result.error.issues.find((issue) => issue.code === 'custom');
    throw new BadRequestException(custom?.message ?? 'Bitte prüfe deine Angaben.');
  }
  return result.data;
}

/** Every address needs an account: whether a text may be shown depends on the own progress. */
@ApiTags('season-recaps')
@Controller('season-recaps')
class SeasonRecapsController {
  constructor(
    @Inject(SeasonRecapsService) private readonly recaps: SeasonRecapsService,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}
  private async viewer(req: Request): Promise<Viewer> {
    const { userId, roles } = await this.auth.require(req);
    return { userId, admin: roles.includes('admin'), moderator: roles.includes('moderator') };
  }
  private async moderator(req: Request) {
    const viewer = await this.viewer(req);
    if (!viewer.admin && !viewer.moderator)
      throw new ForbiddenException('Moderationsrolle erforderlich.');
    return viewer;
  }

  @Get('mine') async mine(@Req() req: Request, @Query() query: unknown) {
    const { userId } = await this.auth.require(req);
    const { page } = parse(seasonRecapPageInput, query);
    return this.recaps.proposals(page, requestLanguage(req), userId);
  }
  @Get('queue') async queue(@Req() req: Request, @Query() query: unknown) {
    await this.moderator(req);
    return this.recaps.proposals(parse(seasonRecapPageInput, query).page, requestLanguage(req));
  }
  @Get('gaps')
  @ApiOperation({ summary: 'Seasons the member has seen that lack a recap in their language' })
  async gaps(@Req() req: Request) {
    const { userId } = await this.auth.require(req);
    return this.recaps.gaps(userId, requestLanguage(req));
  }
  @Get('title/:mediaId')
  @ApiOperation({ summary: 'Recaps of a series by season; texts only up to the own progress' })
  async title(@Req() req: Request, @Param('mediaId') mediaId: string) {
    const { userId } = await this.auth.require(req);
    return this.recaps.forTitle(mediaId, userId, requestLanguage(req));
  }
  @Get(':id')
  @ApiOperation({ summary: 'One recap; moderation can ask for a withheld text with `reveal=1`' })
  async detail(@Req() req: Request, @Param('id') id: string, @Query('reveal') reveal?: string) {
    return this.recaps.detail(id, await this.viewer(req), requestLanguage(req), reveal === '1');
  }
  @Post() async create(@Req() req: Request, @Body() body: unknown) {
    const { userId } = await this.auth.require(req);
    return this.recaps.create(userId, parse(seasonRecapCreateInput, body));
  }
  @Put(':id') async update(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const { userId } = await this.auth.require(req);
    return this.recaps.update(userId, id, parse(seasonRecapUpdateInput, body));
  }
  @Delete(':id')
  @ApiOperation({ summary: 'Withdraw an own open proposal' })
  async withdraw(@Req() req: Request, @Param('id') id: string) {
    await this.recaps.withdraw((await this.auth.require(req)).userId, id);
    return { ok: true };
  }
  @Post(':id/reviews')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve, request changes or reject the current revision' })
  async review(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    await this.recaps.vote(await this.moderator(req), id, parse(seasonRecapVoteInput, body));
    return { ok: true };
  }
  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({ summary: 'Take a published recap down, with a reason for its author' })
  async archive(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const { reason } = parse(viewingRouteArchiveInput, body);
    await this.recaps.archive(await this.moderator(req), id, reason);
    return { ok: true };
  }
  @Post(':id/reports')
  @HttpCode(201)
  async report(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.recaps.report(await this.auth.require(req), id, body);
  }
}

@Module({
  imports: [AuthModule, CatalogModule, SpoilersModule],
  controllers: [SeasonRecapsController],
  providers: [SeasonRecapsService, SupportService],
})
export class SeasonRecapsModule {}
