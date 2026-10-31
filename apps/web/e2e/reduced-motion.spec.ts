// 014 FR-026, SC-005: under prefers-reduced-motion every transform animation is gone and only
// fades of 120 ms or less remain, on every /kit component state at both widths.
import { expect, test } from '@playwright/test';

const LIMIT_MS = 120;

test.use({ reducedMotion: 'reduce' });

for (const path of ['/kit', '/kit?w=360']) {
  test(`reduced motion on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('[data-kit-entry]').first()).toBeVisible();

    const offenders = await page.evaluate((limit) => {
      const ms = (v: string) =>
        v.split(',').map((d) => (d.trim().endsWith('ms') ? parseFloat(d) : parseFloat(d) * 1000));
      const name = (el: Element) => {
        const entry = el.closest('[data-kit-entry]')?.getAttribute('data-kit-entry') ?? '?';
        const state = el.closest('[data-kit-state]')?.getAttribute('data-kit-state') ?? '?';
        const frame = el.closest('[data-appearance]')?.getAttribute('data-appearance') ?? '?';
        const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
        return `${entry} / ${state} (${frame}): <${el.tagName.toLowerCase()}${cls}>`;
      };
      const out: string[] = [];

      for (const a of document.getAnimations()) {
        // A filled animation that already finished still ran: counting it keeps the check independent of timing.
        if (a.playState === 'idle') continue;
        const effect = a.effect as KeyframeEffect | null;
        const frames = effect?.getKeyframes() ?? [];
        const target = effect?.target;
        if (target && frames.some((f) => 'transform' in f || 'translate' in f || 'scale' in f || 'rotate' in f)) {
          out.push(`${name(target)} runs a transform animation`);
        }
      }

      for (const el of document.querySelectorAll('*')) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== 'none') {
          const worst = Math.max(...ms(cs.animationDuration));
          if (worst > limit) out.push(`${name(el)} animation-duration ${worst} ms (${cs.animationName})`);
        }
        if (cs.transitionProperty !== 'none') {
          const worst = Math.max(...ms(cs.transitionDuration));
          if (worst > limit) out.push(`${name(el)} transition-duration ${worst} ms (${cs.transitionProperty})`);
        }
      }
      return out;
    }, LIMIT_MS);

    expect(offenders).toEqual([]);
  });
}
