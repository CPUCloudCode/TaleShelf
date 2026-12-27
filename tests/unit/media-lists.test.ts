import { describe, expect, it } from 'vitest';
import { readMediaList, readMediaLists } from '../../packages/contracts/src/index.js';

const anilist = JSON.stringify({
  user: {
    display_name: 'someone',
    email: 'someone@example.invalid',
    ip: '192.0.2.1',
    custom_lists: { anime: ['Best', 'Later'], manga: ['Webtoons'] },
  },
  lists: [
    {
      id: 1,
      series_type: 0,
      series_id: 16498,
      status: 2,
      score: 85,
      progress: 25,
      repeat: 1,
      private: 0,
      notes: ' Great ',
      custom_lists: '[1,0]',
      started_on: 20220101,
      finished_on: 20220100,
      created_at: '2022-01-05 10:00:00',
    },
    {
      id: 2,
      series_type: 0,
      series_id: 21,
      status: 0,
      score: 0,
      progress: 1100,
      private: 1,
      notes: null,
      custom_lists: '[]',
      started_on: 0,
      finished_on: 0,
    },
    { id: 3, series_type: 1, series_id: 30002, status: 0, progress: 12, progress_volume: 2 },
    { id: 4, series_type: 0, series_id: 5, status: 99 },
  ],
  favourites: [
    { id: 1, favourite_id: 21, favourite_type: 1, order: 2 },
    { id: 2, favourite_id: 16498, favourite_type: 1, order: 1 },
    { id: 3, favourite_id: 999, favourite_type: 1, order: 3 },
    { id: 4, favourite_id: 30002, favourite_type: 2, order: 1 },
  ],
  activity: [{ object_value: 'secret message' }],
});
const mal = (body: string, type = 1) =>
  `<?xml version="1.0" encoding="UTF-8" ?><myanimelist><myinfo><user_id>7</user_id><user_name>someone</user_name><user_export_type>${type}</user_export_type></myinfo>${body}</myanimelist>`;
const anime = (id: number, fields: string) =>
  `<anime><series_animedb_id>${id}</series_animedb_id>${fields}</anime>`;

describe('AniList and MyAnimeList exports', () => {
  it('keeps only the list from the AniList data export', () => {
    const list = readMediaList('anilist', 'anime', anilist);
    expect(list.entries).toEqual([
      {
        id: 16498,
        status: 'COMPLETED',
        score: 85,
        progress: 25,
        repeat: 1,
        notes: 'Great',
        lists: ['Best'],
        favourite: 1,
        started: { date: '2022-01-01' },
        finished: { date: '2022-01-01', precision: 'MONTH' },
        added: '2022-01-05',
      },
      { id: 21, status: 'CURRENT', progress: 1100, private: true, favourite: 2 },
    ]);
    expect(list.looseFavourites).toBe(1);
    const text = JSON.stringify(readMediaLists('anilist', anilist));
    for (const secret of ['example.invalid', '192.0.2.1', 'someone', 'secret message'])
      expect(text).not.toContain(secret);
  });
  it('reads manga separately and accepts its own reduced list again', () => {
    const list = readMediaList('anilist', 'manga', anilist);
    expect(list.entries).toEqual([
      { id: 30002, status: 'CURRENT', progress: 12, volumes: 2, favourite: 1 },
    ]);
    expect(readMediaList('anilist', 'manga', JSON.stringify(list))).toEqual(list);
    expect(() => readMediaList('anilist', 'anime', JSON.stringify(list))).toThrow('empty');
    expect(() => readMediaList('myanimelist', 'manga', JSON.stringify(list))).toThrow('format');
    expect(() =>
      readMediaList('anilist', 'manga', JSON.stringify({ ...list, email: 'a@example.invalid' })),
    ).toThrow('format');
  });
  it('reads MyAnimeList XML with CDATA, scores, dates and rewatches', () => {
    const list = readMediaList(
      'myanimelist',
      'anime',
      mal(
        anime(
          58567,
          `<series_title><![CDATA[Fate/Zero & "<b>"]]></series_title><series_type>TV</series_type><series_episodes>13</series_episodes><my_watched_episodes>13</my_watched_episodes><my_start_date>2025-01-04</my_start_date><my_finish_date>0000-00-00</my_finish_date><my_score>9</my_score><my_status>Completed</my_status><my_comments><![CDATA[odd </anime> text<br/>line]]></my_comments><my_times_watched>2</my_times_watched><my_tags><![CDATA[a, b]]></my_tags><my_rewatching>0</my_rewatching>`,
        ) +
          anime(
            1,
            `<series_title>Cowboy &amp; Bebop &#39;98</series_title><my_watched_episodes>0</my_watched_episodes><my_status>Plan to Watch</my_status>`,
          ) +
          anime(2, '<my_status>Nonsense</my_status>'),
      ),
    );
    expect(list.entries).toEqual([
      {
        id: 58567,
        title: 'Fate/Zero & "<b>"',
        format: 'TV',
        status: 'COMPLETED',
        score: 90,
        progress: 13,
        total: 13,
        repeat: 2,
        notes: 'odd </anime> text\nline\nTags: a, b',
        started: { date: '2025-01-04' },
      },
      { id: 1, title: "Cowboy & Bebop '98", status: 'PLANNING', progress: 0 },
    ]);
  });
  it('finds the manga list of MyAnimeList', () => {
    const lists = readMediaLists(
      'myanimelist',
      mal(
        '<manga><manga_mangadb_id>13</manga_mangadb_id><manga_title><![CDATA[One Piece]]></manga_title><my_read_volumes>3</my_read_volumes><my_read_chapters>30</my_read_chapters><my_status>Reading</my_status><my_rereading>YES</my_rereading></manga>',
        2,
      ),
    );
    expect(lists.anime).toBeNull();
    expect(lists.manga?.entries).toEqual([
      { id: 13, title: 'One Piece', status: 'REPEATING', progress: 30, volumes: 3 },
    ]);
  });
  it('rejects other files, document types and empty lists', () => {
    expect(() => readMediaLists('anilist', '{"a":1}')).toThrow('format');
    expect(() => readMediaLists('anilist', mal(''))).toThrow('format');
    expect(() => readMediaLists('myanimelist', anilist)).toThrow('format');
    expect(() => readMediaLists('myanimelist', '<!DOCTYPE x>' + mal(''))).toThrow('format');
    expect(() => readMediaList('myanimelist', 'anime', mal(''))).toThrow('empty');
  });
  it('stays fast on broken and hostile files', () => {
    const start = Date.now();
    readMediaLists('myanimelist', mal('<anime>' + '<![CDATA[x]]><a>'.repeat(200000)));
    readMediaLists('myanimelist', mal(('<anime>' + ' '.repeat(50)).repeat(50000)));
    readMediaLists('myanimelist', mal('<anime><![CDATA[' + '<a>'.repeat(300000)));
    expect(Date.now() - start).toBeLessThan(3000);
  });
});
