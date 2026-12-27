import { test, expect, type APIRequestContext, type Browser } from './fixtures';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { strFromU8, unzipSync } from '../../apps/worker/node_modules/fflate/esm/index.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const origin = process.env.APP_ORIGIN ?? 'http://localhost:4180';
const identity = process.env.IDENTITY_ORIGIN ?? 'http://localhost:4181';
const subjects: string[] = [];
const password = randomBytes(24).toString('hex');

async function admin(request: APIRequestContext) {
  const result = await request.post(identity + '/realms/master/protocol/openid-connect/token', {
    form: {
      client_id: 'admin-cli',
      grant_type: 'password',
      username: process.env.KEYCLOAK_ADMIN ?? '',
      password: process.env.KEYCLOAK_ADMIN_PASSWORD ?? '',
    },
  });
  expect(result.ok()).toBeTruthy();
  return { Authorization: 'Bearer ' + (await result.json()).access_token };
}
async function member(browser: Browser, request: APIRequestContext) {
  const username = 'an_' + randomBytes(5).toString('hex');
  const result = await request.post(identity + '/admin/realms/taleshelf/users', {
    headers: await admin(request),
    data: {
      username,
      email: username + '@example.test',
      emailVerified: true,
      enabled: true,
      credentials: [{ type: 'password', value: password, temporary: false }],
    },
  });
  expect(result.status()).toBe(201);
  subjects.push(result.headers().location!.split('/').at(-1)!);
  const context = await browser.newContext({
    baseURL: origin,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    viewport: { width: 1360, height: 960 },
  });
  const page = await context.newPage();
  for (let attempt = 0; attempt < 3; attempt++) {
    const login = await page.goto('/api/auth/login?returnTo=/');
    if (login?.status() !== 429) break;
    const seconds = Math.min(120, Math.max(1, Number(login.headers()['retry-after']) || 60));
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
  }
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(password);
  await page.locator('#kc-login').click();
  await expect(page).toHaveURL(origin + '/');
  const session = await page.request.get('/api/auth/session').then((r) => r.json());
  return {
    context,
    page,
    username: session.user.username as string,
    headers: { Origin: origin, 'x-csrf-token': session.csrfToken as string },
  };
}
test.beforeAll(() => {
  if (
    ![origin, identity].every((url) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname))
  )
    throw Error('Local fixtures only.');
});
test.afterAll(async ({ request }) => {
  await mkdir('test-results', { recursive: true });
  const previous = JSON.parse(
    await readFile('test-results/identity-subjects.json', 'utf8').catch(() => '[]'),
  ) as string[];
  await writeFile(
    'test-results/identity-subjects.json',
    JSON.stringify([...new Set([...previous, ...subjects])]),
  );
  for (const subject of subjects)
    await request.delete(identity + '/admin/realms/taleshelf/users/' + subject, {
      headers: await admin(request),
    });
});

// Made up: real AniList exports hold the whole account next to the lists.
const anilist = JSON.stringify({
  user: {
    id: 1,
    display_name: 'e2e',
    email: 'private-address@example.test',
    ip: '192.0.2.7',
    custom_lists: { anime: ['Beste'], manga: [] },
  },
  lists: [
    // Attack on Titan, seasons 1 and 2, and Spirited Away.
    entry(16498, { status: 2, score: 90, progress: 25, repeat: 1, custom_lists: '[1]' }),
    entry(20958, { status: 0, score: 80, progress: 3, notes: 'Weiter ab Folge 4' }),
    entry(199, { status: 2, score: 95, progress: 1, private: 1, finished_on: 20240310 }),
    { ...entry(30013, { status: 0, progress: 20 }), series_type: 1 },
  ],
  favourites: [{ id: 1, favourite_id: 16498, favourite_type: 1, order: 1 }],
  activity: [{ object_value: 'private message' }],
});
function entry(id: number, values: Record<string, unknown>) {
  return {
    id,
    series_type: 0,
    series_id: id,
    score: 0,
    repeat: 0,
    private: 0,
    notes: null,
    custom_lists: '[]',
    started_on: 0,
    finished_on: 0,
    created_at: '2024-05-01 10:00:00',
    ...values,
  };
}
const mal = gzipSync(
  '<?xml version="1.0" encoding="UTF-8" ?><myanimelist><myinfo><user_export_type>1</user_export_type></myinfo>' +
    '<anime><series_animedb_id>164</series_animedb_id><series_title><![CDATA[Mononoke Hime]]></series_title>' +
    '<series_type>Movie</series_type><series_episodes>1</series_episodes><my_watched_episodes>1</my_watched_episodes>' +
    '<my_score>9</my_score><my_status>Completed</my_status></anime></myanimelist>',
);

