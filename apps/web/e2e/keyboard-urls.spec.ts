import { expect, test } from '@playwright/test';
import { cardCount } from './helpers/app';
import { tabStops, tabTo } from './helpers/keys';

// SC-005, US4 AS2, FR-002: the whole loop by keyboard alone, with URLs that back and forward reverse.
test('keyboard only: onboarding, a full session, the profile walk, and back', async ({ page }) => {
  test.setTimeout(180_000);
  const urls: string[] = [];
  const path = () => new URL(page.url()).pathname + new URL(page.url()).search;
  const record = () => urls.push(path());

  await page.goto('/');
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByTestId('track-go')).toBeVisible();
  record();

  await tabTo(page, 'track-go');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('track-go')).toHaveAttribute('aria-checked', 'true');
  await tabTo(page, 'continue');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/step=goals/);
  await expect(page.getByTestId('goals-go')).toBeVisible();
  record();
  await tabTo(page, 'goal-refresh');
  await page.keyboard.press('Space');
  await tabTo(page, 'confirm');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('card')).toBeVisible({ timeout: 30_000 });
  record();

  // Every card by keys: digits and Enter; the typed field is reached by Tab; a reveal card's self-grade by Tab.
  const total = await cardCount(page);
  for (let i = 0; i < total; i++) {
    await expect(page.getByTestId('card')).toBeVisible();
    if (await page.getByRole('radiogroup').count()) {
      await page.keyboard.press('1');
      await page.keyboard.press('Enter');
    } else if (await page.getByTestId('placed').count()) {
      const steps = await page.locator('[data-testid^="step-"]').count();
      for (let n = 1; n <= steps; n++) await page.keyboard.press(String(n));
      await page.keyboard.press('Enter');
    } else if (await page.getByTestId('typed').count()) {
      await tabTo(page, 'typed');
      await page.keyboard.type('x');
      await page.keyboard.press('Enter');
    } else {
      await page.keyboard.press('Enter');
      await tabTo(page, 'pass');
      await page.keyboard.press('Enter');
    }
    await expect(page.getByTestId('verdict')).toBeVisible();
    await page.keyboard.press('Enter');
  }

  // Signed out: the once-a-day prompt replaces the finished session's entry.
  await expect(page).toHaveURL(/\/sign-in\?from=%2F$|\/sign-in\?from=\/$/);
  await expect(page.getByTestId('screen-signin')).toBeVisible();
  record();
  await tabTo(page, 'signin-not-now');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('done')).toBeVisible();
  record();

  await tabTo(page, 'avatar');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('screen-profile')).toBeVisible();
  record();
  await tabTo(page, 'profile-tracks');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('screen-tracks')).toBeVisible();
  record();
  await tabTo(page, 'tracks-back');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('screen-profile')).toBeVisible();
  record();
  await tabTo(page, 'profile-account');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('screen-signin')).toBeVisible();
  record();
  await tabTo(page, 'signin-not-now');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/profile$/);
  record();

  expect(urls).toEqual([
    '/onboarding',
    '/onboarding?step=goals',
    '/',
    '/sign-in?from=/',
    '/',
    '/profile',
    '/profile/tracks',
    '/profile',
    '/sign-in?from=/profile',
    '/profile',
  ]);

  // Back reverses the walk, one entry at a time.
  for (const expected of ['/sign-in?from=/profile', '/profile', '/profile/tracks', '/profile', '/']) {
    await page.goBack();
    await expect.poll(path).toBe(expected);
  }
  await page.goForward();
  await expect.poll(path).toBe('/profile');

  console.log('tab_stops', tabStops.count);
});

// 014 FR-036: the reader gives focus back; opened by mouse, it leaves Enter to the card.
test('closing the full-screen reader returns focus', async ({ page }) => {
  await page.goto('/kit/screen/Session/code%20%C2%B7%20wide');
  const open = page.getByTestId('open-wide-button');
  const reader = page.getByTestId('open-wide');
  await expect(page.getByTestId('card')).toBeVisible();
  // Focus lands on Close when the reader opens, so Enter presses it.
  for (const close of ['Escape', 'Enter']) {
    await open.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('open-wide-close')).toBeFocused();
    await page.keyboard.press(close);
    await expect(reader).toHaveCount(0);
    await expect(open, `closed with ${close}`).toBeFocused();
  }
  await open.blur();
  await open.click();
  await expect(reader).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(reader).toHaveCount(0);
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('verdict')).toBeVisible();
});

// A mouse press inside the reader moves the selection there; the answer field must still take keys after it closes.
test('typing goes on where it was after the reader is closed by mouse', async ({ page }) => {
  await page.goto('/kit/screen/Session/typed%20%C2%B7%20answering');
  const field = page.getByTestId('typed');
  const reader = page.getByTestId('open-wide');
  await expect(field).toHaveValue('sys');
  for (const close of ['Close', 'code, then Escape']) {
    await field.fill('ab');
    await field.press('ArrowLeft');
    await page.getByTestId('open-wide-button').click();
    await expect(reader).toBeVisible();
    if (close === 'Close') await page.getByTestId('open-wide-close').click();
    else {
      await reader.locator('code').click();
      await page.keyboard.press('Escape');
    }
    await expect(reader).toHaveCount(0);
    await expect(field).toBeFocused();
    await page.keyboard.type('c');
    await expect(field, `closed with ${close}`).toHaveValue('acb');
  }
});
