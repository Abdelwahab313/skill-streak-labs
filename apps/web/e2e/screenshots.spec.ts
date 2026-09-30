import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { checkByKeys, median, onboard, store } from './helpers/app';
import { token } from './helpers/auth';

const OUT = '/tmp/web-shots';
mkdirSync(OUT, { recursive: true });

type Skin = 'terminal' | 'plain';

/** SC-008 at 360 px: no horizontal scroll, every button and link at least 44 × 44. */
async function check(page: Page, width: number, name: string) {
  const layout = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
    small: [...document.querySelectorAll<HTMLElement>('button, a')]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => ({ id: el.getAttribute('data-testid') ?? el.textContent?.slice(0, 20), r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ id, r }) => `${id} ${Math.round(r.width)}×${Math.round(r.height)}`),
  }));
  expect(layout.scroll, `${name}: horizontal scroll`).toBeLessThanOrEqual(layout.inner);
  if (width === 360) expect(layout.small, `${name}: tap targets under 44 px`).toEqual([]);
}

async function shot(page: Page, skin: Skin, width: number, name: string) {
  await check(page, width, name);
  await page.screenshot({ path: `${OUT}/${skin}-${width}-${name}.png`, fullPage: true });
}

async function run(browser: Browser, skin: Skin, width: number) {
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  await context.addInitScript((v) => localStorage.setItem('e2e_token', v), token(randomUUID()));
  const page = await context.newPage();
  await page.goto('/auth/callback');
  await expect(page.getByTestId('track-go')).toBeVisible();
  if (skin === 'plain') {
    await store(page, 'setKv', 'skin', 'plain');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-skin', 'plain');
  }
  await shot(page, skin, width, 'onboarding');
  await page.getByTestId('track-go').click();
  await page.getByTestId('continue').click();
  await shot(page, skin, width, 'onboarding-goals');
  await page.getByTestId('goal-refresh').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('card')).toBeVisible();
  await shot(page, skin, width, 'session');
  await checkByKeys(page);
  await shot(page, skin, width, 'session-verdict');
  await page.keyboard.press('Enter');
  const cards = await page.getByTestId('verdict-dots').locator('li').count();
  for (let i = 1; i < cards; i++) {
    await checkByKeys(page);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByTestId('done')).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, skin, width, 'done');
  for (const [route, id, name] of [
    ['/profile', 'screen-profile', 'profile'],
    ['/profile/tracks', 'screen-tracks', 'tracks'],
    ['/profile/account', 'screen-account', 'account'],
    ['/profile/account/work-email', 'screen-workemail', 'work-email'],
    ['/sign-in?from=/profile', 'screen-signin', 'sign-in'],
  ] as const) {
    await page.goto(route);
    await expect(page.getByTestId(id)).toBeVisible();
    await shot(page, skin, width, name);
  }
  await store(page, 'setKv', 'keep_which_pending', JSON.stringify({ learner_id: 'L', summary: { days_done: 4, active_tracks: ['linux'] } }));
  await page.goto('/sign-in/keep-which');
  await expect(page.getByTestId('screen-keepwhich')).toBeVisible();
  await shot(page, skin, width, 'keep-which');
  await store(page, 'setKv', 'keep_which_pending', '');

  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByTestId('guard')).toBeVisible();
  await shot(second, skin, width, 'guard-other-tab');
  await context.close();

  const offline = await browser.newContext({ viewport: { width, height: 800 }, offline: false });
  const first = await offline.newPage();
  await offline.route('**/v1/content/**', (r) => r.abort());
  await first.goto('/');
  await expect(first.getByTestId('content-notice')).toBeVisible();
  if (skin === 'plain') {
    await store(first, 'setKv', 'skin', 'plain');
    await first.reload();
    await expect(first.getByTestId('content-notice')).toBeVisible();
  }
  await shot(first, skin, width, 'content-offline-first');
  await offline.close();
}

for (const skin of ['terminal', 'plain'] as const)
  for (const width of [360, 1280])
    test(`every route, ${skin}, ${width} px (SC-008)`, async ({ browser }) => {
      test.setTimeout(120_000);
      await run(browser, skin, width);
    });

// SC-012: the door on Done costs nothing visible: last answer to Done's <main> paint, with and without it.
test('door timing: 20 sessions with the door, 20 without, medians within 20 ms', async ({ browser }) => {
  test.setTimeout(600_000);
  const measure = async (door: boolean) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await onboard(page, { go: 'refresh' });
    const day = await page.evaluate(() => new Intl.DateTimeFormat('en-CA').format(new Date()));
    // Keeps this signed-out learner on Done: the once-a-day sign-in prompt counts as shown.
    await store(page, 'setKv', 'signin_prompt_day', day);
    if (door) {
      await store(page, 'setKv', 'door_day', day);
      await store(page, 'setKv', 'door_current', 'pro');
    } else await store(page, 'setKv', 'doors_hidden', '1');
    const cards = await page.getByTestId('verdict-dots').locator('li').count();
    for (let i = 0; i < cards; i++) await checkByKeys(page).then(() => (i < cards - 1 ? page.keyboard.press('Enter') : undefined));
    const painted = page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const t0 = performance.now();
          const seen = () => {
            if (!document.querySelector('[data-testid="done"]')) return false;
            requestAnimationFrame(() => resolve(performance.now() - t0));
            return true;
          };
          if (seen()) return;
          const mo = new MutationObserver(() => seen() && mo.disconnect());
          mo.observe(document.body, { childList: true, subtree: true });
        }),
    );
    await page.keyboard.press('Enter');
    const ms = await painted;
    expect(await page.getByTestId('door-pro').count()).toBe(door ? 1 : 0);
    await context.close();
    return ms;
  };
  const withDoor: number[] = [];
  const without: number[] = [];
  for (let i = 0; i < 20; i++) {
    withDoor.push(await measure(true));
    without.push(await measure(false));
  }
  const a = median(withDoor);
  const b = median(without);
  console.log('door_ms', JSON.stringify({ withDoor: a, without: b, withDoorAll: withDoor.map(Math.round), withoutAll: without.map(Math.round) }));
  expect(Math.abs(a - b)).toBeLessThanOrEqual(20);
});
