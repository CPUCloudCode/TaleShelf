import { describe, expect, it } from 'vitest';
import {
  SHELF_HISTORY_MIN_HOURS,
  SHELF_NOTE_MAX,
  SHELF_PLACES,
  shelfBoardInput,
  shelfBoardKind,
  shelfStyleOf,
  shelfStyles,
  type ProfileShelf,
  type ShelfBoardKind,
} from '../../packages/contracts/src';
import { goneFromShelf, leavingShelf } from '../../apps/api/src/shelf/shelf.module';
import { compareShelves } from '../../apps/web/src/components/shelf/shelf-compare';
import { imageAttempt } from '../../apps/web/src/lib/image-source';
import { shelfMessages } from '../../apps/web/src/i18n/messages/shelf';
import { shelfTitle } from '../../apps/web/src/components/shelf/shelf-parts';

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const places = (count: number) => Array.from({ length: count }, (_, n) => ({ id: id(n) }));

describe('covers from other servers', () => {
  it('tries every size and gives the first one a second chance', () => {
    const sources = ['large', 'medium'];
    expect([0, 1, 2, 3, 9].map((failures) => imageAttempt(sources, failures))).toEqual([
      { url: 'large', wait: false },
      { url: 'medium', wait: false },
      { url: 'large', wait: true },
      { url: null, wait: false },
      { url: null, wait: false },
    ]);
    expect(imageAttempt([], 0)).toEqual({ url: null, wait: false });
  });
});

describe('shelf', () => {
  it('holds up to five titles in their order, with an optional note', () => {
    expect(SHELF_PLACES).toBe(5);
    expect(shelfBoardInput.parse({ items: [] })).toEqual({ items: [] });
    const { items } = shelfBoardInput.parse({
      items: [{ id: id(2), note: '  Because.\n\n\n\nReally. ', spoiler: true }, { id: id(1) }],
    });
    expect(items).toEqual([
      { id: id(2), place: 0, note: 'Because.\n\nReally.', spoiler: true },
      { id: id(1), place: 1, note: '', spoiler: false },
    ]);
    expect(shelfBoardInput.safeParse({ items: places(5) }).success).toBe(true);
  });

  it('keeps gaps between the titles', () => {
    const { items } = shelfBoardInput.parse({
      items: [
        { id: id(1), place: 4 },
        { id: id(2), place: 1 },
      ],
    });
    expect(items.map(({ place }) => place)).toEqual([4, 1]);
  });

  it.each([
    ['a sixth title', places(6)],
    ['a sixth place', [{ id: id(1), place: 5 }]],
    [
      'two titles on one place',
      [
        { id: id(1), place: 2 },
        { id: id(2), place: 2 },
      ],
    ],
    ['a title twice', [{ id: id(1) }, { id: id(1) }]],
    ['a note that is too long', [{ id: id(1), note: 'x'.repeat(SHELF_NOTE_MAX + 1) }]],
    ['something that is no id', [{ id: 'dune' }]],
    ['unknown fields', [{ id: id(1), hiddenAt: null }]],
  ])('refuses %s', (_, items) => {
    expect(shelfBoardInput.safeParse({ items }).success).toBe(false);
  });

  it('knows exactly three boards', () => {
    expect(shelfBoardKind.options).toEqual(['MOVIE', 'TV', 'BOOK']);
    expect(shelfBoardKind.safeParse('GAME').success).toBe(false);
  });

  it('falls back to the first design and names every one', () => {
    expect(shelfStyleOf('cinema')).toBe('cinema');
    expect(shelfStyleOf('marble')).toBe('glow');
    expect(shelfStyleOf(undefined)).toBe('glow');
    for (const style of shelfStyles)
      expect(shelfMessages.en).toHaveProperty(`shelf.style.${style}`);
  });

  it('names films by year and books by author', () => {
    expect(
      shelfTitle({
        kind: 'media',
        media: {
          id: id(1),
          type: 'MOVIE',
          title: 'Dune',
          posterPath: null,
          releaseDate: '2021-09-15',
        },
      }),
    ).toMatchObject({ name: 'Dune', sub: '2021' });
    expect(
      shelfTitle({
        kind: 'book',
        book: {
          id: id(2),
          title: 'Dune',
          authors: ['Frank Herbert', 'Someone Else'],
          coverUrl: null,
          year: 1965,
        },
      }),
    ).toMatchObject({ name: 'Dune', sub: 'Frank Herbert · 1965' });
  });

  it('keeps placeholders and plural forms in every language', () => {
    const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
    for (const [key, text] of Object.entries(shelfMessages.de))
      for (const dictionary of Object.values(shelfMessages)) {
        const other = dictionary[key as keyof typeof dictionary];
        expect(placeholders(other), key).toEqual(placeholders(text));
        expect(other.split('|').length, key).toBe(text.split('|').length);
      }
  });

  it('remembers what leaves after a day, not what was only tried out', () => {
    const now = new Date('2026-12-28T12:00:00Z');
    const ago = (hours: number) => ({ createdAt: new Date(now.getTime() - hours * 3_600_000) });
    const [old, edge, fresh, kept] = [ago(500), ago(SHELF_HISTORY_MIN_HOURS), ago(23), ago(900)];
    const before = new Map([
      [id(1), old],
      [id(2), edge],
      [id(3), fresh],
      [id(4), kept],
    ]);
    expect(leavingShelf(before, [id(4), id(5)], now)).toEqual([old, edge]);
    expect(leavingShelf(new Map(), [id(1)], now)).toEqual([]);
  });

  it('leaves out earlier titles that are back on the shelf', () => {
    const film = (n: number) => ({ mediaId: id(n), workId: null });
    const book = (n: number) => ({ mediaId: null, workId: id(n) });
    expect(goneFromShelf([film(1), book(2), film(3), film(1)], [film(1), book(9)])).toEqual([
      book(2),
      film(3),
    ]);
    expect(goneFromShelf([book(2)], [])).toEqual([book(2)]);
  });

  it('compares two shelves board by board', () => {
    const shelf = (boards: Partial<Record<ShelfBoardKind, number[]>>): ProfileShelf => ({
      audience: null,
      boards: Object.entries(boards).map(([kind, titles]) => ({
        kind: kind as ShelfBoardKind,
        restricted: [],
        items: titles.map((n) => ({
          id: 'place-' + n,
          title: {
            kind: 'media',
            media: {
              id: id(n),
              type: 'MOVIE',
              title: 'Titel ' + n,
              posterPath: null,
              releaseDate: null,
            },
          },
          note: '',
          spoiler: false,
          noteHidden: false,
          rating: null,
        })),
      })),
    });
    const boards = compareShelves(
      shelf({ MOVIE: [1, 2], TV: [], BOOK: [] }),
      shelf({ MOVIE: [2, 3], TV: [7] }),
    );
    // A board that is empty on both sides is left out.
    expect(boards.map(({ kind }) => kind)).toEqual(['MOVIE', 'TV']);
    expect([...boards[0]!.shared]).toEqual([id(2)]);
    expect(boards[1]).toMatchObject({ mine: [], shared: new Set() });
  });
});
