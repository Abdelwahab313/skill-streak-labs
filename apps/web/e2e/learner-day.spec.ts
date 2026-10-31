// 014 US5 AS1, AS2 (FR-040): the learner day turns at 04:00 local, not at midnight.
// Europe/Berlin is UTC+1 on these dates, so local 00:30 on 2026-11-11 is 23:30Z the day before.
import { expect, test, type Page } from '@playwright/test';
import { checkByKeys, onboard, store } from './helpers/app';
import { at } from './helpers/clock';

test.use({ timezoneId: 'Europe/Berlin', reducedMotion: 'reduce' });

type Session = { localDay: string; doneAt: number | null } | null;

async function finishSession(page: Page): Promise<void> {
  const card = page.getByTestId('card');
  const done = page.getByTestId('done');
  // Signed out, the once-a-day sign-in prompt can stand between the last card and Done.
  const notNow = page.getByTestId('signin-not-now');
  for (let i = 0; i < 12; i++) {
    await expect(card.or(done).or(notNow)).toBeVisible();
    if (!(await card.isVisible())) break;
    await checkByKeys(page);
    await page.keyboard.press('Enter');
  }
  await expect(done.or(notNow)).toBeVisible();
  if (await notNow.isVisible()) await notNow.click();
  await expect(done).toBeVisible();
}

test('a session finished at 00:30 belongs to the evening before, and the day turns at 04:00', async ({ page }) => {
  await at(page, '2026-11-10T23:30:00Z');
  await onboard(page, { go: 'refresh' });
  // The sign-in prompt opens after Done has painted; marking it shown for the day keeps Done on screen.
  await store(page, 'setKv', 'signin_prompt_day', '2026-11-10');
  await finishSession(page);

  // AS1: recorded on learner day 2026-11-10; Done names 04:00 as the next opening.
  const evening = await store<Session>(page, 'getSession', '2026-11-10');
  expect(evening?.doneAt).not.toBeNull();
  expect(await store<Session>(page, 'getSession', '2026-11-11')).toBeNull();
  await expect(page.getByTestId('next-session')).toContainText('04:00');

  // AS2: at 03:59 Done still shows; at 04:00 a new session is built for 2026-11-11.
  await page.clock.setSystemTime(new Date('2026-11-11T02:59:00Z'));
  await page.reload();
  await expect(page.getByTestId('done')).toBeVisible({ timeout: 30_000 });
  expect(await store<Session>(page, 'getSession', '2026-11-11')).toBeNull();

  await page.clock.setSystemTime(new Date('2026-11-11T03:00:00Z'));
  await page.reload();
  await expect(page.getByTestId('card')).toBeVisible({ timeout: 30_000 });
  const morning = await store<Session>(page, 'getSession', '2026-11-11');
  expect(morning?.localDay).toBe('2026-11-11');
  expect(morning?.doneAt).toBeNull();
});
