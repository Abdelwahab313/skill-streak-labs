import { expect, test } from '@playwright/test';
import { checkByKeys, dots, onboard, store } from './helpers/app';
import { API, manifest } from './helpers/api';
import { at } from './helpers/clock';
import { sql } from './helpers/db';
import en from '../../../docs/design/copy/en.json' with { type: 'json' };

// US2 AS3, AS4; FR-017. The bank moves on while a learner is mid-session.
test.describe.configure({ mode: 'serial' });

let original = '';

test.beforeAll(() => {
  sql('DROP TABLE IF EXISTS public.e2e_bundle_backup; CREATE TABLE public.e2e_bundle_backup AS SELECT * FROM content.bundle;');
});
test.afterAll(() => {
  sql('BEGIN; DELETE FROM content.bundle; INSERT INTO content.bundle SELECT * FROM public.e2e_bundle_backup; DROP TABLE public.e2e_bundle_backup; COMMIT;');
});

/** A new draft version of every row, with one `go` card retired; sha256 and bytes follow the body. */
function publish(next: string, retire: string) {
  sql(`BEGIN;
UPDATE content.bundle SET bank_version = '${next}',
  body = jsonb_set(jsonb_set(body::jsonb, '{version}', to_jsonb('${next}'::text)), '{bank_version}', to_jsonb('${next}'::text))::text;
UPDATE content.bundle SET card_count = card_count - 1,
  body = jsonb_set(body::jsonb, '{cards}', (SELECT jsonb_agg(c ORDER BY n) FROM jsonb_array_elements(body::jsonb -> 'cards') WITH ORDINALITY AS e(c, n) WHERE c ->> 'id' <> '${retire}'))::text
  WHERE track = 'go';
UPDATE content.bundle SET sha256 = encode(sha256(convert_to(body, 'UTF8')), 'hex'), bytes = octet_length(body);
COMMIT;`);
}

test('a new bank version mid-session: new bundles, the retired card leaves today, a stale version recovers', async ({ page }) => {
  const fetched: { url: string; status: number }[] = [];
  page.on('response', (r) => r.url().includes('/v1/content/') && fetched.push({ url: r.url().slice(API.length), status: r.status() }));
  await onboard(page, { go: 'refresh', linux: 'learn' });
  for (let i = 0; i < 2; i++) {
    await checkByKeys(page);
    await page.keyboard.press('Enter');
  }
  const day = await page.evaluate(() => new Intl.DateTimeFormat('en-CA').format(new Date()));
  const session = await store<{ cardIds: string[] }>(page, 'getSession', day);
  const retire = session.cardIds.slice(2).find((id) => id.startsWith('go-'))!;
  expect(retire).toBeTruthy();
  original = (await manifest()).bank_version;
  const next = `draft-${Number(original.replace('draft-', '')) + 1}`;
  publish(next, retire);

  fetched.length = 0;
  await page.reload();
  await expect(page.getByTestId('card')).toBeVisible();
  expect(await store<string>(page, 'getKv', 'content_bank_version')).toBe(next);
  expect(fetched.filter((f) => f.url.includes('/tracks/')).map((f) => f.url).sort()).toEqual([`/v1/content/${next}/tracks/go`, `/v1/content/${next}/tracks/linux`]);
  const keys = await page.evaluate(async () => (await (await caches.open('content')).keys()).map((r) => r.url));
  expect(keys.every((k) => k.includes(`/${next}/`))).toBe(true);
  // The stored day keeps its list; the retired id is dropped from what is played.
  expect((await store<{ cardIds: string[] }>(page, 'getSession', day)).cardIds).toHaveLength(12);
  expect(await dots(page)).toHaveLength(11);

  // A client that still holds the old manifest gets 410 for a track and recovers by re-reading it.
  await page.evaluate(() => caches.delete('content'));
  const stale = { bank_version: original, tracks: (await manifest()).tracks };
  let served = false;
  await page.route(`${API}/v1/content/manifest`, (r) => {
    if (served) return r.continue();
    served = true;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stale) });
  });
  fetched.length = 0;
  await page.reload();
  await expect(page.getByTestId('card')).toBeVisible();
  expect(fetched.some((f) => f.status === 410 && f.url.includes(`/${original}/tracks/`))).toBe(true);
  expect(await page.getByTestId('content-notice').count()).toBe(0);
  expect(await store<string>(page, 'getKv', 'content_bank_version')).toBe(next);
});

test('an API that refuses this web version shows the reload notice and the loop keeps working', async ({ page }) => {
  // The server side of MIN_WEB_VERSION is api/auth_test.go (T021); here the client's handling of its 426.
  await page.route(`${API}/v1/install/sync`, (r) => r.fulfill({ status: 426, contentType: 'application/json', body: '{"error":"app_too_old"}' }));
  await onboard(page, { go: 'refresh' });
  // A finished day is the first thing a signed-out install uploads.
  const cards = (await dots(page)).length;
  for (let i = 0; i < cards; i++) {
    await checkByKeys(page);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByTestId('update-required')).toContainText(en['notice.reload']);
  await expect(page.getByTestId('reload')).toBeVisible();
  // Nothing else is blocked: the app still navigates and the finished day still shows.
  await page.goto('/');
  await expect(page.getByTestId('done')).toBeVisible();
});

test("after a 426, Reload and the card's action both work in the next day's session", async ({ page }) => {
  await page.route(`${API}/v1/install/sync`, (r) => r.fulfill({ status: 426, contentType: 'application/json', body: '{"error":"app_too_old"}' }));
  await at(page, '2026-11-10T10:00:00Z');
  await onboard(page, { go: 'refresh' });
  // The sign-in prompt opens after Done has painted; marking it shown for the day keeps Done on screen.
  await store(page, 'setKv', 'signin_prompt_day', '2026-11-10');
  const cards = (await dots(page)).length;
  for (let i = 0; i < cards; i++) {
    await checkByKeys(page);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByTestId('done')).toBeVisible();
  await expect(page.getByTestId('update-required')).toBeVisible();

  await page.clock.setSystemTime(new Date('2026-11-11T10:00:00Z'));
  await page.reload();
  await expect(page.getByTestId('card')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('update-required')).toBeVisible();
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.getByTestId('reload').click({ trial: true, timeout: 5_000 });
    // By the point, not a click: Check is disabled until an option is picked.
    const uncovered = await page.locator('[data-anchor="primary-action"] button').evaluate((button) => {
      const r = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    expect(uncovered, `the card's action at ${width}`).toBe(true);
  }
  await Promise.all([page.waitForEvent('load'), page.getByTestId('reload').click()]);
  await expect(page.getByTestId('card')).toBeVisible({ timeout: 30_000 });
});
