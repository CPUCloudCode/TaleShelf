import { z } from 'zod';
import { retryAfter } from './rate-limit.js';

const ENDPOINT = 'https://graphql.anilist.co';
/** AniList returns at most 50 entries per page and allows 30 requests a minute. */
const PAGE = 50;
const PAUSE_MS = 2100;

const QUERY = `query ($ids: [Int], $malIds: [Int], $type: MediaType) {
  Page(perPage: 50) {
    media(id_in: $ids, idMal_in: $malIds, type: $type) {
      id
      idMal
      format
      countryOfOrigin
      startDate { year }
      title { romaji english native }
      synonyms
      staff(perPage: 6, sort: RELEVANCE) { edges { role node { name { full native } } } }
    }
  }
}`;
const media = z.object({
  id: z.number().int(),
  idMal: z.number().int().nullish(),
  format: z.string().nullish(),
  countryOfOrigin: z.string().nullish(),
  startDate: z.object({ year: z.number().int().nullish() }).nullish(),
  title: z.object({
    romaji: z.string().nullish(),
    english: z.string().nullish(),
    native: z.string().nullish(),
  }),
  synonyms: z.array(z.string()).nullish(),
  staff: z
    .object({
      edges: z.array(
        z.object({
          role: z.string().nullish(),
          node: z.object({
            name: z.object({ full: z.string().nullish(), native: z.string().nullish() }),
          }),
        }),
      ),
    })
    .nullish(),
});
const response = z.object({ data: z.object({ Page: z.object({ media: z.array(media) }) }) });
export interface AnilistMedia {
  id: number;
  malId: number | null;
  format: string | null;
  /** Country of origin (ISO 3166-1), e.g. JP or KR. */
  country: string | null;
  year: number | null;
  /** English, romanised and original title, then the synonyms. */
  titles: string[];
  /** Who wrote or drew it. */
  authors: string[];
}

/**
 * Looks up titles at AniList by their AniList or MyAnimeList IDs. Only these numbers are sent, never
 * who asks or what the person thinks of a title. No key is needed.
 */
export async function anilistMedia(
  ids: number[],
  options: { type: 'ANIME' | 'MANGA'; by?: 'anilist' | 'myanimelist'; fetcher?: typeof fetch },
): Promise<AnilistMedia[]> {
  const fetcher = options.fetcher ?? fetch;
  const wanted = [...new Set(ids)];
  const result: AnilistMedia[] = [];
  for (let index = 0; index < wanted.length; index += PAGE) {
    if (index) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    const page = wanted.slice(index, index + PAGE);
    const body = JSON.stringify({
      query: QUERY,
      variables: {
        type: options.type,
        ...(options.by === 'myanimelist' ? { malIds: page } : { ids: page }),
      },
    });
    let answer: Response | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      answer = await fetcher(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body,
        signal: AbortSignal.timeout(20000),
      });
      if (answer.status !== 429) break;
      const delay = Math.min(60000, retryAfter(answer.headers.get('retry-after')) || 30000);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    if (!answer?.ok) throw new Error('AniList: HTTP ' + (answer?.status ?? 0));
    for (const item of response.parse(await answer.json()).data.Page.media)
      result.push({
        id: item.id,
        malId: item.idMal ?? null,
        format: item.format ?? null,
        country: item.countryOfOrigin ?? null,
        year: item.startDate?.year ?? null,
        titles: [
          ...new Set(
            [item.title.english, item.title.romaji, item.title.native, ...(item.synonyms ?? [])]
              .map((title) => title?.trim().slice(0, 500))
              .filter((title): title is string => !!title),
          ),
        ].slice(0, 20),
        authors: [
          ...new Set(
            (item.staff?.edges ?? [])
              .filter((edge) => /story|art|original|creator/i.test(edge.role ?? ''))
              .map((edge) => edge.node.name.full?.trim().slice(0, 200))
              .filter((name): name is string => !!name),
          ),
        ],
      });
  }
  return result;
}
