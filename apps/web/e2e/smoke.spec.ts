import { expect, test } from '@playwright/test';
import { onboard, store } from './helpers/app';

test('boots isolated, onboards and shows the first card', async ({ page }) => {
  await onboard(page, { go: 'refresh' });
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  expect(await store<{ track: string }[]>(page, 'getActiveTracks')).toEqual([{ track: 'go', goal: 'refresh', position: 0 }]);
});
