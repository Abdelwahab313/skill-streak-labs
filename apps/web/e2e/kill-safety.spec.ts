import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { checkByKeys, dots, median, onboard, selectByKeys, store } from './helpers/app';
import { API } from './helpers/api';

// A small seeded generator so a failing run can be replayed (the seed is printed).
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test('SC-001: 20 reloads at random points lose nothing and resume at the first unanswered card', async ({ page }) => {
  test.setTimeout(240_000);
  const seed = Number(process.env.KILL_SEED ?? Date.now() % 100000);
  console.log('kill_seed', seed);
  const rand = rng(seed);
  await onboard(page, { go: 'refresh' });
  const day = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }).format(new Date()));

  for (let i = 0; i < 20; i++) {
    // A finished session may have moved on to the once-a-day sign-in prompt; the day is still done.
    const done = (await store<unknown[]>(page, 'getReviews', day)).length >= 12;
    if (done && !(await page.getByTestId('done').isVisible())) await page.goto('/');
    let point = 'between';
    if (!done) {
      const r = rand();
      if (r < 0.4) {
        point = 'select';
        await selectByKeys(page);
      } else if (r < 0.7) {
        point = 'check';
        await checkByKeys(page);
      } else if (r < 0.9) {
        point = 'between';
        await checkByKeys(page);
        await page.keyboard.press('Enter');
      }
    }
    const reviewed = (await store<unknown[]>(page, 'getReviews', day)).length;
    const before = done ? null : await dots(page);
    // The flow lights a dot on next; a checked card's review is stored, so after the reload its dot shows it.
    if (before && point === 'check') {
      const current = before.findIndex((_, k) => k === reviewed - 1);
      before[current] = await page.getByTestId('verdict').getAttribute('data-verdict');
    }
    await page.reload();
    if (reviewed >= 12) {
      // The reload may land on the sign-in prompt the finished session opened; the day itself is done.
      if (!new URL(page.url()).pathname.endsWith('/')) await page.goto('/');
      await expect(page.getByTestId('done')).toBeVisible();
      continue;
    }
    await expect(page.getByTestId('card'), `iteration ${i} (${point})`).toBeVisible();
    const after = await dots(page);
    expect(after.filter((d) => d !== 'pending')).toHaveLength(reviewed);
    if (before) expect(after, `dots after ${point}`).toEqual(before);
    expect(await page.getByTestId('verdict-dots').locator('[aria-current="step"]').getAttribute('data-testid')).toBe(`dot-${reviewed}`);
    expect(await page.locator('[role="radio"][aria-checked="true"]').count()).toBe(0);
    expect(await page.getByTestId('verdict').count()).toBe(0);
    if (await page.getByTestId('typed').count()) expect(await page.getByTestId('typed').inputValue()).toBe('');
  }
});

async function verdictTimes(context: BrowserContext, page: Page, answers: number, offline: boolean): Promise<number[]> {
  const times: number[] = [];
  page.on('console', (m) => {
    const hit = /^verdict_ms (\d+)/.exec(m.text());
    if (hit) times.push(Number(hit[1]));
  });
  await onboard(page, { go: 'refresh' });
  if (offline) {
    await context.route(`${API}/**`, (r) => r.abort());
    await context.setOffline(true);
  }
  const cards = await page.getByTestId('verdict-dots').locator('li').count();
  for (let i = 0; i < cards && times.length < answers; i++) {
    await expect(page.getByTestId('card')).toBeVisible();
    await checkByKeys(page);
    await page.keyboard.press('Enter');
  }
  return times;
}

test('SC-002: verdict_ms online and offline, 20 answers each', async ({ browser }) => {
  test.setTimeout(240_000);
  const run = async (offline: boolean) => {
    const out: number[] = [];
    while (out.length < 20) {
      const context = await browser.newContext();
      out.push(...(await verdictTimes(context, await context.newPage(), 20 - out.length, offline)));
      await context.close();
    }
    return out.slice(0, 20);
  };
  const online = await run(false);
  const offline = await run(true);
  const mOn = median(online);
  const mOff = median(offline);
  console.log('verdict_ms_online', mOn, JSON.stringify(online));
  console.log('verdict_ms_offline', mOff, JSON.stringify(offline));
  expect(mOn).toBeLessThan(100);
  expect(Math.abs(mOn - mOff)).toBeLessThanOrEqual(50);
});
