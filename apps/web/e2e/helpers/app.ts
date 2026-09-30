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
