import { expect, it } from 'vitest';
import {
  bookMetadata,
  inviteMetadata,
  mediaMetadata,
  previewText,
  sharePreview,
} from '../../apps/web/src/lib/link-preview.js';
import { SHARE_IMAGE, type InvitePreview } from '../../packages/contracts/src/index.js';

const invite: InvitePreview = {
  host: 'Mira',
  locale: 'de',
  timezone: 'Europe/Berlin',
  kind: 'CINEMA',
  title: 'Dune',
  season: null,
  startsAt: '2026-12-27T22:00:00.000Z',
  poll: false,
  state: 'OPEN',
  posterPath: '/poster.jpg',
  backdropPath: '/scene.jpg',
};

it('says who invites to what and when, in the language and time zone of the host', () => {
  expect(inviteMetadata(invite).openGraph).toMatchObject({
    title: 'Mira lädt dich ein: Dune',
    description: 'Kinobesuch · 27. Dezember 2026 um 23:00 MEZ – Sag kurz, ob du dabei bist.',
    locale: 'de_DE',
    images: [{ url: 'https://image.tmdb.org/t/p/w780/scene.jpg' }],
  });
  const english = inviteMetadata({ ...invite, locale: 'en', timezone: 'Europe/London', season: 2 });
  expect(english.openGraph?.title).toBe('Mira invites you: Dune · Season 2');
  expect(english.openGraph?.description).toContain('22:00');
});
it('covers polls, open dates and invitations that are over', () => {
  const text = (change: Partial<InvitePreview>) =>
    inviteMetadata({ ...invite, kind: 'HOME', ...change }).openGraph?.description;
  expect(text({ startsAt: null, poll: true })).toBe(
    'Watch-Abend – Stimm ab, welcher Termin dir passt.',
  );
  expect(text({ startsAt: null })).toBe(
    'Watch-Abend · Termin noch offen – Sag kurz, ob du dabei bist.',
  );
  expect(text({ state: 'CANCELLED' })).toBe('Diese Einladung wurde abgesagt.');
  expect(text({ state: 'PAST' })).toBe('Diese Einladung ist vorbei.');
});
it('uses a scene, then the poster on a small card, then the picture of Taleshelf', () => {
  const media = { title: 'Dune', year: '2021', overview: '', posterPath: '/p.jpg' };
  const scene = mediaMetadata({ ...media, backdropPath: '/s.jpg' }, 'de');
  expect(scene.title).toBe('Dune (2021)');
  // Without a summary the page keeps the description of the site.
  expect(scene).not.toHaveProperty('description');
  expect(scene.twitter).toMatchObject({ card: 'summary_large_image' });
  const poster = mediaMetadata({ ...media, backdropPath: null }, 'de');
  expect(poster.twitter).toMatchObject({ card: 'summary' });
  expect(poster.openGraph?.images).toMatchObject([
    { url: 'https://image.tmdb.org/t/p/w500/p.jpg' },
  ]);
  const neither = mediaMetadata({ ...media, posterPath: null, backdropPath: null }, 'de');
  expect(neither.openGraph?.images).toMatchObject([{ url: SHARE_IMAGE.path }]);
  expect(neither.openGraph?.images).toEqual(sharePreview('de').openGraph?.images);
});
it('never carries hidden spoilers or unknown picture hosts of a book', () => {
  const book = {
    title: 'Der Hobbit',
    authors: ['J. R. R. Tolkien'],
    description: 'Bilbo reist los.\n\n||Smaug stirbt.|| Ende.',
    coverUrl: 'https://evil.example/cover.jpg',
  };
  const preview = bookMetadata(book, 'de');
  expect(preview.title).toBe('Der Hobbit – J. R. R. Tolkien');
  expect(preview.description).toBe('Bilbo reist los. … Ende.');
  expect(preview.openGraph?.images).toMatchObject([{ url: SHARE_IMAGE.path }]);
});
it('cuts long texts at a word', () => {
  const cut = previewText('Ein langer Satz, '.repeat(30));
  expect(cut.length).toBeLessThanOrEqual(202);
  expect(cut).toMatch(/(Ein|langer|Satz) …$/);
  expect(previewText(' kurz \n Text ')).toBe('kurz Text');
});
