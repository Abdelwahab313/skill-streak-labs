// 016 plan "Scroll": the track catalogue and the track page open at their top, however they are
// reached; and the minimum mark of a level's progress, which jsdom cannot measure.
import { expect, test, type Page } from '@playwright/test';
import { checkByKeys, onboard } from './helpers/app';
import { manifest } from './helpers/api';

// Tracing slows the page enough to hide the browser's own scroll restore.
test.use({ viewport: { width: 360, height: 640 }, trace: 'off' });

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

async function scrollToEnd(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await scrollY(page)).toBeGreaterThan(0);
}

/** Clicks where the page is: Playwright's own click would first scroll the control into view. */
const clickInPlace = (page: Page, testid: string) => page.getByTestId(testid).evaluate((el: HTMLElement) => el.click());

/** The screen is up and at its top, and still is after the frames in which a browser restores scroll. */
async function expectAtTop(page: Page, testid: string): Promise<void> {
  await expect(page.getByTestId(testid)).toBeVisible();
  await page.waitForTimeout(300);
  expect(await scrollY(page)).toBe(0);
}

test('the track catalogue and the track page open at their top', async ({ page }) => {
  const last = (await manifest()).tracks.at(-1)!.slug;
  await onboard(page, { go: 'learn' });
  await page.goto('/profile');
  await expect(page.getByTestId('profile-all-tracks')).toBeVisible();

  await scrollToEnd(page);
  await clickInPlace(page, 'profile-all-tracks');
  await expectAtTop(page, 'screen-track-catalogue');

  // The browser restores scroll in a race with the render, so its Back is repeated.
  for (const [i, back] of (['page', 'browser', 'browser', 'browser', 'browser', 'browser'] as const).entries()) {
    await test.step(`${i}: the last track, then the ${back}'s Back`, async () => {
      await scrollToEnd(page);
      await clickInPlace(page, `catalogue-${last}`);
      await expectAtTop(page, 'screen-track-map');

      await expect(page.locator('[data-testid^="level-"]').first()).toBeVisible();
      await scrollToEnd(page);
      if (back === 'page') await clickInPlace(page, 'map-back');
      else await page.goBack();
      await expectAtTop(page, 'screen-track-catalogue');
    });
  }
});

test("Profile keeps its own scroll after the catalogue's Back, Forward and Back", async ({ page }) => {
  await onboard(page, { go: 'learn' });
  await page.goto('/profile');
  const profile = page.getByTestId('screen-profile');
  const catalogue = page.getByTestId('screen-track-catalogue');
  await expect(profile).toBeVisible();

  await clickInPlace(page, 'profile-all-tracks');
  await expect(catalogue).toBeVisible();
  await page.goBack();
  await expect(profile).toBeVisible();
  await page.goForward();
  await expect(catalogue).toBeVisible();
  await page.goBack();
  await expect(profile).toBeVisible();
  expect.soft(await page.evaluate(() => history.scrollRestoration)).toBe('auto');

  await scrollToEnd(page);
  const left = await scrollY(page);
  await clickInPlace(page, 'profile-tracks');
  await expect(page.getByTestId('tracks-back')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.goBack();
  await expect(profile).toBeVisible();
  await expect.poll(() => scrollY(page)).toBe(left);
});

test('one answered card fills 8 px of its level', async ({ page }) => {
  await onboard(page, { go: 'learn' });
  await checkByKeys(page);
  const ids = await page.evaluate(() => [...(window as unknown as { __ss_debug: { getCardStates(): Map<string, unknown> } }).__ss_debug.getCardStates().keys()]);
  expect(ids).toHaveLength(1);
  const level = /^go-(L\d|BR)-/.exec(ids[0]!)![1];

  await page.goto('/tracks/go');
  const fill = page.locator('.level .progress-line-fill');
  await expect(fill).toHaveCount(1);
  expect((await page.getByTestId(`level-${level}`).locator('.progress-line-fill').boundingBox())!.width).toBe(8);
});
