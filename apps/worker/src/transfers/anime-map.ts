import { gunzipSync, gzipSync } from 'node:zlib';
import type { Redis } from 'ioredis';
import type { EpisodeRanges } from '@taleshelf/contracts';

/**
 * Which TMDB title, season and episodes an AniList or MyAnimeList entry stands for. The list comes
 * from the open anibridge-mappings project (MIT), which publishes a new version every day.
 */
const MAPPING_URL =
  'https://github.com/anibridge/anibridge-mappings/releases/download/v3/mappings.min.json';
const MAX_DOWNLOAD = 64 * 1024 * 1024;
const COPY_KEY = 'anime:mapping:v1';
const FRESH_KEY = COPY_KEY + ':fresh';
const FRESH_SECONDS = 3 * 86400;
const COPY_SECONDS = 60 * 86400;

export interface AnimeTargets {
  /** TMDB film → episode ranges */
  movies?: Record<string, EpisodeRanges>;
  /** `<TMDB show>:<season>` → episode ranges */
  shows?: Record<string, EpisodeRanges>;
  /** `<TVDB show>:<season>`, only when TMDB is missing */
  tvdb?: Record<string, EpisodeRanges>;
}
/** `anilist:<id>` and `mal:<id>` → targets */
export type AnimeMap = Record<string, AnimeTargets>;

const SOURCE_RANGE = /^\d{1,5}(-\d{0,5})?$/;
const TARGET_RANGE = /^\d{1,5}(-\d{0,5})?(,\d{1,5}(-\d{0,5})?){0,200}(\|-?[1-9]\d{0,3})?$/;
function ranges(value: unknown): EpisodeRanges | null {
  if (!value || typeof value !== 'object') return null;
  const valid = Object.entries(value).filter(
    ([source, target]) =>
      SOURCE_RANGE.test(source) && typeof target === 'string' && TARGET_RANGE.test(target),
  ) as [string, string][];
  return valid.length ? Object.fromEntries(valid) : null;
}
/** Keeps the two anime databases and the targets an import can use (41,000 of 200,000 entries). */
export function reduceMapping(raw: unknown): AnimeMap {
  const result: AnimeMap = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [key, targets] of Object.entries(raw)) {
    if (!/^(anilist|mal):[1-9]\d{0,9}$/.test(key) || !targets || typeof targets !== 'object')
      continue;
    const found: AnimeTargets = {};
    for (const [target, value] of Object.entries(targets)) {
      const match = /^(tmdb_movie|tmdb_show|tvdb_show):([1-9]\d{0,9})(?::s(\d{1,3}))?$/.exec(
        target,
      );
      const episodes = match && ranges(value);
      if (!episodes) continue;
      const [, kind, id, season] = match;
      if (kind === 'tmdb_movie') (found.movies ??= {})[id!] = episodes;
      else if (season !== undefined)
        (found[kind === 'tmdb_show' ? 'shows' : 'tvdb'] ??= {})[id + ':' + Number(season)] =
          episodes;
    }
    if (found.movies || found.shows) delete found.tvdb;
    if (found.movies || found.shows || found.tvdb) result[key] = found;
  }
  return result;
}

async function download(fetcher: typeof fetch): Promise<unknown> {
  const response = await fetcher(MAPPING_URL, { signal: AbortSignal.timeout(90000) });
  if (!response.ok || !response.body) throw new Error('HTTP ' + response.status);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX_DOWNLOAD) throw new Error('Mapping file is too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}

/** The mapping from Redis; renewed every few days, an older copy serves while GitHub is down. */
export async function loadAnimeMap(redis: Redis, fetcher: typeof fetch = fetch): Promise<AnimeMap> {
  const [copy, fresh] = await Promise.all([redis.getBuffer(COPY_KEY), redis.exists(FRESH_KEY)]);
  const stored = () => JSON.parse(gunzipSync(copy!).toString('utf8')) as AnimeMap;
  if (copy && fresh) return stored();
  try {
    const map = reduceMapping(await download(fetcher));
    // An empty or badly cut list must not replace a good copy.
    if (Object.keys(map).length < 1000) throw new Error('Mapping file is incomplete');
    await redis.set(COPY_KEY, gzipSync(JSON.stringify(map)), 'EX', COPY_SECONDS);
    await redis.set(FRESH_KEY, '1', 'EX', FRESH_SECONDS);
    return map;
  } catch {
    if (!copy)
      throw new Error(
        'Die Zuordnungsliste für Anime ist gerade nicht erreichbar. Bitte in ein paar Minuten fortsetzen.',
      );
    await redis.set(FRESH_KEY, '1', 'EX', 3600);
    return stored();
  }
}

export interface EpisodePair {
  /** First and last source episode; the target counts as seen once the last one is. */
  from: number;
  to: number;
  number: number;
}
/** Open ranges ("1156-") end at the last episode in question. */
function expand(range: string, limit: number): number[] {
  const [first, last] = range.split('-');
  const from = Number(first);
  const to = last === undefined ? from : last === '' ? limit : Number(last);
  return Array.from({ length: Math.max(0, Math.min(to - from + 1, 10000)) }, (_, i) => from + i);
}
/**
 * Source and target episodes of one season. `|3` means three source episodes make one target,
 * `|-4` that one source episode holds four targets.
 */
export function episodePairs(map: EpisodeRanges, limit: number): EpisodePair[] {
  const pairs: EpisodePair[] = [];
  for (const [source, target] of Object.entries(map)) {
    const from = expand(source, limit);
    if (!from.length) continue;
    const [list, ratio] = target.split('|');
    const size = Number(ratio ?? 1);
    const needed = size > 0 ? Math.ceil(from.length / size) : from.length * -size;
    const numbers = list!.split(',').flatMap((range) => {
      const start = Number(range.split('-')[0]);
      return expand(range, start + needed - 1);
    });
    numbers.slice(0, needed).forEach((number, index) => {
      const first = size > 0 ? index * size : Math.floor(index / -size);
      const last = size > 0 ? Math.min(first + size, from.length) - 1 : first;
      pairs.push({ from: from[first]!, to: from[last]!, number });
    });
  }
  return pairs;
}
