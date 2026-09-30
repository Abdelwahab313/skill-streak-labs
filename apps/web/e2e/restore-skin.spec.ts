import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { checkByKeys, store } from './helpers/app';
import { uploadHistory } from './helpers/api';
import { token } from './helpers/auth';

// SC-010, US4 AS3: an account restores into a fresh browser exactly; the skin changes words and fonts only.
test('restore the 30-day history, then Plain and Terminal verdicts', async ({ page }) => {
  test.setTimeout(120_000);
  const t = token(randomUUID());
  const fixture = await uploadHistory(t);
  await page.addInitScript((v) => {
    localStorage.setItem('e2e_token', v);
  }, t);

  // A fresh profile signs in through the callback route, as a Google or Apple return does.
  await page.goto('/auth/callback');
  // The first sign-in with data on the device asks for a work email once (006 FR-009).
  await page.getByTestId('work-skip').click();
  await expect(page.getByTestId('card').or(page.getByTestId('nothing-due')).or(page.getByTestId('done'))).toBeVisible({ timeout: 30_000 });

  expect(await store(page, 'getActiveTracks')).toEqual(fixture.active_tracks);
  const states = await page.evaluate(() => Object.fromEntries((window as unknown as { __ss_debug: { getCardStates(): Map<string, unknown> } }).__ss_debug.getCardStates()));
  const expected = Object.fromEntries(Object.entries(fixture.expected.card_states).map(([id, s]) => [id, { due: s.due, fsrs: s.fsrs }]));
  expect(Object.keys(states).sort()).toEqual(Object.keys(expected).sort());
  for (const [id, s] of Object.entries(expected)) expect(states[id], id).toMatchObject(s);
  const done = (await store<{ day: string; status: string }[]>(page, 'dayRecords')).filter((r) => r.status === 'done').map((r) => r.day);
  expect(done).toEqual(fixture.expected.done_days);

  await expectVerdict(page, 'terminal');
  await page.goto('/profile');
  await page.getByTestId('skin-plain').click();
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'plain');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'plain');
  await page.goto('/');
  await expectVerdict(page, 'plain');
  await page.goto('/profile');
  await page.getByTestId('skin-terminal').click();
  await page.goto('/');
  await expectVerdict(page, 'terminal');
});

/** Answers cards until one fails, then checks the fail word and the label font for `skin`. */
async function expectVerdict(page: Page, skin: 'terminal' | 'plain') {
  for (let i = 0; i < 12; i++) {
    await expect(page.getByTestId('card')).toBeVisible();
    if (await page.getByTestId('typed').count()) {
      await page.getByTestId('typed').focus();
      await page.keyboard.type('zzz-wrong');
      await page.keyboard.press('Enter');
    } else await checkByKeys(page);
    const verdict = page.getByTestId('verdict');
    if ((await verdict.getAttribute('data-verdict')) === 'fail') {
      await expect(verdict).toHaveText(skin === 'plain' ? 'incorrect' : 'fail');
      const font = await verdict.evaluate((el) => getComputedStyle(el).fontFamily);
      expect(font).toMatch(skin === 'plain' ? /Inter/ : /JetBrains Mono/);
      await page.keyboard.press('Enter');
      return;
    }
    await page.keyboard.press('Enter');
  }
  throw new Error(`no failed card in 12 answers (${skin})`);
}
