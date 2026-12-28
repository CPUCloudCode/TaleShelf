import { z } from 'zod';
import {
  PUBLISHED_LIST_LIMITS,
  publishedListEntryInput,
  publishedListEntryKey,
  publishedListKinds,
  publishedListTags,
  publishedListTagsFrom,
  type PublishedListKind,
  type PublishedListTitle,
} from './public-lists.js';
import { SEASON_RECAP_LIMITS } from './season-recaps.js';
import {
  VIEWING_ROUTE_LIMITS,
  viewingRouteGoalInput,
  viewingRouteStepInput,
  type ViewingRouteMedia,
} from './viewing-routes.js';
import { WORDING_LIMITS, wordingLanguage } from './wording.js';

/**
 * Unfinished lists, viewing routes and season recaps, saved to go on later. Only their author sees them. A draft
 * may lack everything a proposal needs, but holds nothing larger than one could. Submitting it
 * checks the content as usual and deletes the draft.
 */
export const editorDraftKinds = ['LIST', 'ROUTE', 'RECAP'] as const;
export type EditorDraftKind = (typeof editorDraftKinds)[number];
/** Per member and kind. */
export const EDITOR_DRAFT_LIMIT = 30;

const text = (max: number) => z.string().trim().max(max);
const wording = {
  language: wordingLanguage,
  texts: z.partialRecord(
    wordingLanguage,
    z
      .object({
        title: text(WORDING_LIMITS.title).default(''),
        description: text(WORDING_LIMITS.description).default(''),
        sourceUrl: text(WORDING_LIMITS.sourceUrl).nullable().default(null),
      })
      .strict(),
  ),
};
/** The own open proposal a draft changes, and the revision it was made from. */
const proposal = z
  .object({ id: z.uuid(), revision: z.number().int().positive() })
  .strict()
  .nullable()
  .default(null);
export const listDraft = z
  .object({
    kind: z.literal('LIST'),
    ...wording,
    listKind: z.enum(publishedListKinds),
    ranked: z.boolean().default(false),
    tags: z
      .array(z.enum(publishedListTags))
      .max(PUBLISHED_LIST_LIMITS.tags)
      .default([])
      .transform(publishedListTagsFrom),
    items: z
      .array(publishedListEntryInput)
      .max(PUBLISHED_LIST_LIMITS.maxItems)
      .refine((items) => new Set(items.map(publishedListEntryKey)).size === items.length),
    reason: text(PUBLISHED_LIST_LIMITS.reason).default(''),
    /** Published list the draft changes, and the version it was made from. */
    base: z
      .object({ listId: z.uuid(), version: z.number().int().positive() })
      .strict()
      .nullable()
      .default(null),
    /** Own list a new publication belongs to. */
    source: z
      .object({ kind: z.enum(['media', 'book']), id: z.uuid() })
      .strict()
      .nullable()
      .default(null),
    proposal,
  })
  .strict();
export type ListDraft = z.infer<typeof listDraft>;
export const routeDraft = z
  .object({
    kind: z.literal('ROUTE'),
    ...wording,
    goal: viewingRouteGoalInput.nullable(),
    steps: z.array(viewingRouteStepInput).max(VIEWING_ROUTE_LIMITS.maxSteps),
    /** Published route the draft is a new version of. */
    replacesId: z.uuid().nullable().default(null),
    proposal,
  })
  .strict();
export type RouteDraft = z.infer<typeof routeDraft>;
export const recapDraft = z
  .object({
    kind: z.literal('RECAP'),
    /** Nothing has to be chosen yet. */
    mediaId: z.uuid().nullable(),
    season: z.number().int().min(1).max(999).nullable(),
    episode: z.number().int().min(1).max(9999).nullable(),
    language: wordingLanguage,
    text: text(SEASON_RECAP_LIMITS.maxText).default(''),
    proposal,
  })
  .strict();
export type RecapDraft = z.infer<typeof recapDraft>;
export const editorDraft = z.discriminatedUnion('kind', [listDraft, routeDraft, recapDraft]);
export type EditorDraft = z.infer<typeof editorDraft>;
export const editorDraftCreateInput = z.object({ content: editorDraft }).strict();
/** `revision` keeps a second tab or device from replacing newer work unnoticed. */
export const editorDraftUpdateInput = z
  .object({ content: editorDraft, revision: z.number().int().positive() })
  .strict();
export const editorDraftQuery = z.object({ kind: z.enum(editorDraftKinds) }).strict();

/** The name so far: the original language first, then any other; empty while there is none. */
export function editorDraftTitle({
  language,
  texts,
}: Pick<ListDraft | RouteDraft, 'language' | 'texts'>) {
  return (
    [texts[language], ...Object.values(texts)].map((item) => item?.title.trim()).find(Boolean) ?? ''
  );
}

export interface EditorDraftSummary {
  id: string;
  kind: EditorDraftKind;
  /** Empty while the draft has no name; the series for recaps. */
  title: string;
  /** Only for recaps with a chosen season. */
  season: number | null;
  /** Only for lists. */
  listKind: PublishedListKind | null;
  /** Titles of the list or steps of the route; characters of a recap. */
  count: number;
  /** It changes something that is published or in review. */
  change: boolean;
  updatedAt: string;
}
export interface EditorDraftSaved {
  id: string;
  revision: number;
}
interface EditorDraftBase extends EditorDraftSaved {
  updatedAt: string;
}
export interface ListDraftDetail extends EditorDraftBase {
  content: ListDraft;
  /** The titles in order; those gone from the catalog are missing. */
  titles: PublishedListTitle[];
}
export interface RouteDraftDetail extends EditorDraftBase {
  content: RouteDraft;
  /** Goal and steps; those gone from the catalog are missing. */
  media: ViewingRouteMedia[];
}
export interface RecapDraftDetail extends EditorDraftBase {
  content: RecapDraft;
  /** Null while no series is chosen or when it is gone from the catalog. */
  media: ViewingRouteMedia | null;
}
