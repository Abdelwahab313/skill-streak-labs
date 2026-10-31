// Shared steps: onboarding through the UI, reading the store through window.__ss_debug.
import { expect, type Page } from '@playwright/test';

type Debug = Record<string, (...args: unknown[]) => unknown>;

export async function store<T>(page: Page, fn: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(([f, a]) => ((window as unknown as { __ss_debug: Debug }).__ss_debug[f as string]!(...(a as unknown[])) as T), [fn, args] as const);
}

export async function onboard(page: Page, picks: Record<string, 'learn' | 'refresh' | 'polish'>): Promise<void> {
  await page.goto('/');
  await expect(page).toHaveURL(/\/onboarding$/);
  for (const t of Object.keys(picks)) await page.getByTestId(`track-${t}`).click();
  await page.getByTestId('continue').click();
  for (const [t, g] of Object.entries(picks)) await page.getByTestId(`goals-${t}`).getByTestId(`goal-${g}`).click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('card')).toBeVisible({ timeout: 30_000 });
}

/** Answers the card on screen by keys and checks it (no next). Returns false on a reveal card's grade path. */
export async function checkByKeys(page: Page): Promise<void> {
  if (await page.getByRole('radiogroup').count()) {
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
  } else if (await page.getByTestId('placed').count()) {
    const steps = await page.locator('[data-testid^="step-"]').count();
    for (let n = 1; n <= steps; n++) await page.keyboard.press(String(n));
    await page.keyboard.press('Enter');
  } else if (await page.getByTestId('typed').count()) {
    await page.getByTestId('typed').focus();
    await page.keyboard.type('x');
    await page.keyboard.press('Enter');
  } else {
    await page.keyboard.press('Enter');
    await page.getByTestId('pass').focus();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByTestId('verdict')).toBeVisible();
}

/** Selects without checking: an option or one placed step or typed text; a reveal card is revealed. */
export async function selectByKeys(page: Page): Promise<void> {
  if (await page.getByRole('radiogroup').count()) await page.keyboard.press('2');
  else if (await page.getByTestId('placed').count()) await page.keyboard.press('1');
  else if (await page.getByTestId('typed').count()) {
    await page.getByTestId('typed').focus();
    await page.keyboard.type('half');
  } else await page.keyboard.press('Enter');
}

/** The header's progress segments: 'done' for answered cards, 'current' for the one on screen. */
export async function dots(page: Page): Promise<(string | null)[]> {
  return page.getByTestId('progress').locator('.progress-segment').evaluateAll((s) => s.map((x) => x.getAttribute('data-state')));
}

export async function cardCount(page: Page): Promise<number> {
  return page.getByTestId('progress').locator('.progress-segment').count();
}

/** Signs in through the email-code screen (the e2e auth port accepts any code) and lands on `from`. */
export async function signInByEmail(page: Page, from = '/'): Promise<void> {
  await page.goto(`/sign-in?from=${encodeURIComponent(from)}`);
  await page.getByTestId('signin-email').fill('e2e@example.com');
  await page.getByTestId('signin-send').click();
  await page.getByTestId('signin-code').fill('123456');
  await page.getByTestId('signin-verify').click();
  await expect(page.getByTestId('screen-signin')).toHaveCount(0);
}

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
