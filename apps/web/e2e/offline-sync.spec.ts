import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { cardCount, checkByKeys, onboard, signInByEmail } from './helpers/app';
import { API } from './helpers/api';
import { token } from './helpers/auth';
import { count } from './helpers/db';

const gz = (path: string) => gzipSync(readFileSync(path)).length;

test('SC-003, SC-006: two tracks fetched once, a full session offline, uploaded within 60 s', async ({ browser }) => {
  test.setTimeout(180_000);
  const learner = randomUUID();
  const t = token(learner);
  const context = await browser.newContext();
  await context.addInitScript((v) => localStorage.setItem('e2e_token', v), t);
  const page = await context.newPage();

  const content: { url: string; status: number; headers: Record<string, string>; bytes: number }[] = [];
  page.on('response', async (r) => {
    if (!r.url().includes('/v1/content/')) return;
    const bytes = Number((await r.request().sizes()).responseBodySize);
    content.push({ url: r.url().slice(API.length), status: r.status(), headers: r.headers(), bytes });
  });
  // Sign in first, as a Google return does: the install is linked (kv.learner_id), then onboarding.
  await signInByEmail(page);
  await expect(page.getByTestId('track-go')).toBeVisible();
  await onboard(page, { go: 'refresh', linux: 'learn' });

  const tracks = content.filter((c) => c.url.includes('/tracks/'));
  expect(content.filter((c) => c.url === '/v1/content/manifest').length).toBeGreaterThanOrEqual(1);
  expect(tracks.map((c) => c.url.split('/').pop()).sort()).toEqual(['go', 'linux']);
  for (const c of tracks) {
    expect(c.headers['content-encoding']).toBe('gzip');
    expect(c.headers['etag']).toMatch(/^"[0-9a-f]{64}"$/);
    expect(c.headers['cache-control']).toContain('immutable');
  }

  // Font faces load on first use (a verdict's 700 weight); fetch them while online so only the answer path shows below.
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
  // Offline: every request on the answer path would show here.
  const during: string[] = [];
  const onRequest = (r: { url(): string }) => during.push(r.url());
  await context.route(`${API}/**`, (r) => r.abort());
  await context.setOffline(true);
  page.on('request', onRequest);
  const cards = await cardCount(page);
  for (let i = 0; i < cards; i++) {
    await checkByKeys(page);
    if (i < cards - 1) await page.keyboard.press('Enter');
  }
  page.off('request', onRequest);
  expect(during, 'requests while answering offline').toEqual([]);
  await page.keyboard.press('Enter');

  await context.unroute(`${API}/**`);
  await context.setOffline(false);
  const started = Date.now();
  await expect.poll(() => count(`SELECT count(*) FROM review WHERE learner_id = '${learner}'`), { timeout: 60_000 }).toBe(cards);
  const uploadMs = Date.now() - started;

  const dist = new URL('../dist/assets/', import.meta.url).pathname;
  const files = readdirSync(dist);
  const shell = files.filter((f) => /\.(js|css)$/.test(f) && !f.startsWith('sqlite.worker')).reduce((n, f) => n + gz(dist + f), 0);
  const worker = files.filter((f) => f.startsWith('sqlite.worker')).reduce((n, f) => n + gz(dist + f), 0);
  const wasm = files.filter((f) => f.endsWith('.wasm')).reduce((n, f) => n + gz(dist + f), 0);
  const transfer = tracks.reduce((n, c) => n + c.bytes, 0);
  console.log('sizes', JSON.stringify({ cards, uploadMs, tracks: tracks.map((c) => [c.url.split('/').pop(), c.bytes]), transfer, shellGz: shell, workerGz: worker, wasmGz: wasm }));
  await context.close();
});
