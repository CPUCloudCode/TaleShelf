import { describe, expect, it, vi } from 'vitest';
import type { MediaList, MediaListEntry } from '../../packages/contracts/src/index.js';
import {
  episodePairs,
  loadAnimeMap,
  reduceMapping,
  type AnimeMap,
} from '../../apps/worker/src/transfers/anime-map.js';
import {
  finishAnime,
  guessSeasons,
  planAnime,
  targetKind,
  type KnownSeason,
} from '../../apps/worker/src/transfers/anime.js';
import { matchAnime } from '../../apps/worker/src/transfers/anime-match.js';
import { TmdbError } from '../../packages/metadata/dist/index.js';

const numbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
const season = (number: number, count: number, year = 2020): KnownSeason => ({
  number,
  year,
  aired: count,
  episodes: numbers(count),
});
const map: AnimeMap = {
  'anilist:1': { shows: { '100:1': { '1-12': '1-12' } } },
  'anilist:2': { shows: { '100:2': { '1-12': '1-12' }, '100:1': { '1-12': '13-24' } } },
  'anilist:3': { shows: { '100:0': { '1': '4' } } },
  'anilist:4': { movies: { '500': { '1': '1' } }, shows: { '100:0': { '1': '1' } } },
  'anilist:5': { movies: { '501': { '1': '1' }, '502': { '2': '1' } } },
  'anilist:6': { tvdb: { '900:1': { '1-10': '1-10' } } },
};
const list = (...entries: (Partial<MediaListEntry> & { id: number })[]): MediaList => ({
  format: 'taleshelf-media-list',
  source: 'anilist',
  content: 'anime',
  entries: entries.map((entry) => ({ status: 'COMPLETED', progress: 12, ...entry })),
});
const plan = (...entries: (Partial<MediaListEntry> & { id: number })[]) =>
  planAnime(list(...entries), map, new Map([['900', '300']]), new Map());
const finish = (
  seasons: KnownSeason[],
  ...entries: (Partial<MediaListEntry> & { id: number })[]
) => {
  const [row] = plan(...entries).rows;
  return finishAnime(row!, row!.anime!.parts, seasons);
};

describe('Anime mapping', () => {
  it('follows ranges, offsets and ratios', () => {
    const pairs = (ranges: Record<string, string>, limit = 0) =>
      episodePairs(ranges, limit).map((pair) => `${pair.from}-${pair.to}>${pair.number}`);
    expect(pairs({ '1-3': '14-16' })).toEqual(['1-1>14', '2-2>15', '3-3>16']);
    expect(pairs({ '1-3': '1|3' })).toEqual(['1-3>1']);
    expect(pairs({ '1-4': '1-2|2' })).toEqual(['1-2>1', '3-4>2']);
    expect(pairs({ '1': '1-4|-4' })).toEqual(['1-1>1', '1-1>2', '1-1>3', '1-1>4']);
    expect(pairs({ '1': '4,8|-2' })).toEqual(['1-1>4', '1-1>8']);
    expect(pairs({ '1-4': '10-11,15-16' })).toEqual(['1-1>10', '2-2>11', '3-3>15', '4-4>16']);
    expect(pairs({ '1156-': '1-' }, 1158)).toEqual(['1156-1156>1', '1157-1157>2', '1158-1158>3']);
    expect(pairs({ '1156-': '1156-' }, 1000)).toEqual([]);
  });
  it('keeps only usable targets and TVDB only without TMDB', () => {
    expect(
      reduceMapping({
        $meta: { schema_version: '3' },
        'anilist:7': {
          'tmdb_show:9:s1': { '1-2': '1-2', bad: '1', '3': 'x' },
          'tvdb_show:8:s1': { '1-2': '1-2' },
          'mal:7': { '1-2': '1-2' },
        },
        'mal:8': { 'tvdb_show:8:s0': { '1': '3' } },
        'imdb:9': { 'tmdb_movie:1': { '1': '1' } },
      }),
    ).toEqual({
      'anilist:7': { shows: { '9:1': { '1-2': '1-2' } } },
      'mal:8': { tvdb: { '8:0': { '1': '3' } } },
    });
  });
  it('prefers the film for one episode and the show for a season with compilation films', () => {
    const shows = { '1:1': { '1-6': '1-6' } };
    expect(targetKind({ movies: { '2': { '1-6': '1|6' } }, shows })).toBe('TV');
    expect(targetKind({ movies: { '2': { '1-6': '1|6' } }, shows }, 'Movie')).toBe('MOVIE');
    expect(targetKind({ movies: { '2': { '1': '1' } }, shows: { '1:1': { '1': '1' } } })).toBe(
      'MOVIE',
    );
    expect(targetKind(undefined)).toBeNull();
  });
  it('uses the older copy while the source is down and says so without one', async () => {
    const store = new Map<string, Buffer | string>();
    const redis = {
      getBuffer: async (key: string) => (store.get(key) as Buffer) ?? null,
      exists: async (key: string) => (store.has(key) ? 1 : 0),
      set: async (key: string, value: Buffer | string) => void store.set(key, value),
    } as unknown as Parameters<typeof loadAnimeMap>[0];
    const down = vi.fn(async () => new Response('', { status: 503 }));
    await expect(loadAnimeMap(redis, down)).rejects.toThrow('nicht erreichbar');
    const file = Object.fromEntries(
      numbers(1200).map((id) => ['anilist:' + id, { ['tmdb_movie:' + id]: { '1': '1' } }]),
    );
    const up = vi.fn(async () => Response.json(file));
    expect(Object.keys(await loadAnimeMap(redis, up))).toHaveLength(1200);
    await loadAnimeMap(redis, up);
    expect(up).toHaveBeenCalledTimes(1);
    store.delete('anime:mapping:v1:fresh');
    expect(Object.keys(await loadAnimeMap(redis, down))).toHaveLength(1200);
  });
});