test('AniList and MyAnimeList: only the chosen list is uploaded, seasons become one show', async ({
  browser,
  request,
}) => {
  test.setTimeout(240000);
  const catalog = await request.get('/api/catalog?type=MOVIE&list=popular').then((r) => r.json());
  test.skip(!catalog.configured, 'TMDB not configured');
  const me = await member(browser, request);
  const page = me.page;
  const api = page.request;
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Playwright does not show file bodies, so the page itself notes what it sends.
  await page.addInitScript(() => {
    const sent: string[] = ((window as unknown as { sent: string[] }).sent = []);
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes('/api/me/transfers/import'))
        sent.push(url + '\n' + (await new Response(init?.body).text()));
      return original(input, init);
    };
  });
  const choose = async (name: string, mimeType: string, buffer: Buffer) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Datei auswählen', exact: true }).click();
    await (await chooser).setFiles({ name, mimeType, buffer });
  };
  const source = (name: string) =>
    page
      .getByRole('group', { name: 'Datenquelle', exact: true })
      .getByRole('radio', { name, exact: true });
  const kind = (name: string) =>
    page
      .getByRole('group', { name: 'Was möchtest du importieren?' })
      .getByRole('radio', { name, exact: true });
  const ready = () =>
    expect(page.getByText('Bereit zur Prüfung', { exact: true })).toBeVisible({ timeout: 150000 });
  const entryOf = async (type: string, id: number) => {
    const title = await api.get(`/api/catalog/resolve/${type}/${id}`).then((r) => r.json());
    return {
      library: await api.get('/api/library/' + title.id).then((r) => r.json()),
      tracking: await api.get('/api/tracking/' + title.id).then((r) => r.json()),
    };
  };
  try {
    await page.goto('/settings?section=data');
    await source('AniList').check();
    await expect(page.getByRole('link', { name: /anilist\.co\/settings/ })).toBeVisible();
    await expect(kind('Anime')).toBeChecked();
    // Another file is refused in the browser.
    await choose('something.json', 'application/json', Buffer.from('{"a":1}'));
    await expect(page.getByText(/kein Datenexport von AniList/)).toBeVisible();
    await choose('anilist_gdpr_data.json', 'application/json', Buffer.from(anilist));
    const choice = page.getByRole('group', { name: 'Was möchtest du importieren?' });
    await expect(choice).toContainText('3 Einträge');
    await expect(choice).toContainText('1 Eintrag');
    await kind('Manga').check();
    await expect(choice).toContainText('Band 1');
    await page.screenshot({ path: 'test-results/anime-import-manga.png', fullPage: true });
    await kind('Anime').check();
    await page.getByRole('button', { name: 'Vorschau vorbereiten', exact: true }).click();
    await ready();
    const uploads = await page.evaluate(() => (window as unknown as { sent: string[] }).sent);
    expect(uploads).toHaveLength(1);
    expect(uploads[0]).toContain('16498');
    for (const secret of ['private-address', '192.0.2.7', 'private message', '30013'])
      expect(uploads[0]).not.toContain(secret);

    await page.getByLabel('Nur offene Zuordnungen zeigen').uncheck();
    const rows = page.locator('.transfer-row');
    await expect(rows).toHaveCount(2);
    const show = rows.filter({ hasText: 'Attack on Titan' });
    await expect(show).toContainText('28 Folgen');
    await expect(show).toContainText('Am Schauen');
    await expect(rows.filter({ hasNotText: 'Attack on Titan' })).toContainText('Nur ich');
    await page.screenshot({ path: 'test-results/anime-import-preview.png', fullPage: true });
    await page.getByRole('radio', { name: 'Öffentlich', exact: true }).first().check();
    await page.getByRole('button', { name: /^Übersicht ansehen und importieren/ }).click();
    await page
      .getByRole('dialog', { name: 'Das wird importiert' })
      .getByRole('button', { name: '2 Titel importieren', exact: true })
      .click();
    const status = async () =>
      (await api.get('/api/me/transfers').then((r) => r.json())).items[0]?.status;
    await expect.poll(status, { timeout: 60000 }).toBe('COMPLETED');

    const titan = await entryOf('TV', 1429);
    expect(titan.library).toMatchObject({
      status: 'WATCHING',
      favorite: true,
      visibility: 'PUBLIC',
      notes: 'S2: Weiter ab Folge 4',
    });
    expect(titan.tracking.progress.watched).toBe(28);
    // Hidden at AniList: private although "public" was chosen, with its real day.
    const film = await entryOf('MOVIE', 129);
    expect(film.library).toMatchObject({ status: 'COMPLETED', rating: 95, visibility: 'PRIVATE' });
    expect(film.tracking.watchCount).toBe(1);

    // A complete copy of the data explains itself and holds no secrets.
    const exported = await api.post('/api/me/transfers/export', { headers: me.headers, data: {} });
    expect(exported.status()).toBe(202);
    await expect.poll(status, { timeout: 60000 }).toBe('COMPLETED');
    const jobs = (await api.get('/api/me/transfers').then((r) => r.json())).items;
    const download = await api.get('/api/me/transfers/' + jobs[0].id + '/download');
    const archive = unzipSync(await download.body());
    expect(strFromU8(archive['DATENSCHUTZ.txt']!)).toContain('Nicht in diesem Archiv');
    const data = strFromU8(archive['taleshelf.json']!);
    expect(data).toContain('Weiter ab Folge 4');
    for (const secret of ['passwordHash', 'tokenHash', 'secretHash', '"_locale"'])
      expect(data).not.toContain(secret);

    // Undo removes what the import added.
    const undone = await api.post('/api/me/transfers/' + jobs[1].id + '/undo', {
      headers: me.headers,
    });
    expect(undone.status()).toBe(202);
    const imported = async () =>
      (await api.get('/api/me/transfers').then((r) => r.json())).items[1]?.status;
    await expect.poll(imported, { timeout: 60000 }).toBe('UNDONE');
    expect((await entryOf('MOVIE', 129)).tracking.watchCount).toBe(0);
    expect((await entryOf('TV', 1429)).tracking.progress.watched).toBe(0);

    // MyAnimeList: the file as downloaded, recognised by its name.
    await page.reload();
    await choose('animelist_1700000000_-_1.xml.gz', 'application/gzip', mal);
    await expect(source('MyAnimeList')).toBeChecked();
    await expect(kind('Manga')).toBeDisabled();
    await page.getByRole('button', { name: 'Vorschau vorbereiten', exact: true }).click();
    await ready();
    await page.getByLabel('Nur offene Zuordnungen zeigen').uncheck();
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText('TMDB 128');
    expect(errors).toEqual([]);
  } finally {
    await me.context.close();
  }
});
