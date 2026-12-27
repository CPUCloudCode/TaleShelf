import { expect, test, type Page } from './fixtures';
import { localOnly, member, removeSubjects } from './book-accounts';

test.use({ actionTimeout: 20000 });
test.beforeAll(localOnly);
test.afterAll(({ request }) => removeSubjects(request));

const save = async (page: Page) => {
  await page.getByRole('button', { name: 'Als Entwurf speichern' }).click();
  await expect(page.locator('.toast').last()).toContainText('Entwurf gespeichert');
  await expect(page).toHaveURL(/draft=[0-9a-f-]{36}$/);
  return page.url().split('draft=')[1]!;
};
const row = (page: Page, name: string) => page.locator('.draft-row', { hasText: name });

test(
  'lists and routes are saved unfinished, go on later and disappear once submitted',
  { tag: '@tmdb' },
  async ({ browser, request }) => {
    test.setTimeout(300000);
    const author = await member(browser, request);
    const other = await member(browser, request);
    const { page, headers } = author;
    const api = page.request;
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const drafts = (kind: string) =>
      api.get('/api/drafts?kind=' + kind).then(async (r) => (await r.json()).items);
    try {
      /* An official list without a name */
      await page.goto('/lists/new');
      const button = page.getByRole('button', { name: 'Als Entwurf speichern' });
      await expect(button).toBeDisabled();
      await page.getByRole('radio', { name: /Offizielle Liste/ }).check();
      await page.getByRole('combobox').fill('Matrix');
      const films = page.getByRole('option').filter({ hasText: /Film/ });
      await films.nth(0).click();
      const id = await save(page);
      const items = page.locator('.plist-edit-row');
      const first = await items.nth(0).locator('strong').innerText();

      // Saved is saved: leaving no longer asks, and a reload brings everything back.
      await page.reload();
      await expect(items).toHaveCount(1);
      await expect(items.nth(0)).toContainText(first);
      await expect(page.getByRole('radio', { name: /Offizielle Liste/ })).toBeChecked();
      await page.getByRole('radio', { name: /Eigene Liste/ }).check();
      const name = 'Entwurf ' + author.username;
      await page.getByLabel('Name der Liste').fill(name);
      // Unsaved changes ask before they are lost.
      await page.getByRole('link', { name: 'Kalender', exact: true }).first().click();
      const question = page.getByRole('dialog', { name: 'Ohne Speichern verlassen?' });
      await question.getByRole('button', { name: 'Weiter bearbeiten' }).click();
      expect(await save(page)).toBe(id);
      expect(await drafts('LIST')).toMatchObject([
        { id, title: name, listKind: 'COMMUNITY', count: 1, change: false },
      ]);

      // Private: nobody else reads, changes or deletes it, and a second tab does not overwrite it.
      expect((await other.page.request.get('/api/drafts/' + id)).status()).toBe(404);
      expect(
        (await other.page.request.delete('/api/drafts/' + id, { headers: other.headers })).status(),
      ).toBe(404);
      expect((await request.get('/api/drafts?kind=LIST')).status()).toBe(401);
      const { content } = await api.get('/api/drafts/' + id).then((r) => r.json());
      const put = (revision: number) =>
        api.put('/api/drafts/' + id, { headers, data: { content, revision } });
      expect((await put(1)).status()).toBe(409);

      // The overview leads back; finished, the list is submitted and the draft is gone.
      await page.goto('/lists/mine');
      await expect(row(page, name)).toContainText('Eigene Liste · 1 Titel');
      await page.screenshot({ path: 'test-results/drafts-lists.png', fullPage: true });
      await page.goto('/lists/new');
      await expect(page.getByText('Du hast 1 gespeicherten Entwurf.')).toBeVisible();
      await page.getByRole('link', { name: 'Weitermachen' }).click();
      await row(page, name).getByRole('link').click();
      await expect(page.getByLabel('Name der Liste')).toHaveValue(name);
      await page.getByRole('combobox').fill('Matrix');
      await films.nth(1).click();
      await expect(items).toHaveCount(2);
      await page.locator('.plist-languages button', { hasText: 'Englisch' }).click();
      await page.getByLabel('Name der Liste').fill(name + ' (EN)');
      await page.screenshot({ path: 'test-results/drafts-editor.png', fullPage: true });
      await page.getByRole('button', { name: 'Zur Prüfung einreichen' }).click();
      await expect(page).toHaveURL(/\/lists\/proposals\/[0-9a-f-]{36}$/);
      expect(await drafts('LIST')).toEqual([]);

      /* Changing an open proposal later; it is withdrawn in the meantime */
      const proposal = page.url().split('/').at(-1)!;
      await page.goto('/lists/proposals/' + proposal + '/edit');
      await page.getByLabel('Name der Liste').fill(name + ' neu');
      await save(page);
      await page.reload();
      await expect(page.getByLabel('Name der Liste')).toHaveValue(name + ' neu');
      const [change] = await drafts('LIST');
      expect(change).toMatchObject({ change: true });
      // Revised elsewhere since: the draft stays as it was, but says so.
      const older = await api.get('/api/drafts/' + change.id).then((r) => r.json());
      await expect(page.getByText('gab es eine neuere Fassung')).toHaveCount(0);
      const { language, texts, ranked, tags, items: entries } = older.content;
      const revised = await api.put('/api/public-lists/proposals/' + proposal, {
        headers,
        data: {
          ...{ language, texts, ranked, tags, items: entries },
          reason: 'Newer',
          revision: older.content.proposal.revision,
        },
      });
      expect(revised.ok()).toBe(true);
      await page.reload();
      await expect(page.getByText('gab es eine neuere Fassung')).toBeVisible();
      await expect(page.getByLabel('Name der Liste')).toHaveValue(name + ' neu');
      await api.delete('/api/public-lists/proposals/' + proposal, { headers });
      await page.goto('/lists/mine');
      await row(page, name + ' neu')
        .getByRole('link')
        .click();
      await expect(page.getByText('gibt es so nicht mehr')).toBeVisible();
      await expect(items).toHaveCount(2);
      await page.goto('/lists/mine');
      await page.getByRole('button', { name: 'Entwurf „' + name + ' neu“ löschen' }).click();
      await page
        .getByRole('dialog', { name: 'Entwurf „' + name + ' neu“ löschen?' })
        .getByRole('button', { name: 'Löschen', exact: true })
        .click();
      await expect(page.locator('.draft-row')).toHaveCount(0);

      /* A viewing route with a season, a note and nothing else */
      await page.goto('/routes/new');
      await page.getByRole('combobox', { name: 'Schritt suchen' }).fill('Breaking Bad');
      await page
        .getByRole('option', { name: /^Breaking Bad/ })
        .first()
        .click();
      const steps = page.locator('.route-edit-step');
      await page.getByRole('button', { name: 'Staffel 2 anfügen' }).click();
      await expect(steps).toHaveCount(2);
      await save(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/routes?tab=mine');
      await expect(row(page, 'Noch ohne Namen')).toContainText('2 Schritte');
      await page.screenshot({ path: 'test-results/drafts-routes-phone.png', fullPage: true });
      await row(page, 'Noch ohne Namen').getByRole('link').click();
      await expect(steps).toHaveCount(2);
      await expect(steps.nth(1)).toContainText('Staffel 2');
      await page.getByRole('combobox', { name: 'Ziel suchen' }).fill('El Camino');
      await page
        .getByRole('option', { name: /^El Camino/ })
        .first()
        .click();
      await page.getByLabel('Name der Route').fill(name);
      await save(page);
      const buttons = page.locator('.button-row.end');
      await buttons.scrollIntoViewIfNeeded();
      await page.screenshot({ path: 'test-results/drafts-editor-phone.png' });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
      await page.reload();
      await expect(page.locator('.route-goal-name')).toContainText('El Camino');
      await page.locator('.plist-languages button', { hasText: 'Englisch' }).click();
      await page.getByLabel('Name der Route').fill(name + ' (EN)');
      await page.getByRole('button', { name: 'Zur Prüfung einreichen' }).click();
      await expect(page).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
      expect(await drafts('ROUTE')).toEqual([]);

      /* At most 30 per kind */
      const empty = { kind: 'ROUTE', language: 'de', texts: {}, goal: null, steps: [] };
      const create = () => api.post('/api/drafts', { headers, data: { content: empty } });
      for (let count = 0; count < 30; count++) expect((await create()).ok()).toBe(true);
      expect((await create()).status()).toBe(429);
      expect(await drafts('ROUTE')).toHaveLength(30);
      expect(errors).toEqual([]);
    } finally {
      await author.context.close();
      await other.context.close();
    }
  },
);
