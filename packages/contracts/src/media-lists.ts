import { z } from 'zod';

/**
 * Anime and manga lists from AniList (GDPR JSON) and MyAnimeList (XML). Both are reduced to the
 * same small list in the browser before the upload: the AniList file also holds the e-mail
 * address, the IP address, messages and the whole activity, none of which an import needs. The
 * API reads files the same way, so nothing else is ever stored.
 */
export const mediaListSources = ['anilist', 'myanimelist'] as const;
export type MediaListSource = (typeof mediaListSources)[number];
export const mediaListContents = ['anime', 'manga'] as const;
export type MediaListContent = (typeof mediaListContents)[number];
export const isMediaListSource = (source: unknown): source is MediaListSource =>
  (mediaListSources as readonly unknown[]).includes(source);

/** At most this many entries per list; longer files are rejected instead of cut silently. */
export const MEDIA_LIST_LIMIT = 10000;
/** Upper bound for the unpacked file, in characters. */
export const MEDIA_LIST_CHARS = 120 * 1024 * 1024;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** A day, or the first day of a month or year when the source knows no more. */
const fuzzyDay = z.strictObject({ date: day, precision: z.enum(['MONTH', 'YEAR']).optional() });
export type FuzzyDay = z.infer<typeof fuzzyDay>;
export const mediaListEntry = z.strictObject({
  id: z.number().int().positive(),
  /** MyAnimeList only: AniList exports carry no titles. */
  title: z.string().max(500).optional(),
  /** MyAnimeList only: "TV", "Movie", "OVA", … */
  format: z.string().max(40).optional(),
  status: z.enum(['CURRENT', 'PLANNING', 'COMPLETED', 'DROPPED', 'PAUSED', 'REPEATING']),
  /** 1–100 */
  score: z.number().int().min(1).max(100).optional(),
  /** Episodes seen or chapters read. */
  progress: z.number().int().min(0).max(100000),
  volumes: z.number().int().min(0).max(100000).optional(),
  /** Episodes or chapters in total, when the source says so. */
  total: z.number().int().min(1).max(100000).optional(),
  repeat: z.number().int().min(1).max(1000).optional(),
  private: z.literal(true).optional(),
  notes: z.string().max(10000).optional(),
  lists: z.array(z.string().min(1).max(100)).max(100).optional(),
  /** Place among the favourites, from 1. */
  favourite: z.number().int().min(1).max(100000).optional(),
  started: fuzzyDay.optional(),
  finished: fuzzyDay.optional(),
  /** The day the entry was made. */
  added: day.optional(),
});
export type MediaListEntry = z.infer<typeof mediaListEntry>;
export const mediaList = z.strictObject({
  format: z.literal('taleshelf-media-list'),
  source: z.enum(mediaListSources),
  content: z.enum(mediaListContents),
  entries: z.array(mediaListEntry).max(MEDIA_LIST_LIMIT),
  /** Favourites in the file without a list entry; they have no status to import. */
  looseFavourites: z.number().int().min(0).optional(),
});
export type MediaList = z.infer<typeof mediaList>;

/** Why a file cannot be read; the interface has its own words for each. */
export type MediaListProblem = 'format' | 'empty' | 'size';
export class MediaListError extends Error {
  constructor(readonly problem: MediaListProblem) {
    super(problem);
    this.name = 'MediaListError';
  }
}

