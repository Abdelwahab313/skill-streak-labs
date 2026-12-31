// The reviewer session (014 FR-027, FR-028; SC-006, SC-007, SC-008; plan.md "Reviewer session").
// Drives the shared Chromium over CDP through /kit and every catalogued screen state at 360 and
// 1280 wide in Dark and Light, and writes <out>/report.md plus <out>/shots/. Exits 1 on any failure.
//
//   pnpm --filter web review [--base http://localhost:5173] [--out <dir>]
//
// Needs a server built or run with VITE_KIT=1 at --base, and $AGENT_BROWSER_CDP.
/* global window, document, Event, localStorage, getComputedStyle, requestAnimationFrame, PerformanceObserver, Element, scrollX, scrollY -- in page.evaluate callbacks */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const ROOT = resolve(import.meta.dirname, '../../..');
const today = new Date().toISOString().slice(0, 10);
const { values: args } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:5173' },
    out: { type: 'string', default: join(ROOT, 'specs/1-mvp/014-redesign/review', today) },
  },
});
const BASE = args.base.replace(/\/$/, '');
const OUT = resolve(args.out);
const SHOTS = join(OUT, 'shots');

const CLS_MAX = 0.01;
const MOVE_MAX = 1;
const SIBLING_MAX = 1;
const SETTLE_MS = 1000;
const READY_MS = 15_000;
const FIRST_PAINT_RELOADS = 20;
const WIDTHS = [360, 1280];
const APPEARANCES = ['dark', 'light'];
const HEIGHT = 800;

const tokens = JSON.parse(readFileSync(join(ROOT, 'docs/design/tokens.json'), 'utf8'));

// Step 2: the layout-shift sum, without entries that follow input (FR-027).
// Each counted entry keeps its time and the nodes that moved, for the report's sources list.
const CLS_INIT = () => {
  window.__cls = 0;
  window.__shifts = [];
  const name = (n) => {
    if (!(n instanceof Element)) return n?.nodeName ?? '?';
    const id = n.getAttribute('data-testid') ?? n.getAttribute('data-anchor');
    return `${n.tagName.toLowerCase()}${id ? `[${id}]` : ''}${n.classList.length ? `.${[...n.classList].join('.')}` : ''}`;
  };
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      window.__cls += e.value;
      window.__shifts.push({ value: e.value, at: Math.round(e.startTime), nodes: e.sources.map((s) => name(s.node)) });
    }
  }).observe({ type: 'layout-shift', buffered: true });
};

/**
 * Every non-empty `[data-anchor]`: page coordinates, or viewport ones for a fixed element (which
 * scrolling does not move). An empty action slot is not an anchor yet: a button appearing in it moves nothing.
 */
const ANCHORS = () =>
  Object.fromEntries(
    [...document.querySelectorAll('[data-anchor]')].filter((el) => el.childElementCount > 0).map((el) => {
      const r = el.getBoundingClientRect();
      let fixed = false;
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') fixed = true;
      return [el.dataset.anchor, { top: r.top + (fixed ? 0 : scrollY), left: r.left + (fixed ? 0 : scrollX) }];
    }),
  );

/** Step 5: header height, the content column's inner left edge and width, and the gutter. */
const SIBLINGS = () => {
  const header = document.querySelector('[data-anchor="header"]');
  const column = document.querySelector('[data-layout="column"]');
  if (!header || !column) return null;
  const c = column.getBoundingClientRect();
  const s = getComputedStyle(column);
  const pl = parseFloat(s.paddingLeft);
  const pr = parseFloat(s.paddingRight);
  return { header: header.getBoundingClientRect().height, left: c.left + pl, width: c.width - pl - pr, gutter: pl };
};

const slug = (s) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
const px = (n) => (Number.isFinite(n) ? n.toFixed(1) : '—');
const cls = (n) => (n === undefined ? '—' : n.toFixed(4));
const mark = (ok) => (ok ? 'pass' : '**fail**');

