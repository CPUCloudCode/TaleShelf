import { test, expect, type BrowserContext, type Page } from './fixtures';
import { localOnly, member, origin, removeSubjects } from './book-accounts';

test.use({ actionTimeout: 10000 });
test.beforeAll(localOnly);
test.afterAll(async ({ request }) => removeSubjects(request));

const site = 'https://taleshelf.app';
const userAgent =
  'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Mobile Safari/537.36 TaleshelfApp/0.2.0 (android; direct)';

type ShellWindow = Window & {
  Capacitor?: unknown;
  openLink?: (url: string) => void;
  splashEndedAt?: string;
};

/**
 * Stands in for the Android shell. Like the real one it reports the link that started the app twice
 * at first, as an event and as launch URL, and repeats the launch URL after every page load.
 */
async function shell(context: BrowserContext, launch?: string) {
  await context.addInitScript((url) => {
    const target = window as ShellWindow;
    target.Capacitor = {
      isNativePlatform: () => true,
      Plugins: {
        SplashScreen: { hide: async () => void (target.splashEndedAt ??= location.pathname) },
        App: {
          getLaunchUrl: async () => (url ? { url } : undefined),
          addListener: async (name: string, handler: (data: { url: string }) => void) => {
            if (name !== 'appUrlOpen') return { remove: () => undefined };
            target.openLink = (link) => handler({ url: link });
            if (url && !sessionStorage.getItem('test.reported')) {
              sessionStorage.setItem('test.reported', '1');
              handler({ url });
            }
            return { remove: () => undefined };
          },
        },
      },
    };
  }, launch);
}
/** The phone hands a link to the running app. */
const openLink = async (page: Page, url: string) => {
  await page.waitForFunction(() => !!(window as ShellWindow).openLink);
  await page.evaluate((link) => (window as ShellWindow).openLink!(link), url);
};

test('the site names the Android app that may open its links', async ({ request }) => {
  const response = await request.get('/.well-known/assetlinks.json', { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/json');
  expect((await response.json())[0].target.package_name).toBe('app.taleshelf');
  // Without an Apple team there is nothing to claim yet.
  const apple = await request.get('/.well-known/apple-app-site-association', { maxRedirects: 0 });
  if (process.env.APPLE_TEAM_ID)
    expect(apple.headers()['content-type']).toContain('application/json');
  else expect(apple.status()).toBe(404);
});

test('a link starts the app on its page, once', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, userAgent });
  try {
    await shell(context, site + '/search?type=lists');
    const page = await context.newPage();
    await page.goto('/');
    await expect(page).toHaveURL(origin + '/search?type=lists');
    // The splash hides the start page on the way.
    await expect
      .poll(() => page.evaluate(() => (window as ShellWindow).splashEndedAt))
      .toBe('/search');
    // Moving on and reloading stays there, although the shell still reports the first link.
    await page.goto('/rankings');
    await page.waitForFunction(() => !!(window as ShellWindow).splashEndedAt);
    await page.reload();
    await page.waitForFunction(() => !!(window as ShellWindow).splashEndedAt);
    await expect(page).toHaveURL(origin + '/rankings');
    // The next link arrives in the running app, also the same one again; back leads back.
    await openLink(page, site + '/search?type=lists');
    await expect(page).toHaveURL(origin + '/search?type=lists');
    await page.goBack();
    await expect(page).toHaveURL(origin + '/rankings');
    // Neither other sites nor sign-in and account pages are opened this way.
    for (const link of [
      'https://evil.example/lists',
      site + '/api/auth/login',
      site + '/settings',
      'javascript:alert(1)',
    ])
      await openLink(page, link);
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(origin + '/rankings');
  } finally {
    await context.close();
  }
});

test('a link asks before it replaces unsaved input', async ({ browser, request }) => {
  test.setTimeout(90000);
  const me = await member(browser, request);
  const context = await browser.newContext({
    baseURL: origin,
    userAgent,
    locale: 'de-DE',
    storageState: await me.context.storageState(),
  });
  try {
    await shell(context);
    const page = await context.newPage();
    await page.goto('/community/submit');
    await page.locator('#post-title').fill('Ein Entwurf');
    await openLink(page, site + '/rankings');
    const discard = page.getByRole('dialog');
    await discard.getByRole('button', { name: 'Weiter bearbeiten' }).click();
    await expect(page.locator('#post-title')).toHaveValue('Ein Entwurf');
    await expect(page).toHaveURL(/\/community\/submit/);
    await openLink(page, site + '/movies');
    await discard.getByRole('button', { name: 'Verwerfen' }).click();
    await expect(page).toHaveURL(origin + '/movies');
  } finally {
    await context.close();
    await me.context.close();
  }
});