const count = (value: unknown, max = 100000) => {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && number > 0 ? Math.min(number, max) : 0;
};
const calendarDay = (year: number, month: number, date: number) => {
  const value = `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
    ? value
    : null;
};
/** Partial dates keep what is known; future and impossible days are dropped. */
function fuzzy(year: number, month: number, date: number): FuzzyDay | undefined {
  if (!Number.isInteger(year) || year < 1950) return undefined;
  const value = calendarDay(year, month || 1, (month && date) || 1);
  if (!value || Date.parse(value) > Date.now() + 86400000) return undefined;
  return !month
    ? { date: value, precision: 'YEAR' }
    : !date
      ? { date: value, precision: 'MONTH' }
      : { date: value };
}
/** Leaves out what is empty, so the uploaded list stays small. */
function entry(value: { [K in keyof MediaListEntry]: MediaListEntry[K] | null | 0 | '' | false }) {
  return Object.fromEntries(
    Object.entries(value).filter(
      ([key, item]) =>
        key === 'progress' ||
        (item !== undefined && item !== null && item !== 0 && item !== '' && item !== false),
    ),
  ) as MediaListEntry;
}
function finish(
  source: MediaListSource,
  content: MediaListContent,
  entries: MediaListEntry[],
  looseFavourites = 0,
): MediaList {
  if (entries.length > MEDIA_LIST_LIMIT) throw new MediaListError('size');
  return {
    format: 'taleshelf-media-list',
    source,
    content,
    entries,
    ...(looseFavourites ? { looseFavourites } : {}),
  };
}

type Row = Record<string, unknown>;
const rows = (value: unknown): Row[] =>
  Array.isArray(value) ? value.filter((row): row is Row => !!row && typeof row === 'object') : [];
const anilistStatus = [
  'CURRENT',
  'PLANNING',
  'COMPLETED',
  'DROPPED',
  'PAUSED',
  'REPEATING',
] as const;
function anilistDay(value: unknown) {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) return undefined;
  return fuzzy(Math.floor(number / 10000), Math.floor(number / 100) % 100, number % 100);
}
/** Custom lists are flags by position, in the order of the names in the profile. */
function flagged(value: unknown, names: unknown[]): string[] {
  let flags: unknown = value;
  if (typeof value === 'string')
    try {
      flags = JSON.parse(value);
    } catch {
      return [];
    }
  if (!flags || typeof flags !== 'object') return [];
  return Object.entries(flags)
    .filter(([, flag]) => flag === 1 || flag === true || flag === '1')
    .flatMap(([index]) => {
      const name = names[Number(index)];
      return typeof name === 'string' && name.trim() ? [name.trim().slice(0, 100)] : [];
    })
    .filter((name, index, all) => all.indexOf(name) === index)
    .slice(0, 100);
}
function readAnilist(text: string): Record<MediaListContent, MediaList> {
  let data: Row;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, '')) as Row;
  } catch {
    throw new MediaListError('format');
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.lists))
    throw new MediaListError('format');
  const user = (data.user && typeof data.user === 'object' ? data.user : {}) as Row;
  let custom = user.custom_lists;
  if (typeof custom === 'string')
    try {
      custom = JSON.parse(custom);
    } catch {
      custom = null;
    }
  const read = (content: MediaListContent) => {
    const kind = content === 'anime' ? 0 : 1;
    const listed = (custom as Record<string, unknown> | null | undefined)?.[content];
    const names: unknown[] = Array.isArray(listed) ? listed : [];
    const favourites = new Map(
      rows(data.favourites)
        .filter((row) => row.favourite_type === kind + 1)
        .sort((a, b) => Number(a.order) - Number(b.order) || Number(a.id) - Number(b.id))
        .map((row, index) => [Number(row.favourite_id), index + 1]),
    );
    const seen = new Set<number>();
    const entries: MediaListEntry[] = [];
    for (const row of rows(data.lists)) {
      const id = Number(row.series_id);
      const status = anilistStatus[Number(row.status)];
      if (row.series_type !== kind || !Number.isInteger(id) || id < 1 || !status || seen.has(id))
        continue;
      seen.add(id);
      const added = /^\d{4}-\d{2}-\d{2}/.exec(
        typeof row.created_at === 'string' ? row.created_at : '',
      );
      entries.push(
        entry({
          id,
          status,
          // Stored as 0–100 whatever scale the account shows.
          score: count(row.score, 100),
          progress: count(row.progress),
          volumes: count(row.progress_volume),
          repeat: count(row.repeat, 1000),
          private: Number(row.private) === 1 || row.private === true,
          notes: typeof row.notes === 'string' ? row.notes.trim().slice(0, 10000) : '',
          lists: flagged(row.custom_lists, names),
          favourite: favourites.get(id),
          started: anilistDay(row.started_on),
          finished: anilistDay(row.finished_on),
          added: added?.[0],
        }),
      );
    }
    return finish(
      'anilist',
      content,
      entries.map((item) => {
        if (item.lists?.length) return item;
        const { lists, ...rest } = item;
        return lists ? rest : item;
      }),
      [...favourites.keys()].filter((id) => !seen.has(id)).length,
    );
  };
  return { anime: read('anime'), manga: read('manga') };
}

const entities: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const decode = (value: string) =>
  value.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,5}));/gi, (all, dec, hex, name) => {
    if (name) return entities[String(name).toLowerCase()] ?? all;
    const code = dec ? Number(dec) : parseInt(String(hex), 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
/** The flat fields of one `<anime>` or `<manga>` element; CDATA may contain any markup. */
function fields(block: string) {
  const result: Record<string, string> = {};
  for (const match of block.matchAll(
    /<(\w{1,40})>([^<]*)(?:<!\[CDATA\[([\s\S]*?)\]\]>[^<]*)?<\/\1>/g,
  ))
    result[match[1]!] ??= (match[3] ?? decode(match[2]!)).trim();
  return result;
}
/** Every `<tag>` element in one pass; a closing tag inside CDATA does not end it. */
function* elements(text: string, tag: string) {
  const open = '<' + tag + '>';
  const close = '</' + tag + '>';
  let cdata = 0;
  for (let start = text.indexOf(open); start >= 0;) {
    const from = start + open.length;
    let end = text.indexOf(close, from);
    for (;;) {
      if (end < 0) return;
      if (cdata >= 0 && cdata < from) cdata = text.indexOf('<![CDATA[', from);
      if (cdata < 0 || cdata > end) break;
      const closed = text.indexOf(']]>', cdata);
      if (closed < 0) return;
      if (closed > end) end = text.indexOf(close, closed);
      cdata = text.indexOf('<![CDATA[', closed);
    }
    // One entry has about twenty short fields and a comment.
    if (end - from <= 200000) yield text.slice(from, end);
    start = text.indexOf(open, end);
  }
}
const malStatus: Record<string, MediaListEntry['status']> = {
  watching: 'CURRENT',
  reading: 'CURRENT',
  completed: 'COMPLETED',
  onhold: 'PAUSED',
  dropped: 'DROPPED',
  plantowatch: 'PLANNING',
  plantoread: 'PLANNING',
  // Older exports use the numbers of the list pages.
  '1': 'CURRENT',
  '2': 'COMPLETED',
  '3': 'PAUSED',
  '4': 'DROPPED',
  '6': 'PLANNING',
};
function malDay(value: string | undefined) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  return match ? fuzzy(Number(match[1]), Number(match[2]), Number(match[3])) : undefined;
}
function readMyAnimeList(text: string): Record<MediaListContent, MediaList | null> {
  // The export never declares a document type; one could smuggle in external entities.
  if (/<!DOCTYPE|<!ENTITY/i.test(text) || !/<myanimelist>/i.test(text))
    throw new MediaListError('format');
  const read = (content: MediaListContent) => {
    const anime = content === 'anime';
    const seen = new Set<number>();
    const entries: MediaListEntry[] = [];
    for (const block of elements(text, anime ? 'anime' : 'manga')) {
      const row = fields(block);
      const id = Number(anime ? row.series_animedb_id : row.manga_mangadb_id);
      const status = malStatus[(row.my_status ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')];
      if (!Number.isInteger(id) || id < 1 || !status || seen.has(id)) continue;
      seen.add(id);
      const again = /^(1|yes)$/i.test((anime ? row.my_rewatching : row.my_rereading) ?? '');
      const notes = [
        (row.my_comments ?? '').replace(/<br\s*\/?>/gi, '\n'),
        row.my_tags ? 'Tags: ' + row.my_tags : '',
      ];
      entries.push(
        entry({
          id,
          title: ((anime ? row.series_title : row.manga_title) ?? '').slice(0, 500),
          format: (row.series_type ?? '').slice(0, 40),
          status: again ? 'REPEATING' : status,
          score: count(row.my_score, 10) * 10,
          progress: count(anime ? row.my_watched_episodes : row.my_read_chapters),
          volumes: anime ? 0 : count(row.my_read_volumes),
          total: count(anime ? row.series_episodes : row.manga_chapters),
          repeat: count(anime ? row.my_times_watched : row.my_times_read, 1000),
          notes: notes.filter(Boolean).join('\n').trim().slice(0, 10000),
          started: malDay(row.my_start_date),
          finished: malDay(row.my_finish_date),
        }),
      );
    }
    return entries.length ? finish('myanimelist', content, entries) : null;
  };
  return { anime: read('anime'), manga: read('manga') };
}

/** Reads an export and returns both lists; `null` or no entries when the file has none. */
export function readMediaLists(
  source: MediaListSource,
  text: string,
): Record<MediaListContent, MediaList | null> {
  if (text.length > MEDIA_LIST_CHARS) throw new MediaListError('size');
  // Already reduced by the browser.
  if (/^\s*\{\s*"format"\s*:\s*"taleshelf-media-list"/.test(text)) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new MediaListError('format');
    }
    const list = mediaList.safeParse(data);
    if (!list.success || list.data.source !== source) throw new MediaListError('format');
    return {
      anime: list.data.content === 'anime' ? list.data : null,
      manga: list.data.content === 'manga' ? list.data : null,
    };
  }
  return source === 'anilist' ? readAnilist(text) : readMyAnimeList(text);
}
/** The chosen list of an export, ready to upload or to store. */
export function readMediaList(source: MediaListSource, content: MediaListContent, text: string) {
  const list = readMediaLists(source, text)[content];
  if (!list?.entries.length) throw new MediaListError('empty');
  return list;
}