describe('Anime import', () => {
  it('puts seasons together and picks the numbering TMDB uses', () => {
    const seasons = [season(0, 5), season(1, 24)];
    const { payload, message } = finish(
      seasons,
      { id: 1, score: 80, started: { date: '2021-01-02' } },
      { id: 2, score: 90, finished: { date: '2021-08-01' } },
      { id: 3, score: 60, progress: 1 },
    );
    expect(message).toBeNull();
    expect(payload.status).toBe('COMPLETED');
    expect(payload.rating).toBe(85);
    expect(payload.seasonRatings).toEqual([]);
    expect(payload.episodeRatings).toEqual([{ season: 0, number: 4, rating: 60 }]);
    expect(payload.episodes).toHaveLength(25);
    expect(payload.episodes!.filter((episode) => episode.date)).toEqual([
      { season: 1, number: 1, date: '2021-01-02', key: 'S1E1:2021-01-02:1' },
      { season: 1, number: 24, date: '2021-08-01', key: 'S1E24:2021-08-01:1' },
    ]);
    expect(payload).toMatchObject({ startedAt: '2021-01-02', completedAt: '2021-08-01' });
  });
  it('rates seasons and leaves a show open while a season is unseen', () => {
    const one = finish([season(1, 12), season(2, 12)], { id: 1, score: 70 });
    expect(one.payload).toMatchObject({
      status: 'WATCHING',
      rating: 70,
      seasonRatings: [{ season: 1, rating: 70 }],
    });
    expect(one.payload.completedAt).toBeUndefined();
    const both = finish([season(1, 12), season(2, 12)], { id: 1 }, { id: 2, status: 'PLANNING' });
    expect(both.payload.status).toBe('WATCHING');
    expect(both.payload.episodes).toHaveLength(12);
    const dropped = finish(
      [season(1, 12), season(2, 12)],
      { id: 1 },
      { id: 2, status: 'DROPPED', progress: 3 },
    );
    expect(dropped.payload.status).toBe('DROPPED');
    expect(dropped.payload.episodes).toHaveLength(15);
  });
  it('counts only the episodes seen of running, paused and planned entries', () => {
    const seasons = [season(1, 12)];
    expect(finish(seasons, { id: 1, status: 'PAUSED', progress: 5 }).payload).toMatchObject({
      status: 'ON_HOLD',
      episodes: { length: 5 },
    });
    expect(finish(seasons, { id: 1, status: 'PLANNING', progress: 0 }).payload).toMatchObject({
      status: 'PLANNING',
      episodes: [],
    });
    expect(finish([season(1, 10)], { id: 1 }).message).toContain('2 Folgen');
  });
  it('adds rewatches as ranges and names the season in merged notes', () => {
    const { payload } = finish(
      [season(1, 12), season(2, 12)],
      { id: 1, repeat: 2, notes: 'first' },
      { id: 2, repeat: 1, notes: 'second' },
    );
    expect(payload.rewatches).toEqual([
      [
        { season: 1, from: 1, to: 12 },
        { season: 2, from: 1, to: 12 },
      ],
      [{ season: 1, from: 1, to: 12 }],
    ]);
    expect(payload.notes).toBe('S1: first\n\nS2: second');
  });
  it('imports films with date, rewatches and one film per episode', () => {
    const { rows } = plan(
      { id: 4, progress: 1, score: 95, repeat: 1, finished: { date: '2023-05-06' } },
      { id: 5, progress: 1, status: 'CURRENT' },
    );
    expect(rows.map((row) => [row.type, row.tmdbId, row.status])).toEqual([
      ['MOVIE', '500', 'COMPLETED'],
      ['MOVIE', '501', 'COMPLETED'],
      ['MOVIE', '502', 'PLANNING'],
    ]);
    expect(rows[0]!.watches).toEqual([
      { date: '2023-05-06', key: '2023-05-06:1' },
      { date: null, key: 'undated:2', count: 2 },
    ]);
    expect(rows[2]!.watches).toEqual([]);
  });
  it('keeps privacy, lists and the order of favourites', () => {
    const { rows } = plan(
      { id: 1, favourite: 5, lists: ['Best'] },
      { id: 2, private: true, lists: ['Best', 'Later'] },
      { id: 6, favourite: 2 },
    );
    expect(rows[0]).toMatchObject({
      tmdbId: '100',
      private: true,
      favorite: true,
      favoritePosition: 2,
      lists: ['Best', 'Later'],
    });
    expect(rows[1]).toMatchObject({ tmdbId: '300', favoritePosition: 1 });
    expect(rows[1]!.private).toBeUndefined();
  });
  it('ignores days on which only the list was filled in', () => {
    const day = { date: '2022-05-17' };
    const bulk = plan(...numbers(6).map((id) => ({ id, finished: day })));
    expect(bulk.warnings[0]).toMatch(/^6 Einträge/);
    expect(bulk.rows.flatMap((row) => row.anime!.parts).some((part) => part.finished)).toBe(false);
    const later = plan({ id: 1, finished: day, added: '2022-05-18' });
    expect(later.rows[0]!.anime!.parts[0]!.finished).toBeUndefined();
    const real = plan({
      id: 1,
      started: { date: '2022-05-01' },
      finished: day,
      added: '2022-05-18',
    });
    expect(real.rows[0]!.anime!.parts[0]!.finished).toEqual(day);
  });
  it('searches unknown entries by name and never guesses between seasons', () => {
    const { rows } = planAnime(
      list({ id: 77, progress: 3, status: 'CURRENT' }),
      map,
      new Map(),
      new Map([
        [
          77,
          {
            id: 77,
            malId: null,
            format: 'TV',
            country: 'JP',
            year: 2024,
            titles: ['A Show'],
            authors: [],
          },
        ],
      ]),
    );
    expect(rows[0]).toMatchObject({ title: 'A Show', year: 2024, type: 'TV' });
    expect(rows[0]!.tmdbId).toBeUndefined();
    const parts = rows[0]!.anime!.parts;
    const seasons = [season(1, 12, 2020), season(2, 12, 2024)];
    const guessed = finishAnime(rows[0]!, guessSeasons(parts, seasons), seasons);
    expect(guessed.payload.episodes!.map((episode) => episode.season)).toEqual([2, 2, 2]);
    const open = [season(1, 12, 2020), season(2, 12, 2021)];
    const unsure = finishAnime(rows[0]!, guessSeasons(parts, open), open);
    expect(unsure.payload).toMatchObject({ status: 'WATCHING', episodes: [] });
    expect(unsure.message).toContain('Staffel');
  });
  it('searches a film by name when TMDB has removed the mapped title', async () => {
    const list: MediaList = {
      format: 'taleshelf-media-list',
      source: 'anilist',
      content: 'anime',
      entries: [{ id: 4, status: 'COMPLETED', progress: 1 }],
    };
    const [row] = planAnime(list, map, new Map(), new Map()).rows;
    const fetcher = vi.fn(async () =>
      Response.json({
        data: {
          Page: { media: [{ id: 4, startDate: { year: 2021 }, title: { english: 'The Film' } }] },
        },
      }),
    );
    vi.stubGlobal('fetch', fetcher);
    const match = vi
      .fn()
      .mockRejectedValueOnce(new TmdbError(404))
      .mockResolvedValueOnce({ mediaId: null, candidates: [] });
    const outcome = await matchAnime({} as never, { match } as never, row!);
    vi.unstubAllGlobals();
    expect(fetcher).toHaveBeenCalledOnce();
    expect(match.mock.calls[1]![0]).toMatchObject({ title: 'The Film', year: 2021 });
    expect(match.mock.calls[1]![0]).not.toHaveProperty('tmdbId');
    expect(outcome).toMatchObject({ status: 'REVIEW', payload: { title: 'The Film' } });
  });
});
