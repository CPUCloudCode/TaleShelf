import type { APIRequestContext } from '@playwright/test';
import { expect, test } from './fixtures';
import { localOnly, member, removeSubjects } from './book-accounts';
import type { WatchPartyItem } from '../../packages/contracts/src';

test.beforeAll(localOnly);
test.afterAll(({ request }) => removeSubjects(request));

/** Reads a page like a messenger: no cookies, no language, only what stands in the <head>. */
async function head(request: APIRequestContext, path: string, agent = 'Synapse (bot; +matrix)') {
  const response = await request.get(path, { headers: { 'user-agent': agent, accept: '*/*' } });
  const html = (await response.text()).split('</head>')[0]!;
  const meta = (key: string) =>
    new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1];
  return { html, meta };
}

test(
  'links to invitations and titles bring their own preview',
  { tag: '@tmdb' },
  async ({ browser, request }) => {
    test.setTimeout(120000);
    const host = await member(browser, request);
    try {
      const { headers } = host;
      const api = host.page.request;
      const film = (await api.get('/api/catalog/resolve/MOVIE/550').then((r) => r.json())) as {
        id: string;
      };
      const startsAt = new Date(Date.now() + 5 * 86_400_000).toISOString();
      const created = await api.post('/api/parties', {
        headers,
        data: {
          mediaId: film.id,
          startsAt,
          kind: 'HOME',
          location: 'Geheimweg 12',
          note: 'Klingel ist kaputt',
          link: true,
        },
      });
      expect(created.ok(), await created.text()).toBe(true);
      const { items } = (await api.get('/api/parties?scope=upcoming').then((r) => r.json())) as {
        items: WatchPartyItem[];
      };
      const path = new URL(items[0]!.inviteUrl!).pathname;

      const invitation = await head(request, path);
      expect(invitation.meta('og:title')).toMatch(/ lädt dich ein: Fight Club$/);
      expect(invitation.meta('og:description')).toMatch(/^Watch-Abend · .+ – Sag kurz/);
      expect(invitation.meta('og:image')).toMatch(/^https:\/\/image\.tmdb\.org\/t\/p\/w780\//);
      expect(invitation.meta('robots')).toContain('noindex');
      const raw = await request.get('/api/invites/' + path.split('/').pop() + '/preview');
      for (const text of [invitation.html, await raw.text()]) {
        expect(text).not.toContain('Geheimweg');
        expect(text).not.toContain('Klingel');
      }

      await api.post('/api/parties/' + items[0]!.id + '/cancel', { headers });
      expect((await head(request, path)).meta('og:description')).toBe(
        'Diese Einladung wurde abgesagt.',
      );

      const title = await head(request, '/movies/' + film.id);
      expect(title.meta('og:title')).toBe('Fight Club (1999)');
      expect(title.html).toContain('<title>Fight Club (1999) · Taleshelf</title>');

      // Unknown links keep the preview of Taleshelf instead of failing.
      for (const unknown of ['/invite/' + 'x'.repeat(43), '/movies/00000000-nothing']) {
        const page = await head(request, unknown);
        expect(page.meta('og:image'), unknown).toMatch(/\/icons\/share-preview\.png$/);
      }
    } finally {
      await host.page.context().close();
    }
  },
);