async function settle(page) {
  await page.waitForFunction(() => /^(true|error)/.test(document.documentElement.dataset.kitReady ?? ''), null, { timeout: READY_MS });
  const ready = await page.evaluate(() => document.documentElement.dataset.kitReady);
  if (ready !== 'true') throw new Error(`state not reached: ${ready}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(SETTLE_MS);
}

async function runStep(page, step) {
  if (step.click) await page.click(step.click);
  else if (step.fill) await page.fill(step.fill[0], step.fill[1]);
  else if (step.press) await page.keyboard.press(step.press);
  else if (step.notice) await page.evaluate(() => window.dispatchEvent(new Event('kit:notice')));
}

/** One width × appearance: /kit, every state, every transition (steps 3 and 4). */
async function review(browser, index, width, appearance) {
  const context = await browser.newContext({ viewport: { width, height: HEIGHT }, colorScheme: appearance, reducedMotion: 'no-preference' });
  await context.addInitScript(CLS_INIT);
  const page = await context.newPage();
  const dir = join(SHOTS, `${width}-${appearance}`);
  mkdirSync(dir, { recursive: true });
  const states = [];
  const transitions = [];
  const url = (path) => `${BASE}${path}?appearance=${appearance}`;
  try {
    await page.goto(`${BASE}/kit${width === 360 ? '?w=360' : ''}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(SETTLE_MS);
    states.push({ screen: '/kit', label: 'components', cls: await page.evaluate(() => window.__cls) });
    await page.screenshot({ path: join(dir, 'kit.png'), fullPage: true });

    for (const screen of index.screens) {
      for (const st of screen.states) {
        const row = { screen: screen.name, group: screen.group, label: st.label };
        try {
          await page.goto(url(st.path));
          await settle(page);
          row.cls = await page.evaluate(() => window.__cls);
          row.shifts = await page.evaluate(() => window.__shifts);
          row.siblings = await page.evaluate(SIBLINGS);
          await page.screenshot({ path: join(dir, `${slug(screen.name)}--${slug(st.label)}.png`) });
        } catch (e) {
          row.error = String(e.message ?? e).split('\n')[0];
        }
        states.push(row);

        for (const tr of st.transitions) {
          const t = { screen: screen.name, label: st.label, name: tr.name };
          try {
            await page.goto(url(st.path));
            await settle(page);
            const before = await page.evaluate(ANCHORS);
            const cls0 = await page.evaluate(() => window.__cls);
            const shifts0 = await page.evaluate(() => window.__shifts.length);
            for (const step of tr.steps) await runStep(page, step);
            await page.waitForTimeout(SETTLE_MS);
            const after = await page.evaluate(ANCHORS);
            t.cls = (await page.evaluate(() => window.__cls)) - cls0;
            t.shifts = (await page.evaluate(() => window.__shifts)).slice(shifts0);
            t.moves = Object.fromEntries(
              Object.keys(before)
                .filter((a) => after[a])
                .map((a) => [a, Math.max(Math.abs(after[a].top - before[a].top), Math.abs(after[a].left - before[a].left))]),
            );
            await page.screenshot({ path: join(dir, `${slug(screen.name)}--${slug(st.label)}--${slug(tr.name)}.png`) });
          } catch (e) {
            t.error = String(e.message ?? e).split('\n')[0];
          }
          transitions.push(t);
        }
      }
    }
  } finally {
    await context.close();
  }
  return { width, appearance, states, transitions };
}

