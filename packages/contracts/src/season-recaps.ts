import { z } from 'zod';
import type { Locale, UserRef } from './index.js';
import type { SpoilerGate } from './spoilers.js';
import {
  viewingRouteVoteInput,
  type ViewingRouteApprovals,
  type ViewingRouteMedia,
  type ViewingRouteReview,
  type ViewingRouteStatus,
} from './viewing-routes.js';
import { wordingLanguage } from './wording.js';

/**
 * What happened in a season, retold by members in their own words. Moderation approves a recap
 * like a viewing route (same rule, statuses and reviews). One is published per season and
 * language; approving another one replaces it.
 * A recap is a spoiler from start to end: the server only sends its text to readers who have seen
 * everything up to its limit, and to moderators who ask for it.
 */
export const SEASON_RECAP_LIMITS = {
  minText: 100,
  maxText: 1500,
  /** Proposals in review or sent back, per member. */
  open: 10,
  /** New proposals within 24 hours, per member. */
  perDay: 20,
} as const;
const { minText, maxText } = SEASON_RECAP_LIMITS;

const season = z.number().int().min(1).max(999);
const episode = z.number().int().min(1).max(9999);
/** Paragraphs stay, empty lines in between are reduced to one. */
export const tidyRecap = (value: string) =>
  value
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
const content = {
  /** Last episode the recap covers; whoever has not seen it does not get the text. */
  episode,
  language: wordingLanguage,
  text: z
    .string()
    .transform(tidyRecap)
    .refine((value) => value.length >= minText && value.length <= maxText, {
      message: 'Der Rückblick braucht zwischen ' + minText + ' und ' + maxText + ' Zeichen.',
    }),
};
/** Draft the proposal was written in; it is deleted with the submission. */
const draftId = z.uuid().nullable().default(null);
export const seasonRecapCreateInput = z
  .object({ mediaId: z.uuid(), season, ...content, draftId })
  .strict();
export type SeasonRecapCreateInput = z.infer<typeof seasonRecapCreateInput>;
/** Series and season stay; anything else would be another recap. */
export const seasonRecapUpdateInput = z
  .object({ ...content, revision: z.number().int().positive(), draftId })
  .strict();
export type SeasonRecapUpdateInput = z.infer<typeof seasonRecapUpdateInput>;
export const seasonRecapPageInput = z
  .object({ page: z.coerce.number().int().min(1).max(1000).default(1) })
  .strict();
/** `currentId`: the published recap the moderator saw next to the proposal. */
export const seasonRecapVoteInput = viewingRouteVoteInput.safeExtend({
  currentId: z.uuid().nullable().default(null),
});

export interface SeasonRecapItem {
  id: string;
  season: number;
  episode: number;
  language: Locale;
  /** Null while `gate` withholds it. */
  text: string | null;
  gate: SpoilerGate | null;
  author: UserRef | null;
  version: number;
  publishedAt: string | null;
}
/** One regular season of a series from the reader's point of view. */
export interface SeasonRecapSeason {
  season: number;
  /**
   * Last episode of this season the reader has seen without gaps, null when none: up to there
   * they can write a recap.
   */
  reached: number | null;
  /** The published recap that fits best: own language, then English, then any other. */
  recap: SeasonRecapItem | null;
  /** Languages with a published recap. */
  languages: Locale[];
  /** Own proposals for this season that are still open. */
  mine: { id: string; language: Locale; status: ViewingRouteStatus }[];
}
export interface SeasonRecapsForTitle {
  seasons: SeasonRecapSeason[];
}

/** Short form for the own proposals and the review queue; never with the text. */
export interface SeasonRecapProposal {
  id: string;
  media: ViewingRouteMedia;
  season: number;
  episode: number;
  language: Locale;
  status: ViewingRouteStatus;
  author: UserRef | null;
  /** There is a published recap for this season and language. */
  change: boolean;
  approvals: ViewingRouteApprovals;
  decisionReason: string;
  submittedAt: string;
}
export interface SeasonRecapProposalList {
  items: SeasonRecapProposal[];
  nextPage: number | null;
}
/** Seasons the reader has seen that lack a recap in their language, seen last first. */
export interface SeasonRecapGaps {
  items: { media: ViewingRouteMedia; season: number }[];
}
export interface SeasonRecapDetail {
  recap: SeasonRecapItem;
  media: ViewingRouteMedia;
  status: ViewingRouteStatus;
  revision: number;
  decisionReason: string;
  /**
   * The recap that is published for this season and language, unless it is this one: what an open
   * proposal would replace, or what replaced this version.
   */
  current: SeasonRecapItem | null;
  /** Reviews and approvals are visible to the author and moderation only. */
  reviews: ViewingRouteReview[];
  approvals: ViewingRouteApprovals;
  mine: boolean;
  canEdit: boolean;
  canReview: boolean;
  canArchive: boolean;
  /** Published, and the reader has seen enough to propose another version. */
  canPropose: boolean;
}
