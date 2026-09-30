// The learner's day, moved with Playwright's clock (the app reads Date through the clock port).
import type { Page } from '@playwright/test';

export async function at(page: Page, iso: string): Promise<void> {
  await page.clock.install({ time: new Date(iso) });
}
