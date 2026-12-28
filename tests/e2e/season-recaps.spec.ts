import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from './fixtures';
import { localOnly, member, removeSubjects } from './book-accounts';

test.beforeAll(localOnly);
test.afterAll(({ request }) => removeSubjects(request));

type Member = Awaited<ReturnType<typeof member>>;
const get = (account: Member, path: string) =>
  account.page.request.get('/api' + path).then((response) => response.json());
const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.getByRole('menuitemradio', { name: option, exact: true }).click();
};

test(
  'a season recap is written, reviewed, only shown to those who have seen it, replaced and reported',
  { tag: '@tmdb' },
  async ({ browser, request }) => {
    test.setTimeout(420000);
    const author = await member(browser, request);
    const reader = await member(browser, request);
    const moderator = await member(browser, request, true);
    const second = await member(browser, request, true);
    const admin = await member(browser, request, 'admin');
    const secret = 'Geheimnis ' + author.username;
    const long =
      secret + '. ' + 'Am Ende steht alles auf dem Kopf, und niemand ist mehr sicher. '.repeat(3);
    const errors: string[] = [];
    author.page.on('pageerror', (error) => errors.push(error.message));
    const published: string[] = [];
    try {
      // A short series that hardly anyone else in the local database has a recap for.
      const show = await get(author, '/catalog/resolve/TV/87108');
      const season = await get(author, '/catalog/' + show.id + '/seasons/1');
      const episodes = season.episodes as { id: string; number: number }[];
      const last = episodes.at(-1)!.number;
      const watch = async (account: Member, ids: string[], watched = true) => {
        const library = await account.page.request.put('/api/library/' + show.id, {
          headers: account.headers,
          data: { status: 'ON_HOLD', visibility: 'PRIVATE' },
        });
        expect(library.ok()).toBeTruthy();
        const result = await account.page.request.post('/api/tracking/' + show.id + '/episodes', {
          headers: account.headers,
          data: { episodeIds: ids, watched, idempotencyKey: randomUUID() },
        });
        expect(result.ok()).toBeTruthy();
      };
      const post = (account: Member, path: string, data: unknown) =>
        account.page.request.post('/api/season-recaps' + path, { headers: account.headers, data });
      const before = await get(admin, '/season-recaps/title/' + show.id);
      const old = before.seasons.find((item: { season: number }) => item.season === 1).recap;
      if (old && old.language === 'de')
        await post(admin, '/' + old.id + '/archive', { reason: 'Rest eines Testlaufs' });

      // Everything needs an account, the queue a role, and writing the episodes.
      for (const path of ['/mine', '/gaps', '/queue', '/title/' + show.id])
        expect((await request.get('/api/season-recaps' + path)).status(), path).toBe(401);
      expect((await author.page.request.get('/api/season-recaps/queue')).status()).toBe(403);
      const input = { mediaId: show.id, season: 1, episode: last, language: 'de', text: long };
      expect((await post(author, '', input)).status()).toBe(403);
      await watch(
        author,
        episodes.slice(0, 2).map(({ id }) => id),
      );
      expect((await post(author, '', input)).status()).toBe(403);
      expect((await post(author, '', { ...input, episode: 99 })).status()).toBe(400);
      expect((await post(author, '', { ...input, text: 'Zu kurz.' })).status()).toBe(400);

      // The season page offers it once every episode is seen; the overview names the gap.
      const page = author.page;
      await page.goto('/shows/' + show.id + '?tab=episodes&season=1');
      await expect(page.locator('.season-head')).toBeVisible();
      await expect(page.locator('.recap-note')).toHaveCount(0);
      await watch(
        author,
        episodes.map(({ id }) => id),
      );
      await page.goto('/recaps');
      await expect(page.locator('.recap-gaps li').first()).toContainText('Staffel 1');
      await page.screenshot({ path: 'test-results/recap-overview.png', fullPage: true });
      await page.goto('/shows/' + show.id + '?tab=episodes&season=1');
      await page.locator('.recap-note').getByRole('link', { name: 'Rückblick schreiben' }).click();

      // The editor offers no episode the author has not seen, and keeps a draft.
      await expect(page.locator('.recap-choice')).toContainText('Staffel 1');
      await expect(page.locator('.recap-choice')).toContainText('S01E0' + last);
      await page.getByRole('button', { name: 'Zur Prüfung einreichen' }).click();
      await expect(page.locator('.form-error')).toContainText('mindestens 100 Zeichen');
      await page.getByLabel('Was ist passiert?').fill(secret);
      await page.getByRole('button', { name: 'Als Entwurf speichern' }).click();
      await expect(page).toHaveURL(/draft=/);
      await page.goto('/recaps');
      await expect(page.locator('.draft-row')).toContainText('Staffel 1');
      await page.locator('.draft-row a').click();
      await expect(page.getByLabel('Was ist passiert?')).toHaveValue(secret);
      await page.getByLabel('Was ist passiert?').fill(long);
      await choose(page, 'Reicht bis', 'Folge ' + (last - 1));
      await expect(page.locator('.recap-choice')).toContainText('S01E0' + (last - 1));
      await choose(page, 'Reicht bis', 'Folge ' + last);
      await page.screenshot({ path: 'test-results/recap-editor.png', fullPage: true });
      await page.getByRole('button', { name: 'Zur Prüfung einreichen' }).click();
      await expect(page).toHaveURL(/\/recaps\/[0-9a-f-]{36}$/);
      const id = new URL(page.url()).pathname.split('/').at(-1)!;
      await expect(page.locator('.route-status')).toContainText('In Prüfung');
      expect((await get(author, '/drafts?kind=RECAP')).items).toHaveLength(0);
      expect((await post(author, '', input)).status()).toBe(409);

      // Nobody else sees a proposal; the queue never carries the text.
      expect((await reader.page.request.get('/api/season-recaps/' + id)).status()).toBe(404);
      const queue = await moderator.page.request.get('/api/season-recaps/queue');
      expect(await queue.text()).not.toContain(secret);

      // Moderation has not seen the season either and shows the text on purpose.
      await moderator.page.goto('/moderation/recaps');
      await moderator.page.locator('a[href="/recaps/' + id + '"]').click();
      await expect(moderator.page.locator('.spoiler-wall')).toBeVisible();
      await expect(moderator.page.locator('.route-review')).toHaveCount(0);
      expect(await moderator.page.content()).not.toContain(secret);
      await moderator.page.getByRole('button', { name: 'Trotzdem anzeigen' }).click();
      await expect(moderator.page.locator('.recap-panel')).toContainText(secret);
      await moderator.page.screenshot({ path: 'test-results/recap-review.png', fullPage: true });
      await moderator.page.getByLabel('Kommentar').fill('Bitte das Ende genauer erzählen.');
      await moderator.page.getByRole('button', { name: 'Änderungen anfordern' }).click();
      await expect(moderator.page.locator('.route-status')).toContainText('Änderungen gewünscht');

      await page.reload();
      await expect(page.locator('.route-state-panel')).toContainText('das Ende genauer');
      await page.getByRole('link', { name: 'Bearbeiten' }).click();
      await page.getByLabel('Was ist passiert?').fill(long + ' Dann kommt der Abspann.');
      await page.getByRole('button', { name: 'Speichern und erneut einreichen' }).click();
      await expect(page.locator('.route-status')).toContainText('In Prüfung');

      // Two moderators publish it. A vote on an old revision or comparison does not count.
      const vote = (account: Member, target: string, data: object) =>
        post(account, '/' + target + '/reviews', { verdict: 'APPROVE', currentId: null, ...data });
      expect((await vote(author, id, { revision: 2 })).status()).toBe(403);
      expect((await vote(moderator, id, { revision: 1 })).status()).toBe(409);
      expect((await vote(moderator, id, { revision: 2, currentId: id })).status()).toBe(409);
      expect((await vote(moderator, id, { revision: 2 })).status()).toBe(200);
      expect((await get(author, '/season-recaps/' + id)).status).toBe('PENDING');
      expect((await vote(second, id, { revision: 2 })).status()).toBe(200);
      expect((await get(author, '/season-recaps/' + id)).status).toBe('APPROVED');
      published.push(id);
      const notices = await get(author, '/me/notifications');
      expect(notices.items[0]).toMatchObject({
        type: 'RECAP_PROPOSAL',
        recap: { id, season: 1, event: 'PUBLISHED' },
      });

      // Without the last episode the text stays on the server, also on its own page.
      await watch(
        reader,
        episodes.slice(0, -1).map((episode) => episode.id),
      );
      for (const path of ['/title/' + show.id, '/' + id, '/' + id + '?reveal=1'])
        expect(
          await reader.page.request.get('/api/season-recaps' + path).then((r) => r.text()),
          path,
        ).not.toContain(secret);
      expect(
        (await post(reader, '/' + id + '/reports', { reason: 'Spam oder Werbung' })).status(),
      ).toBe(404);
      const shelf = reader.page;
      await shelf.goto('/shows/' + show.id + '?tab=episodes&season=1');
      await expect(shelf.locator('.recap-note')).toContainText('S01E0' + last);
      await shelf.goto('/shows/' + show.id);
      await expect(shelf.locator('.comeback-card, .comeback-prompt')).toBeVisible();
      await expect(shelf.locator('.comeback-recaps')).toHaveCount(0);

      // Finished: nothing to get back into. Once a new season has aired, "Where was I?" returns
      // with the recap. This series has none, so the answer of the API is adjusted for it.
      await watch(reader, [episodes.at(-1)!.id]);
      const comeback = '**/api/me/watch-tools/comeback/' + show.id;
      const answered = shelf.waitForResponse(comeback);
      await shelf.goto('/shows/' + show.id);
      expect(await (await answered).json()).toMatchObject({ status: 'COMPLETED', next: null });
      await expect(shelf.locator('.comeback-card, .comeback-prompt')).toHaveCount(0);
      await shelf.route(comeback, async (route) => {
        const response = await route.fetch();
        const next = { id: randomUUID(), season: 2, number: 1 };
        await route.fulfill({
          response,
          json: { ...(await response.json()), next, pausedDays: 400 },
        });
      });
      await shelf.goto('/shows/' + show.id);
      const recap = shelf.locator('.comeback-recaps');
      await expect(recap).toContainText(secret);
      await expect(recap).toContainText('Staffel 1');
      await expect(recap.getByRole('link', { name: author.username })).toBeVisible();
      await shelf.locator('.comeback-card').screenshot({ path: 'test-results/recap-comeback.png' });
      await shelf.unroute(comeback);
      await shelf.goto('/shows/' + show.id + '?tab=episodes&season=1');
      await shelf.getByRole('button', { name: 'Rückblick auf die Staffel' }).click();
      await expect(shelf.locator('.recap-text')).toContainText(secret);
      await shelf.screenshot({ path: 'test-results/recap-season.png' });

      // Someone else improves it: the comparison is part of the review, the old one steps back.
      await shelf.getByRole('link', { name: 'Zum Rückblick' }).click();
      await shelf.getByRole('link', { name: 'Änderung vorschlagen' }).click();
      await expect(shelf.getByLabel('Was ist passiert?')).toHaveValue(/Abspann/);
      await expect(shelf.locator('.recap-choice')).toContainText('schon einen Rückblick');
      await shelf.getByLabel('Was ist passiert?').fill('Kürzer erzählt: ' + long);
      await shelf.getByRole('button', { name: 'Zur Prüfung einreichen' }).click();
      await expect(shelf.locator('.recap-current')).toContainText('Abspann');
      const next = new URL(shelf.url()).pathname.split('/').at(-1)!;
      expect((await vote(admin, next, { revision: 1 })).status()).toBe(409);
      expect((await vote(admin, next, { revision: 1, currentId: id })).status()).toBe(200);
      published.push(next);
      const title = await get(author, '/season-recaps/title/' + show.id);
      expect(title.seasons[0].recap).toMatchObject({ id: next, version: 2 });
      expect((await get(author, '/season-recaps/' + id)).status).toBe('SUPERSEDED');
      expect((await reader.page.request.get('/api/season-recaps/' + id)).status()).toBe(404);

      // Taking the progress back hides the text again.
      await watch(author, [episodes.at(-1)!.id], false);
      expect(
        (await get(author, '/season-recaps/title/' + show.id)).seasons[0].recap.text,
      ).toBeNull();
      await watch(author, [episodes.at(-1)!.id]);

      // Reported in the app, taken down by moderation; the author gets the reason.
      await page.goto('/shows/' + show.id + '?tab=episodes&season=1');
      await page.getByRole('button', { name: 'Rückblick auf die Staffel' }).click();
      await page.locator('.recap-text').getByRole('button', { name: 'Melden' }).click();
      await page.getByLabel('Spam oder Werbung').check();
      await page.getByRole('button', { name: 'Meldung senden' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect(
        (await post(reader, '/' + next + '/reports', { reason: 'Eigener Text' })).status(),
      ).toBe(400);
      await admin.page.goto('/recaps/' + next);
      await admin.page.getByRole('button', { name: 'Entfernen' }).click();
      await admin.page.getByLabel('Begründung').fill('Aus einer Fanseite kopiert.');
      await admin.page.getByRole('dialog').getByRole('button', { name: 'Entfernen' }).click();
      await expect(admin.page.locator('.route-status')).toContainText('Entfernt');
      expect((await get(author, '/season-recaps/title/' + show.id)).seasons[0].recap).toBeNull();
      expect((await get(reader, '/season-recaps/' + next)).decisionReason).toContain('Fanseite');

      await page.setViewportSize({ width: 390, height: 844 });
      for (const path of ['/recaps', '/recaps/new', '/recaps/' + id, '/recaps/new?from=' + id]) {
        await page.goto(path);
        await expect(page.locator('h1, .route-page, .route-editor, p').first()).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
          path,
        ).toBe(false);
      }
      await page.goto('/recaps/new?title=' + show.id + '&season=1');
      await expect(page.locator('.recap-selects')).toBeVisible();
      await page.screenshot({ path: 'test-results/recap-mobile.png', fullPage: true });
      expect(errors).toEqual([]);
    } finally {
      // A published recap would outlive its author.
      for (const id of published)
        await admin.page.request
          .post('/api/season-recaps/' + id + '/archive', {
            headers: admin.headers,
            data: { reason: 'Ende des Testlaufs' },
          })
          .catch(() => undefined);
      for (const account of [author, reader, moderator, second, admin])
        await account.context.close();
    }
  },
);
