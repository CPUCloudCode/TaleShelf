import { describe, expect, it } from 'vitest';
import type { AnilistMedia } from '../../packages/metadata/src/anilist.js';
import type { MediaList } from '../../packages/contracts/src/index.js';
import {
  firstVolumeStatus,
  mangaPick,
  mangaVolumeMatch,
  planManga,
} from '../../apps/api/src/transfers/manga.js';

const media = (id: number, titles: string[], authors: string[]): AnilistMedia => ({
  id,
  malId: null,
  format: 'MANGA',
  country: 'JP',
  year: 1997,
  titles,
  authors,
});
const onePiece = { titles: ['One Piece', 'ONE PIECE'], authors: ['Eiichiro Oda'], country: 'JP' };
const book = (title: string, author: string, bookId: string | null = null) => ({
  title,
  subtitle: null,
  authors: [author],
  bookId,
  preferredEdition: null,
});

describe('Manga import', () => {
  it('finds volume 1 and nothing else', () => {
    const match = (title: string, author = 'Eiichirō Oda') =>
      mangaVolumeMatch(onePiece, book(title, author));
    expect(match('One Piece, Vol. 1: Romance Dawn')).toBe(2);
    expect(match('One Piece 1')).toBe(2);
    expect(match('One Piece, Band 01', 'Oda, Eiichiro')).toBe(2);
    expect(match('One Piece')).toBe(1);
    expect(match('One Piece, Vol. 10')).toBe(0);
    expect(match('One Piece, Vol. 2')).toBe(0);
    expect(match('One Piece 1', 'Someone Else')).toBe(0);
    expect(
      mangaVolumeMatch(
        { titles: ['Death Note'], authors: ['Tsugumi Ooba'], country: 'JP' },
        book('Death Note, Vol. 1', 'Tsugumi Ohba'),
      ),
    ).toBe(2);
    expect(mangaVolumeMatch({ ...onePiece, authors: [] }, book('One Piece 1', 'x'))).toBe(0);
  });
  it('prefers a book of the catalogue and never guesses between unnumbered ones', () => {
    const known = book('One Piece, Vol. 1', 'Eiichiro Oda', 'known');
    expect(mangaPick(onePiece, [book('One Piece 1', 'Eiichiro Oda'), known]).pick).toBe(known);
    const twice = [book('One Piece', 'Eiichiro Oda'), book('One Piece', 'Eiichiro Oda')];
    expect(mangaPick(onePiece, twice).pick).toBeUndefined();
    expect(mangaPick(onePiece, twice).ranked).toHaveLength(2);
  });
  it('gives volume 1 a true status and keeps the progress as a private note', () => {
    const list: MediaList = {
      format: 'taleshelf-media-list',
      source: 'anilist',
      content: 'manga',
      entries: [
        {
          id: 13,
          status: 'CURRENT',
          progress: 1100,
          volumes: 105,
          score: 95,
          notes: 'Best',
          lists: ['Shonen'],
          private: true,
          started: { date: '2020-01-01' },
          finished: { date: '2024-01-01' },
        },
        { id: 14, status: 'CURRENT', progress: 3 },
        { id: 15, status: 'PLANNING', progress: 0 },
      ],
    };
    const { rows, warnings } = planManga(
      list,
      new Map([
        [13, media(13, ['One Piece'], ['Eiichiro Oda'])],
        [14, media(14, ['Other'], [])],
      ]),
      'de',
    );
    expect(rows).toHaveLength(2);
    expect(warnings).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      title: 'One Piece',
      author: 'Eiichiro Oda',
      status: 'COMPLETED',
      rating: 95,
      private: true,
      shelves: ['Shonen'],
      startedAt: '2020-01-01',
      completedAt: null,
      notes: 'Best\n\nGanze Reihe (AniList): lese ich, 105 Bände, 1100 Kapitel',
    });
    expect(rows[1]!.status).toBe('READING');
    expect(firstVolumeStatus({ id: 1, status: 'DROPPED', progress: 2 })).toBe('DROPPED');
  });
});
