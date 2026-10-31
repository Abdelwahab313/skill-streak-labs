// 014 FR-026, SC-005, US3 AS4: under prefers-reduced-motion every transform animation is gone and
// only fades of 120 ms or less remain: on every /kit component state at both widths, and on every
// catalogued screen state, across its scripted transitions and the exits Next, Close and Undo play.
import { expect, test, type Page } from '@playwright/test';

const LIMIT_MS = 120;
const READY_MS = 10_000;

test.use({ reducedMotion: 'reduce' });

/** Every running or finished animation with a transform, and every duration over the limit. */
function offenders(page: Page, where: string): Promise<string[]> {
  return page.evaluate(
    ([limit, where]) => {
      const ms = (v: string) =>
        v.split(',').map((d) => (d.trim().endsWith('ms') ? parseFloat(d) : parseFloat(d) * 1000));
      const name = (el: Element) => {
        const entry = el.closest('[data-kit-entry]')?.getAttribute('data-kit-entry');
        const state = el.closest('[data-kit-state]')?.getAttribute('data-kit-state');
        const frame = el.closest('[data-appearance]')?.getAttribute('data-appearance') ?? '?';
        const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
        return `${entry ? `${entry} / ${state}` : where} (${frame}): <${el.tagName.toLowerCase()}${cls}>`;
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
    },
    [LIMIT_MS, where] as const,
  );
}

for (const path of ['/kit', '/kit?w=360']) {
  test(`reduced motion on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('[data-kit-entry]').first()).toBeVisible();
    expect(await offenders(page, path)).toEqual([]);
  });
}

type Step = { click: string } | { fill: [string, string] } | { press: string } | { notice: true } | { wait: string };
interface Index {
  screens: { name: string; states: { label: string; path: string; transitions: { name: string; steps: Step[] }[] }[] }[];
}

async function ready(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() => /^(true|error)/.test(document.documentElement.dataset.kitReady ?? ''), null, { timeout: READY_MS });
  expect(await page.evaluate(() => document.documentElement.dataset.kitReady), path).toBe('true');
}

async function run(page: Page, step: Step) {
  if ('click' in step) await page.click(step.click);
  else if ('fill' in step) await page.fill(step.fill[0], step.fill[1]);
  else if ('press' in step) await page.keyboard.press(step.press);
  else if ('notice' in step) await page.evaluate(() => window.dispatchEvent(new Event('kit:notice')));
}

/** The exits a state can play from its own controls: the next card, a closing sheet, a step sent back. */
const EXITS = ['[data-testid="next"]', '[data-testid="sheet-close"]', '[data-testid="undo"]:not([disabled])'];

for (const width of [360, 1280]) {
  test(`reduced motion on every screen state at ${width}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/kit/screen/index.json');
    const index = JSON.parse(await page.locator('body').innerText()) as Index;
    const found: string[] = [];
    let checked = 0;

    for (const screen of index.screens) {
      for (const st of screen.states) {
        const where = `${screen.name} / ${st.label}`;
        await ready(page, st.path);
        found.push(...(await offenders(page, where)));
        checked++;

        for (const tr of st.transitions) {
          await ready(page, st.path);
          for (const step of tr.steps) await run(page, step);
          found.push(...(await offenders(page, `${where} → ${tr.name}`)));
          checked++;
        }

        for (const exit of EXITS) {
          await ready(page, st.path);
          // An open sheet covers the page: its Close is the only exit that state offers.
          if (exit !== EXITS[1] && (await page.locator('[role="dialog"]').count())) continue;
          const control = page.locator(exit);
          if (!(await control.count()) || !(await control.first().isVisible())) continue;
          await control.first().click({ timeout: 5_000 });
          found.push(...(await offenders(page, `${where} → ${exit}`)));
          checked++;
        }
      }
    }

    console.log(`reduced_motion_screens ${width}: ${checked} checks`);
    expect(found).toEqual([]);
  });
}