/** Step 6 (SC-008): the stored appearance paints first, with the OS set to the other one. */
async function firstPaint(browser, appearance) {
  const other = appearance === 'dark' ? 'light' : 'dark';
  const context = await browser.newContext({ viewport: { width: 1280, height: HEIGHT }, colorScheme: other });
  // The app's store is empty here, so its boot would reset the page to System, sometimes before the first
  // frame. What paints first is index.html, appearance.js and the CSS alone.
  await context.route('**/assets/*.js', (route) => route.abort());
  await context.addInitScript((stored) => {
    localStorage.setItem('ss.appearance', stored);
    requestAnimationFrame(() => {
      window.__firstBg = getComputedStyle(document.documentElement).backgroundColor;
    });
  }, appearance);
  const page = await context.newPage();
  const seen = [];
  try {
    await page.goto(`${BASE}/`);
    // The dev server injects styles from script after the first frame; only a build can be measured.
    if (await page.evaluate(() => document.querySelector('script[src="/@vite/client"]') !== null)) return { appearance, os: other, skipped: true };
    for (let i = 0; i < FIRST_PAINT_RELOADS; i++) {
      if (i > 0) await page.reload();
      await page.waitForFunction(() => window.__firstBg !== undefined);
      seen.push(await page.evaluate(() => window.__firstBg));
    }
  } finally {
    await context.close();
  }
  const want = hexToRgb(tokens.color[appearance].canvas);
  return { appearance, os: other, want, matches: seen.filter((c) => c === want).length, seen: [...new Set(seen)] };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

function spread(values) {
  const v = values.filter(Number.isFinite);
  return v.length ? Math.max(...v) - Math.min(...v) : 0;
}

function report({ runs, paints, browserVersion, commit, server }) {
  const lines = [];
  const failures = [];
  const push = (...l) => lines.push(...l);
  const contexts = runs.map((r) => `${r.width} ${r.appearance}`);

  push(`# Reviewer session ${today}`, '');
  push(`- Base: ${BASE} (${server})`, `- Browser: ${browserVersion}`, `- Date: ${new Date().toISOString()}`, `- Commit: ${commit}`, `- Viewports: ${WIDTHS.join(' and ')} × ${HEIGHT}, ${APPEARANCES.join(' and ')}`, '');

  // SC-006 at load.
  const keys = runs[0].states.map((s) => `${s.screen}\u0000${s.label}`);
  let worst = { cls: -1 };
  push('## Layout shift at load (SC-006)', '', `CLS from navigation to ${SETTLE_MS} ms after the state is reached, input-driven entries excluded; limit ${CLS_MAX}. Each context opens /kit first, so the screen states load with the fonts cached.`, '');
  push(`| Screen | State | ${contexts.join(' | ')} | Result |`, `| --- | --- | ${contexts.map(() => '---:').join(' | ')} | --- |`);
  for (const key of keys) {
    const cells = runs.map((r) => r.states.find((s) => `${s.screen}\u0000${s.label}` === key));
    const ok = cells.every((c) => !c.error && c.cls <= CLS_MAX);
    for (const [i, c] of cells.entries()) if (!c.error && c.cls > worst.cls) worst = { ...c, context: contexts[i] };
    const [screen, label] = key.split('\u0000');
    if (!ok) failures.push(`CLS ${screen} / ${label}`);
    push(`| ${screen} | ${label} | ${cells.map((c) => (c.error ? `error: ${c.error}` : cls(c.cls))).join(' | ')} | ${mark(ok)} |`);
  }
  push('', `Worst: ${cls(worst.cls)} (${worst.screen} / ${worst.label}, ${worst.context}).`, '');

  // SC-006 across state changes: anchors.
  push('## Anchors across state changes (SC-006, FR-027)', '');
  push(`No \`[data-anchor]\` moves more than ${MOVE_MAX} px across a change (page coordinates; viewport ones for the fixed action bar), and CLS across it stays within ${CLS_MAX}.`, '');
  push('| Screen | State | Change | Context | header | prompt | primary-action | CLS | Result |', '| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |');
  for (const r of runs) {
    for (const t of r.transitions) {
      const moves = t.moves ?? {};
      const ok = !t.error && Object.values(moves).every((m) => m <= MOVE_MAX) && t.cls <= CLS_MAX;
      if (!ok) failures.push(`anchors ${t.screen} / ${t.label} → ${t.name} (${r.width} ${r.appearance})`);
      const m = (a) => (a in moves ? px(moves[a]) : '—');
      push(`| ${t.screen} | ${t.label} | ${t.name} | ${r.width} ${r.appearance} | ${t.error ? `error: ${t.error}` : `${m('header')} | ${m('prompt')} | ${m('primary-action')} | ${cls(t.cls)}`} | ${mark(ok)} |`);
    }
  }
  push('');

  // SC-007.
  push('## Sibling layout (SC-007, FR-028)', '', `Per width, equal within ${SIBLING_MAX} px: the header across every screen; column left edge, width and gutter within each group.`, '');
  push('| Width | Group | Check | Min | Max | Spread | Result |', '| ---: | --- | --- | ---: | ---: | ---: | --- |');
  for (const width of WIDTHS) {
    const rows = runs.filter((r) => r.width === width).flatMap((r) => r.states.filter((s) => s.siblings));
    const check = (group, name, values) => {
      const ok = spread(values) <= SIBLING_MAX;
      if (!ok) failures.push(`siblings ${width} ${group} ${name}`);
      push(`| ${width} | ${group} | ${name} | ${px(Math.min(...values))} | ${px(Math.max(...values))} | ${px(spread(values))} | ${mark(ok)} |`);
    };
    check('all', 'header height', rows.map((s) => s.siblings.header));
    for (const group of [...new Set(rows.map((s) => s.group).filter(Boolean))]) {
      const g = rows.filter((s) => s.group === group);
      const members = [...new Set(g.map((s) => s.screen))].join(', ');
      check(`${group} (${members})`, 'column left', g.map((s) => s.siblings.left));
      check(`${group} (${members})`, 'column width', g.map((s) => s.siblings.width));
      check(`${group} (${members})`, 'gutter', g.map((s) => s.siblings.gutter));
    }
  }
  push('');

  // SC-008.
  push('## First paint (SC-008)', '', `${FIRST_PAINT_RELOADS} reloads of \`/\` per appearance, \`ss.appearance\` stored, the OS set to the other one, with the app's scripts blocked; the background in the first animation frame.`, '');
  push('| Stored | OS | Expected | Seen | Matches | Result |', '| --- | --- | --- | --- | ---: | --- |');
  for (const p of paints) {
    if (p.skipped) {
      push(`| ${p.appearance} | ${p.os} | — | — | — | not measured: the base is the Vite dev server, whose styles arrive by script after the first frame; run against a build (\`vite preview\` of \`build:preview\`, or the Preview) |`);
      continue;
    }
    const ok = p.matches === FIRST_PAINT_RELOADS;
    if (!ok) failures.push(`first paint ${p.appearance}`);
    push(`| ${p.appearance} | ${p.os} | ${p.want} | ${p.seen.join(', ')} | ${p.matches}/${FIRST_PAINT_RELOADS} | ${mark(ok)} |`);
  }
  push('');

  // Where the shifts came from, for every failed load or change.
  const sources = [];
  for (const r of runs) {
    for (const x of [...r.states, ...r.transitions]) {
      if (!(x.cls > CLS_MAX) || !x.shifts?.length) continue;
      const what = `${x.screen} / ${x.label}${x.name ? ` → ${x.name}` : ''} (${r.width} ${r.appearance})`;
      sources.push(`- ${what}: ${x.shifts.map((s) => `${s.value.toFixed(4)} at ${s.at} ms [${s.nodes.join(', ')}]`).join('; ')}`);
    }
  }
  if (sources.length) push('## Shift sources', '', ...sources, '');

  push('## Result', '', failures.length ? `${failures.length} failed:` : 'Every check passed.', '');
  for (const f of failures) push(`- ${f}`);
  if (failures.length) push('');
  push(`Screenshots: \`${relative(ROOT, SHOTS)}/\` (git-ignored).`, '', 'owner sign-off: pending', '');
  return { text: lines.join('\n'), failures, worst };
}

const browser = await chromium.connectOverCDP(process.env.AGENT_BROWSER_CDP);
try {
  const probe = await browser.newContext();
  const page = await probe.newPage();
  await page.goto(`${BASE}/kit/screen/index.json`);
  const index = JSON.parse(await page.textContent('[data-kit-index]'));
  const server = (await page.evaluate(() => document.querySelector('script[src="/@vite/client"]') !== null)) ? 'Vite dev server' : 'built bundle';
  await probe.close();

  const runs = await Promise.all(WIDTHS.flatMap((w) => APPEARANCES.map((a) => review(browser, index, w, a))));
  const paints = [];
  for (const a of APPEARANCES) paints.push(await firstPaint(browser, a));
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).trim();
  const commit = `${git('rev-parse', '--short', 'HEAD')}${git('status', '--porcelain', '--untracked-files=no') ? ' with uncommitted changes' : ''}`;
  const { text, failures, worst } = report({ runs, paints, browserVersion: browser.version(), commit, server });
  writeFileSync(join(SHOTS, 'raw.json'), JSON.stringify({ runs, paints }, null, 1));
  mkdirSync(dirname(join(OUT, 'report.md')), { recursive: true });
  writeFileSync(join(OUT, 'report.md'), text);
  console.log(`${relative(ROOT, join(OUT, 'report.md'))}: ${failures.length} failed; worst CLS ${cls(worst.cls)} (${worst.screen} / ${worst.label}, ${worst.context})`);
  for (const f of failures) console.log(`  fail: ${f}`);
  process.exitCode = failures.length ? 1 : 0;
} finally {
  await browser.close();
}
