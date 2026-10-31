import { expect, test, type Page } from '@playwright/test';
import tokens from '../../../docs/design/tokens.json' with { type: 'json' };
import { onboard, store } from './helpers/app';

// 014 FR-004, FR-005, SC-008: System follows the OS while the tab is open; a Profile choice overrides
// it, survives a reload from the first paint, and kv wins over a stale localStorage mirror.
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
const CANVAS = { dark: rgb(tokens.color.dark.canvas), light: rgb(tokens.color.light.canvas) };

const canvas = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
const html = (page: Page) => page.locator('html');

test('System follows the OS live, Profile overrides it, and the choice survives a reload with kv over localStorage', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  // The attribute appearance.js set, read when parsing ends and before the app's module runs.
  await context.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive') (window as unknown as { __first: string }).__first = document.documentElement.dataset.appearance ?? '';
    });
  });
  const page = await context.newPage();
  const first = () => page.evaluate(() => (window as unknown as { __first: string }).__first);

  await onboard(page, { go: 'refresh' });
  await page.goto('/profile');
  await expect(page.getByTestId('appearance-system')).toHaveAttribute('aria-checked', 'true');
  await expect(html(page)).toHaveAttribute('data-appearance', 'system');
  expect(await canvas(page)).toBe(CANVAS.dark);

  // The OS switches with the tab open: no reload, the canvas follows.
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => canvas(page)).toBe(CANVAS.light);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => canvas(page)).toBe(CANVAS.dark);

  // Profile override: Light against a dark OS, kept in kv and mirrored in localStorage.
  await page.getByTestId('appearance-light').click();
  await expect(html(page)).toHaveAttribute('data-appearance', 'light');
  expect(await canvas(page)).toBe(CANVAS.light);
  expect(await store(page, 'getKv', 'appearance')).toBe('light');
  expect(await page.evaluate(() => localStorage.getItem('ss.appearance'))).toBe('light');

  // Reload: light from the first paint, and the control still on Light.
  await page.reload();
  expect(await first()).toBe('light');
  await expect(page.getByTestId('appearance-light')).toHaveAttribute('aria-checked', 'true');
  expect(await canvas(page)).toBe(CANVAS.light);

  // A stale mirror paints first, then kv wins and rewrites it.
  await page.evaluate(() => localStorage.setItem('ss.appearance', 'dark'));
  await page.reload();
  expect(await first()).toBe('dark');
  await expect(html(page)).toHaveAttribute('data-appearance', 'light');
  await expect.poll(() => canvas(page)).toBe(CANVAS.light);
  expect(await page.evaluate(() => localStorage.getItem('ss.appearance'))).toBe('light');
  await context.close();
});
