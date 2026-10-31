// Keyboard-only helpers (FR-003, FR-004): every Tab must land on the next control in reading order
// and show the focus ring (--color-focus).
import { expect, type Page } from '@playwright/test';

export const tabStops = { count: 0 };

async function focusState(page: Page) {
  return page.evaluate(() => {
    const sel = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
    // An inert subtree (an exit copy still playing out, FR-037) takes no focus.
    const all = [...document.querySelectorAll<HTMLElement>(sel)].filter((el) => !el.closest('[inert]') && (el.offsetParent !== null || el.getClientRects().length > 0));
    const active = document.activeElement as HTMLElement | null;
    const ring = getComputedStyle(document.documentElement).getPropertyValue('--color-focus').trim();
    const probe = document.createElement('i');
    probe.style.color = ring;
    document.body.append(probe);
    const ringRgb = getComputedStyle(probe).color;
    probe.remove();
    return {
      index: active ? all.indexOf(active) : -1,
      total: all.length,
      testid: active?.getAttribute('data-testid') ?? active?.tagName ?? null,
      outline: active ? getComputedStyle(active).outlineColor : null,
      outlineStyle: active ? getComputedStyle(active).outlineStyle : null,
      ringRgb,
    };
  });
}

/** One Tab: the focus moves to the next tabbable element and wears the focus ring. */
export async function tab(page: Page): Promise<string | null> {
  const before = await focusState(page);
  await page.keyboard.press('Tab');
  tabStops.count++;
  const after = await focusState(page);
  // From the page (nothing focused, e.g. after a screen change) the browser resumes where the removed
  // element was, so only "some control" is required; between controls the order is strict.
  if (before.index < 0) expect(after.index, `Tab from ${before.testid} went nowhere`).toBeGreaterThanOrEqual(0);
  // From the last control the browser moves focus out to its own UI (the page reports BODY).
  else expect(after.index, `Tab from ${before.testid} went to ${after.testid}`).toBe(before.index + 1 >= before.total ? -1 : before.index + 1);
  if (after.index < 0) return after.testid;
  expect(after.outlineStyle).not.toBe('none');
  expect(after.outline).toBe(after.ringRgb);
  return after.testid;
}

/** Tabs until the element with `testid` has focus (at most `max` stops). */
export async function tabTo(page: Page, testid: string, max = 60): Promise<void> {
  for (let i = 0; i < max; i++) if ((await tab(page)) === testid) return;
  throw new Error(`never reached ${testid} by Tab`);
}
