import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { checkByKeys, signInByEmail, store } from './helpers/app';
import en from '../../../docs/design/copy/en.json' with { type: 'json' };
import { uploadHistory } from './helpers/api';
import { token } from './helpers/auth';
import { at } from './helpers/clock';

const FAIL = en['verdict.fail'];

// 012 SC-010: an account restores into a fresh browser exactly; then a miss reads in the one 014 design.
test('restore the 30-day history, then the fail verdict', async ({ page }) => {
  test.setTimeout(120_000);
  const t = token(randomUUID());
  const fixture = await uploadHistory(t);
  await page.addInitScript((v) => {
    localStorage.setItem('e2e_token', v);
  }, t);
  // The fixture's days run to 2026-11-08; the morning after keeps them all in the past and today open.
  await at(page, '2026-11-09T10:00:00');

  // A fresh profile signs in through the email code (ADR-0021: email only at launch).
  await signInByEmail(page);
  await expect(page.getByTestId('card')).toBeVisible({ timeout: 30_000 });

  expect(await store(page, 'getActiveTracks')).toEqual(fixture.active_tracks);
  const states = await page.evaluate(() => Object.fromEntries((window as unknown as { __ss_debug: { getCardStates(): Map<string, unknown> } }).__ss_debug.getCardStates()));
  const expected = Object.fromEntries(Object.entries(fixture.expected.card_states).map(([id, s]) => [id, { due: s.due, fsrs: s.fsrs }]));
  expect(Object.keys(states).sort()).toEqual(Object.keys(expected).sort());
  for (const [id, s] of Object.entries(expected)) expect(states[id], id).toMatchObject(s);
  const done = (await store<{ day: string; status: string }[]>(page, 'dayRecords')).filter((r) => r.status === 'done').map((r) => r.day);
  expect(done).toEqual(fixture.expected.done_days);

  await expectFailVerdict(page);
});

/** Answers cards until one fails, then checks the fail verdict's words and its sans face (014: one skin). */
async function expectFailVerdict(page: Page) {
  for (let i = 0; i < 12; i++) {
    await expect(page.getByTestId('card')).toBeVisible();
    if (await page.getByTestId('typed').count()) {
      await page.getByTestId('typed').focus();
      await page.keyboard.type('zzz-wrong');
      await page.keyboard.press('Enter');
    } else await checkByKeys(page);
    const verdict = page.getByTestId('verdict');
    if ((await verdict.getAttribute('data-verdict')) === 'fail') {
      await expect(verdict).toContainText(FAIL);
      const font = await verdict.evaluate((el) => getComputedStyle(el).fontFamily);
      expect(font).toMatch(/Schibsted Grotesk/);
      await page.keyboard.press('Enter');
      return;
    }
    await page.keyboard.press('Enter');
  }
  throw new Error('no failed card in 12 answers');
}
