# Implementation Plan: Redesign ("Marked by hand") on the web

**Branch**: `main` (no feature branches) | **Date**: 2026-10-29 | **Spec**: [spec.md](./spec.md)

**Status**: Approved under the blanket approval recorded in spec.md
(owner, 2026-10-29: spec approved; plan.md, tasks.md and code follow
without per-file approval).

**Input**: `specs/1-mvp/014-redesign/spec.md`; the delivery in
`mockups/redesign-2026-10/`; the report endpoint in
[contracts/problem-api.md](./contracts/problem-api.md); the bundle shapes in
[001 contracts/content-bundle.md](../001-daily-loop/contracts/content-bundle.md);
the web client as built by 012 (`specs/1-mvp/012-web-client/plan.md`).

## Summary

The new tokens replace `docs/design/tokens.json`. The old tokens and both old
copy maps move to `docs/design/legacy/`, and mobile reads them from there
with no behaviour change. The generator writes one stylesheet with
`[data-appearance]` blocks, a `system` block driven by
`prefers-color-scheme`, a reduced-motion block and a web type step at the
900 px breakpoint. A small external script sets `data-appearance` before
first paint. The web reads one copy map, `docs/design/copy/en.json`, through
its own `t()`. The component library in `apps/web/src/components/` is
rebuilt on the tokens. A `/kit` route, compiled only with `VITE_KIT=1`,
shows every component state and every screen state from fake ports. Three
gates keep it consistent: a raw-value check inside `pnpm --filter web lint`,
a copy check, and a contrast test. A reviewer script drives the shared
Chromium over CDP through `/kit` and every screen state, and writes a dated
report of layout-shift, anchor stability and sibling layout numbers.

Outside the web: the learner day turns at 04:00 in `core` and in a new Go
package `api/internal/day`, both tested on one fixture written by a core
script. Typed grading strips one pair of outer quotes or backticks. The API
gains `POST /v1/report` (migration `00007`, a stdlib SMTP sender behind an
interface) and `summary.last_day` on `PUT /v1/me` for Keep which. The 006
work-email step moves to the first Done after sign-in.

No new ADR is needed (see the end of the file). The constitution needs a
PATCH-level amendment for the report endpoint ("Conflicts found", item 1).

## Technical Context

**Web** (`apps/web`): as 012 (Vite 8.3.1, React 19.2.3, React Router 7.18.4,
TypeScript ~6.0.3, Vitest 5.0.2, Playwright 1.63.0). Font packages change:
`@fontsource/schibsted-grotesk` 5.3.0 and `@fontsource/ibm-plex-mono` 5.3.0
replace `@fontsource/inter` and `@fontsource/jetbrains-mono` (Claims). No
other new runtime dependency. The reviewer script imports `chromium` from
`@playwright/test`, which is already a dev dependency, and connects with
`connectOverCDP(process.env.AGENT_BROWSER_CDP)`.

**Core** (`packages/core`): `day.ts` rewritten, `grade.ts` changed, one new
script, one new fixture.

**App and store** (`packages/app`, `packages/store`): import paths to legacy
design files; day-function renames at call sites; `localSummary` and
`Side` gain `lastDay`.

**API**: Go 1.27, as 013's layout (`api/cmd`, `api/internal/*`). One
migration `00007_problem_report.sql`, one query file `problem.sql`, one
handler file, one new package `internal/mail` (stdlib `net/smtp`), one new
package `internal/day`, config fields, `putMe` summary field.

**Testing**: Vitest (web units, styles, copy, contrast), Go tests (API, day
fixture), core/app/store/mobile suites (day change), Playwright e2e in the
existing config (goals, learner day, appearance, reduced motion), and the
reviewer script over the shared Chromium.

**Scale/Scope**: about 25 web components rebuilt, 13 screens restyled, one
kit route with about 30 component entries and about 70 screen-state
fixtures, 4 generated-CSS concerns, 3 gate checks, 1 reviewer script, 5 new
e2e specs, 2 Go packages, 1 migration, 1 route.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. The day turn changes when sessions are built, not how FSRS schedules. Go only mirrors the day boundary for the streak and the 005 metrics, as it already mirrors midnight. |
| II. Thin Go API | **Amendment needed.** `POST /v1/report` stores a row and sends one email. It is not in the principle's list (auth, sync, streak, push, payer signals). The owner decided it on 2026-10-29 (spec decision 8). Task T040 adds "problem reports" to the list as a PATCH amendment with the owner's decision as the approval. |
| III. Content is versioned data | Pass. The report reads `content.question` and never writes content. Copy is data in `en.json`. |
| IV. Minimal diffs | Pass with notes. No CSS framework, no Storybook, no new runtime library. `/kit` is one route plus registry files compiled out of production. The SMTP sender uses the standard library, so the provider choice stays the owner's. The one new Go package for the day boundary exists because two callers in different packages need it. |
| V. Verified or assumed | Pass. Claims table below; every task in tasks.md names its Verify step. |

## Design

### Design files (spec FR-001, FR-002, FR-006, FR-010, FR-056)

```text
docs/design/
├── tokens.json            NEW shape (below); the web's only design source
├── tokens.schema.json     NEW; describes tokens.json
├── copy/en.json           NEW; mockups copy.json + FR-012 edits + report.* keys
├── README.md, states.md, motion.md, contrast.md, no-ai-look.md   rewritten for the new design (FR-056)
└── legacy/                mobile's frozen design (author decision 1)
    ├── tokens.json, tokens.schema.json        moved unchanged
    ├── copy/terminal.json, copy/plain.json    moved unchanged
    └── README.md, states.md, motion.md, contrast.md   moved unchanged
```

Readers repointed to `legacy/`: `packages/app/src/tokens.ts:2`,
`packages/app/src/copy/index.ts:5-6`, `packages/app/test/tokens.test.ts:28`,
`apps/mobile/test/widget-native.test.ts:9-10`, and the comments in
`apps/mobile/src/theme.ts:1`, `apps/mobile/test/theme.test.ts:1` and
`apps/mobile/modules/skillstreak-widget/.../Colors.kt:3`.
`packages/app/tsconfig*.json` already include `docs/design/**/*.json`.

**`tokens.json` shape.** It keeps the delivery's values and reshapes them into
one checkable schema:

```jsonc
{
  "version": 2,
  "color": { "dark": { "canvas": "#111213", … }, "light": { "canvas": "#E4E4DF", … } },
  "font": { "sans": { "family": "Schibsted Grotesk", "fallback": "…", "weights": [400,500,600,700,800] },
            "mono": { "family": "IBM Plex Mono", "fallback": "…", "weights": [400,500,600] } },
  "type": { "<role>": { "font": "sans", "size": 16, "line": 1.5, "weight": 400, "tracking": 0, "case": "upper"?, "web": { "size": 24, "line": 1.32 }? } },
  "space": { "1": 4, …, "10": 72 },
  "layout": { "gutter-phone": 20, "column-card": 680, "column-checked": [620, 460], "column-form": 560, "breakpoint": 900 },
  "size": { "touch-min": 44, "button": 52, "option-min": 56, "input": 54, "week-cell": 40 },
  "radius": { "mark": 4, "badge": 7, "cell": 10, "option": 12, "button": 14, "card": 16, "panel": 18, "sheet": 22, "pill": 999, "highlighter-mark": "4px 9px 5px 8px" },
  "motion": { "easing": { "out": "cubic-bezier(…)", … },
              "duration": { "<name>": { "ms": 220, "delay": 0, "easing": "out", "reduced": { "ms": 120 } | null, "use": "…" } },
              "rules": ["…"] }
}
```

The differences from the delivery, each from spec.md:

- `color.light.on-disabled` is `#55575C` (author decision 4).
- `color.*.focus` is added, equal to `highlighter-edge` (Boards versus
  tokens, item 7).
- `size.edge-strong` (2) is added: the focus ring, the selected option's
  edge and the spinner's stroke. Every other edge is 1px.
- `layout` takes the delivery's `space.gutter-phone`, `column-*` and
  `size.breakpoint-web` so `space` is only the 4 px scale.
- `motion.duration.*.reduced` becomes data: `{ "ms": n }` (a fade of at most
  120 ms, transform removed) or `null` (nothing animates). The delivery's
  prose moves to `use`. Mapping: press, select, mark, squiggle, expand,
  place, unplace, seal, tick, refuse → `null`; verdict, advance-out,
  advance-in, sheet-in, sheet-out, refuse-msg → `{ "ms": 120 }`; spinner →
  `null` (static ring plus the busy label).
- `type` roles for the off-scale sizes (Boards versus tokens, item 3). Each
  board size maps to an existing role, except four that are added:

  | Board size | Role |
  | --- | --- |
  | 10.5, 11 | `label` (11.5) |
  | 13, 14 | `caption` (13.5) |
  | 14.5, 15 | `option` (15.5) |
  | 17 | **`row-title`** 17 / 1.3 / 600 (track names, door titles, Keep which sides) |
  | 18 | **`brand`** 18 / 1.0 / 800, tracking −0.02em (wordmark) |
  | 22 | **`summary`** 22 / 1.2 / 700 (Today's count line, Profile's streak line) |
  | 16 (button labels) | **`button`** 16 / 1.25 / 600 (every Button and the selected segment) |

  Code blanks use `code` and inherit the well's size. The delivery's
  `code.wide` (11.5, the Open wide reader) becomes the role `code-wide`, and
  `explain.measure` (64ch) stays on its role as `measure`.

`tokens.schema.json` rejects unknown keys at every level
(`additionalProperties: false`), requires `color.dark` and `color.light` to
have identical key sets (the generator enforces it; JSON Schema cannot),
checks every `type.*.weight` against `font.<font>.weights`, and allows
unitless line heights below 1 (`display` 0.85).

### Generated CSS (spec FR-003)

`scripts/design-tokens-to-css.mjs` is rewritten for the new shape. It keeps
the zero-dependency rule, the `--print [source]` interface and the
first-failing-path error, so `apps/web/test/styles/tokens.test.ts` keeps its
three cases with new expectations. Output order:

1. `:root` — shared values: `--font-sans`, `--font-mono`;
   `--type-<role>-{size,line,weight,tracking,font}`; `--space-1` …
   `--space-10`; `--gutter-phone`, `--column-card`, `--column-checked`,
   `--column-checked-aside`, `--column-form`; `--size-*`; `--radius-*`;
   `--ease-*`; `--motion-<name>` (duration), `--motion-<name>-delay`,
   `--motion-<name>-ease`.
2. `[data-appearance="dark"]` and `[data-appearance="light"]` — `--color-*`
   for each appearance, plus `color-scheme: dark|light`. The selectors match
   any element, not only `<html>`, so a `/kit` frame can carry its own
   appearance.
3. `@media (prefers-color-scheme: dark) { [data-appearance="system"] {…dark…} }`
   and the same for light.
4. `@media (min-width: 900px) { :root { --type-<role>-size/line: <web> } }`
   for roles with `web`.
5. `@media (prefers-reduced-motion: reduce) { :root { --motion-<name>: <reduced ms or 0ms> } }`.

Media queries cannot read custom properties, so `900px` in `tokens.css` is
written by the generator from `layout.breakpoint`. The raw-value check
allows `px` in `@media` lines only when the value equals a `layout`
breakpoint.

Transforms under reduced motion: each component's keyframes live in its CSS
module next to an opacity-only twin. `base.css` holds one rule per animated
part under `@media (prefers-reduced-motion: reduce)` that swaps
`animation-name` to the twin, or to `none` when `reduced` is `null`. FR-026's
test reads the computed values, so a missed part fails.

### Appearance (spec FR-004, FR-005, author decision 3)

- `apps/web/public/appearance.js` is a classic script with no module, about
  10 lines. It reads `localStorage['ss.appearance']` and sets
  `document.documentElement.dataset.appearance` to it, or to `system`.
  `index.html` loads it with `<script src="/appearance.js"></script>` in
  `<head>` before any stylesheet. It is an external file because the CSP is
  `script-src 'self'` (`apps/web/vite.config.ts:64`), which forbids an
  inline script. `index.html` drops `data-skin`.
- `apps/web/src/app/appearance.ts`: `readAppearance(storage)`,
  `setAppearance(storage, value)` (writes `kv.appearance` and
  `localStorage`, sets the attribute), and `useAppearance(storage)`. On boot
  `App` reconciles `kv` with the attribute; `kv` wins (spec edge case
  "Appearance flash").
- The `system` follow-the-OS behaviour is pure CSS (generated block 3), so
  an OS switch re-renders with no script.

### Copy on the web (spec FR-010 to FR-012, author decision 2)

- `docs/design/copy/en.json` = `mockups/redesign-2026-10/copy.json` with:
  - `onboarding.goalsSub` = "This sets where each track starts: Learn at
    the basics, Refresh past them, Polish at the hard cards. You can change
    it later." (FR-058)
  - five new keys (FR-057): `report.title` "Report a problem",
    `report.placeholder` "What's wrong with this card? (optional)",
    `report.send` "Send report", `report.sent` "Thanks. This card goes to an
    editor.", `report.err` "The report didn't send. Try again."
  - `card.overruleNote`, `streak.restarts`, the six Google/Apple keys
    (FR-012) stay in the file and are listed as reserved, not rendered.
- `apps/web/src/app/copy.ts`: `type EnKey = keyof typeof en`;
  `t(key: EnKey, vars?)` over `app`'s `fill`; `useT()` returns `t`. A
  compile-time line,
  `type _Legacy = Exclude<CopyKey, EnKey | 'profile.skin' | 'profile.skinPlain' | 'profile.skinTerminal'>`
  with `const _check: _Legacy = undefined as never`, fails `tsc` if a flow
  can return a key `en.json` lacks. The flows' `CopyKey` errors (`doors.ts`,
  `workEmail.ts`) are passed to `t` through `asEnKey(k)`.
- Four shared keys changed their placeholders (Claims): `done.summary`
  (`{right}`, `{total}`, `{time}`), `onboarding.cap` (`{n}`, `{track}`),
  `tracks.cap` (`{n}`, `{max}`), `avatar.glyph` (`{initial}`). The call
  sites change with the copy swap. The copy test fails on any `{name}` left
  in rendered text.
- The web stops importing `useCopy`, `SkinContext`, `useSkin`, `tokens` and
  `payoffTimeline` from `app`. ESLint `no-restricted-imports` names them for
  `apps/web/src/**`. Mobile keeps all of them.

### The gate (spec FR-011, FR-025 to FR-028, FR-007)

| Check | Where | Runs in |
| --- | --- | --- |
| Raw values | `apps/web/scripts/check-raw-values.mjs` | `pnpm --filter web lint` (`eslint . && node scripts/check-raw-values.mjs`) and `test/styles/rawValues.test.ts` (calls the same function) |
| Copy | `apps/web/test/app/copy.test.ts` | `pnpm --filter web test` |
| Contrast | `apps/web/test/styles/contrast.test.ts` | `pnpm --filter web test` |
| Reduced motion | `apps/web/e2e/reduced-motion.spec.ts` over `/kit` | `pnpm --filter web e2e` |
| Layout shift, anchors, siblings | `apps/web/review/run.mjs` | `pnpm --filter web review` against a running server |

**Raw values** (FR-025). It scans `apps/web/src/**/*.{css,ts,tsx}` except
`styles/tokens.css` and prints `file:line: rule (match)`, exiting 1 on any
finding. Findings:

- colour literals: hex, `rgb(`, `rgba(`, `hsl(`, `hsla(`, and CSS named
  colours in a property value (`transparent` and `currentColor` allowed)
- lengths: any `px`, `rem` or `em` number other than `0` and `1px`. An
  `@media` line may use a `layout` breakpoint value.
- durations: `\d+m?s\b` in CSS values, and `setTimeout`/`requestAnimationFrame`
  delays given as number literals in TSX other than `0`
- easings: `cubic-bezier(` and the keywords `ease`, `ease-in`, `ease-out`,
  `ease-in-out`, `linear` in `transition`/`animation` values
- `style={{` in TSX whose keys are not custom properties (`'--…'`)

`LEGACY` in the script lists files not yet migrated. It starts as every
current `.css` and component and screen file. Each migration task removes
its files from the list, and the final task asserts the list is empty
(SC-001).

**Copy** (FR-011). Three assertions:

1. Every `t('…')`/`asEnKey` key literal and every key in the keyed tables
   (`GOALS`, appearance options) under `apps/web/src` exists in `en.json`.
2. Every `en.json` key outside the reserved prefixes (`practice`, `drill`,
   `review`, `widget`, `reminder`, `card.fromReview`) and the reserved list
   (FR-012) appears in `apps/web/src` or in a flow under
   `packages/app/src/flows` that returns keys. Keys whose screen is not
   built yet sit in `apps/web/scripts/legacy.json` `keys`; the test also
   fails when a listed key is rendered, so each screen task removes the
   keys it starts using and the list ends empty.
3. No JSX text node or `aria-label`/`title`/`placeholder` attribute in
   `apps/web/src/{screens,components,app}` is a string literal with a
   letter. Dynamic keys are allowed only through typed tables. A `LEGACY`
   list works as for raw values.

An unfilled `{name}` in rendered text fails any DOM test:
`apps/web/test/app/unfilled.ts`, a setup file, watches every render with a
`MutationObserver` and skips `<code>` and `<pre>`.

**Contrast** (FR-007). It parses `docs/design/tokens.json`, composites
`rgba` over `canvas`, computes WCAG 2.x relative luminance and asserts the
23 FR-007 pairs per appearance (20 text, 3 non-text). On failure it prints the pair and its ratio.

**`/kit`** (FR-020, FR-021, author decision 8):

- `apps/web/src/main.tsx` mounts the kit before boot:
  `if (import.meta.env.VITE_KIT === '1' && location.pathname.startsWith('/kit')) (await import('./kit/route')).mountKit(root)`.
  The kit needs no storage, content or account, so it never waits on boot
  or the API. Vite replaces `import.meta.env.VITE_KIT` with a literal at
  build time, and Rollup drops the dead branch and its dynamic import, so no
  kit chunk is emitted. Without `VITE_KIT`, `/kit` boots the app and hits
  the router's `*` route, which redirects to `/`.
- `apps/web/src/kit/route.tsx` (`mountKit`, its own browser router) renders
  `/kit` (components) and `/kit/screen/:screen/:state` (screen states, with
  `?appearance=dark|light|system`). `/kit` is two columns, Dark and Light,
  each a frame with its own `data-appearance`, each half the viewport;
  `?w=360` makes each column 360 wide with `--gutter-phone`.
  `src/kit/route.tsx` exports `KIT_MARKER = 'ss-kit-7f3a'`. The entry type
  is in `src/kit/types.ts`.
- Entries live one per file, `src/kit/entries/<Component>.kit.tsx`, each
  exporting `{ name, states: [{ label, render }] }`. They are collected with
  `import.meta.glob('./entries/*.kit.tsx', { eager: true })`, so parallel
  tasks never edit a shared registry.
- Screen states live one per file, `src/kit/screens/<Screen>.states.tsx`.
  Each builds fake `Ports` (an in-memory store, a fixed clock, signed-in or
  signed-out auth, a stub network) and renders the real screen component.
  The catalogue names match the rewritten `docs/design/states.md` rows.
- Proof of absence: `apps/web/scripts/assert-no-kit.mjs` greps every file
  under `dist/` for `KIT_MARKER` and for the string `/kit/screen`. It runs
  after `vite build` without `VITE_KIT` (the `build` script becomes
  `vite build && node scripts/assert-no-kit.mjs`). A `build:preview` script
  (`VITE_KIT=1 vite build`) skips it. Playwright's `webServer.env` gains
  `VITE_KIT: '1'`, so e2e can open `/kit`.

**Reviewer session** (FR-027, FR-028; SC-006, SC-007, SC-008):

`apps/web/review/run.mjs` takes `--base <url>` (default
`http://localhost:5173`) and `--out <dir>` (default
`specs/1-mvp/014-redesign/review/<YYYY-MM-DD>/`). It:

1. Connects with `chromium.connectOverCDP(process.env.AGENT_BROWSER_CDP)`
   and opens one `browser.newContext({ viewport, colorScheme, reducedMotion: 'no-preference' })`
   per width × appearance (4 contexts), closing each when done. It never
   uses `browser.contexts()[0]`.
2. Adds an init script that registers
   `new PerformanceObserver(…).observe({ type: 'layout-shift', buffered: true })`
   and sums `value` for entries without `hadRecentInput` into
   `window.__cls`.
3. Visits `/kit`, then each `/kit/screen/:screen/:state` from the catalogue
   that `/kit/screen/index.json` lists. It waits for `document.fonts.ready`
   plus 1 s, reads `__cls`, measures, and screenshots to `<out>/shots/`.
4. **Transitions.** For each scripted transition in the catalogue (Check →
   verdict, explanation open, order placement, door invite, notice), it
   records the rects of `[data-anchor]` elements (`header`, `prompt`,
   `primary-action`) before and after, plus `__cls` across the transition.
   Rule: anchors above the changed region move by at most 1 px. The primary
   action may change label but not position (Conflicts found, item 3).
5. **Siblings.** Per FR-028 group, it reads `header` height, the left edge
   and width of `[data-layout="column"]`, and the gutter (column left at
   360) on every member. Rule: equal within 1 px per width.
6. **First paint** (SC-008). 20 reloads per appearance with the OS set to
   the other one and `localStorage['ss.appearance']` preset. An init script
   records `getComputedStyle(document.documentElement).backgroundColor` in
   the first `requestAnimationFrame`, and it must equal the stored
   appearance's `canvas`.
7. Writes `<out>/report.md`: one table per check with every number and
   pass/fail, the run's base URL, browser version, date and commit, and a
   final line `owner sign-off: pending`. It exits 1 if any check failed.

`specs/1-mvp/014-redesign/review/*/shots/` is git-ignored (about 300 PNGs a
run). `report.md` is committed. The owner reads the shots locally or from
the Preview run (SC-012).

### Card (spec FR-030 to FR-037)

- `components/Explanation.tsx` (FR-030, FR-031) uses `whyNotFor(card, pick)`
  in `components/whyNot.ts`. This splits `card.whyNot` when it is one `ul`
  whose items start with `A)`…`D)` (3,023 of 3,024 options cards, Claims)
  into the item for the pick and the rest. Otherwise it returns the whole
  section as "rest". Why is clamped with `-webkit-line-clamp: 3` and
  `line-clamp: 3`. Sections with empty blocks are not rendered. The footer
  holds `card.human` and the `action.report` button, which opens
  `ReportSheet`.
- `TypedInput` (FR-033) renders the code or sentence with an inline `Blank`
  that mirrors a real `<input>` overlaid on the blank. The input keeps focus
  and its accessible name (`field.answerLabel`), and the overlay is
  `aria-hidden`.
- `packages/core/src/grade.ts` (FR-032) changes the normaliser to: trim,
  collapse inner whitespace, then strip one matching pair of outer `"…"`,
  `'…'` or `` `…` ``, applied to the response and to each accepted value. It
  has cases in `packages/core/test/grade.test.ts`, including the spec's
  `"a b"` ↔ `a b`.
- `CodeWell` (FR-036): `overflow-x: auto`, `white-space: pre`, edge fades
  as two sticky gradient pseudo-elements on a wrapper, shown by an
  `IntersectionObserver` on sentinels so there's no scroll handler. The
  column count comes from the longest line. `OpenWide` is a `dialog`
  element (`showModal`) at `--type-code-size` `wide`, dismissed by Escape
  and `action.close`.
- `OrderSlots` (FR-035): a controlled component over the existing flow
  state. Ghosts are disabled pool buttons with a dashed edge. `1`–`9` and
  `Backspace` keep 012's keyboard map.
- Motion (FR-037): the classes `.anim-<name>` read `--motion-<name>`,
  `--motion-<name>-delay` and `--motion-<name>-ease`. Next is never
  `disabled` while `advance-in` runs.

### Day and loop (spec FR-040 to FR-047)

**Learner day (FR-040).**

- `packages/core/src/day.ts`: `DAY_START_HOUR = 4`.
  - `localDay(date, tz)` reads the wall-clock date and hour with
    `formatToParts` (`hourCycle: 'h23'`) and returns the previous calendar
    date when the hour is below 4.
  - `startOfLocalDay(day, tz)` keeps the binary search over `localDay`, with
    the window widened by 4 h. It stays exact on DST days because
    `localDay` is monotonic in time wherever a repeated hour ends before
    04:00.
  - `endOfLocalDay` is unchanged in form. `nextLocalMidnight` is renamed
    `nextDayStart`, and its callers change: `packages/core/src/index.ts:3`,
    `packages/app/src/flows/done.ts:3,33`,
    `packages/app/src/widget.ts:3,57`.
  - `packages/app/src/flows/reminder.ts:43`'s own `en-CA` formatter is
    replaced by `localDay`.
- `api/internal/day/day.go`: `const StartHour = 4`;
  `LearnerDay(t time.Time, loc *time.Location) string` and
  `Start(day string, loc *time.Location) time.Time`. Callers:
  `api/internal/httpapi/server.go:182` (fallback today),
  `api/internal/metrics/metrics.go:214` (done-at versus local day) and
  `:233-234` (end of day 30 = `Start(day31)`), and
  `api/internal/httpapi/push.go:34` (the reminder silent cancel compares
  the learner day; Conflicts found, item 2).
- **Fixture.** `packages/core/scripts/learner-day.ts` writes
  `api/testdata/learner-day.json`: `[{ "zone", "instant", "day", "nextStart" }]`,
  at least 40 rows over `UTC`, `Europe/Berlin`, `America/New_York`,
  `America/Sao_Paulo`, `Asia/Kolkata` and `Pacific/Auckland`, with 03:59,
  04:00 and 04:01 on ordinary days, both DST days of Berlin, New York and
  Auckland, and Sao Paulo's 2018-11-04 midnight jump. `day` and `nextStart`
  come from an independent hand table in the script, not from `day.ts`, so
  the fixture is a second derivation. `packages/core/test/day.test.ts` and
  `api/internal/day/day_test.go` both read it (SC-009).
- Tests whose instants assumed midnight move to the same meaning after
  04:00: `apps/mobile/test/db.test.ts:129-137` (00:30 Berlin becomes 04:30),
  the comment at `apps/mobile/test/app.test.tsx:224`, `packages/app/test/{done,widget,appView}`
  and `packages/store/test/db.test.ts` where they cross midnight (Conflicts
  found, item 4).
- Specs that say "local midnight" (001, 004, 005, 012) are edited in place
  to "the learner day turns (04:00 local)".

**Done and friends.**

- `screens/Done.tsx` drops `payoffTimeline`/`tokens` from `app`. The seal is
  CSS (`.anim-seal`, `.anim-tick`, `.anim-mark`) on the `WeekCell` and
  `StreakNumber` components. Already done → no animation classes and
  `StreakNumber highlight={false}` (FR-046).
- Restarted (FR-043): lead `streak.restarted` and `streak.restartedSub`. No
  door card (FR-054).
- Freeze covered (FR-044): `coveredSinceLastDone(week, lastDoneDay)` in
  `apps/web/src/screens/streakView.ts` returns the freeze cells after the
  previous done day. Done shows `streak.used` for the latest, with the day
  formatted by `Intl.DateTimeFormat(undefined, { weekday: 'long' })`.
- `done.next` and NothingDue (FR-047) format `nextSessionAt()`, which now
  returns the 04:00 start, as `{time}` in 24-hour `HH:MM` (`hourCycle: 'h23'`),
  so it reads "04:00" in every locale (`e2e/learner-day.spec.ts`).
- Resume (FR-041): `Today` shows `today.resumed` with `{done}` and `{total}`
  above the Session when `0 < answered < total`, counted once on arrival;
  there is no start screen.

### Around the loop (spec FR-050 to FR-058)

- **Sign-in** (FR-050): `SignIn.tsx` renders the email form and the code
  step only. `/auth/callback`'s route gets `loader: () => redirect('/')`,
  and `AuthCallback.tsx` is deleted. The Google and Apple branches stay in
  `src/app/signIn.ts`, unreferenced by any screen.
- **Keep which** (FR-051): `Side` gains `lastDay: string | null`.
  - `packages/store/src/db.ts` `localSummary()` adds
    `SELECT max(local_day) FROM review`.
  - `PUT /v1/me` `summary` gains `last_day` (the learner's latest
    `review.local_day`, or null), with a new query `LearnerLastDay` in
    `api/db/queries/learner.sql`.
  - `packages/app/src/ports.ts` `Me.summary.last_day?: string | null` is
    optional, so mobile compiles unchanged.
  - With one side empty (`daysDone === 0 && activeTracks.length === 0`), the
    screen is the one-line `keep.oneEmptyWeb` confirmation.
- **Work email** (FR-052): `src/app/signIn.ts:18` stops routing to
  `/work-email` after sign-in. `Done.tsx` shows a link card to `/work-email`
  when `workEmailDue(storage) && signedIn` on the first Done after sign-in.
  The prefill from the sign-in domain uses `isFreeMail`. The
  006 spec's Decision 7 and the route note in 006 plan are edited in place.
- **Tracks** (FR-053): `tracks.kept` shows inline under the removed row for
  the rest of the visit.
- **Doors** (FR-054): `useDoors` is unchanged. `Done` passes
  `restarted ? null : <DoorCard …>`. The invite field is prefilled from
  `ports.auth.currentEmail()`, which 006 already provides.
- **Report** (FR-057): `components/ReportSheet.tsx` (note `textarea`
  `maxLength={1000}`, Send, busy, sent, error) calls
  `apps/web/src/ports/report.ts` `postReport({ card_id, bundle_version, note, install_id })`.
  This is a `fetch` to `${VITE_API_URL}/v1/report` with the bearer token
  when signed in. `bundle_version` comes from `BootResult.version` and
  `install_id` from `kv.install_id`. Contract: [contracts/problem-api.md](./contracts/problem-api.md).
- **Goals** (FR-058): no code change to `session.ts`. `onboarding.goalsSub`
  is rewritten. `e2e/goals.spec.ts` checks the behaviour end to end (Verification).

### API (spec FR-057, FR-051; contracts/problem-api.md)

```text
api/
├── db/migrations/00007_problem_report.sql   problem_report table; grants as 00004
├── db/queries/problem.sql                   ProblemCard :one, InsertProblemReport :one, MarkProblemEmailed :exec
├── db/queries/learner.sql                   + LearnerLastDay :one
├── internal/day/{day.go,day_test.go}        learner day (FR-040)
├── internal/mail/{mail.go,smtp.go,mail_test.go}   Sender interface; smtpSender (net/smtp, STARTTLS, PLAIN); offSender (log)
├── internal/config/config.go                + SMTPHost, SMTPPort, SMTPUser, SMTPPassword, MailFrom, ReportTo
├── internal/httpapi/problem.go              postReport handler, problemLimit = 10, problemWindow = time.Hour
├── internal/httpapi/problem_test.go         SC-013 cases
└── internal/httpapi/server.go               route "POST /v1/report"; Server.mail, Server.problems limiter; putMe last_day
```

- `problem_report`: `id bigserial`, `card_id text NOT NULL`,
  `bundle_version text`, `note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000)`,
  `install_id uuid NOT NULL`, `learner_id uuid NULL REFERENCES learner(id) ON DELETE SET NULL`,
  `created_at timestamptz NOT NULL DEFAULT now()`, `emailed_at timestamptz`.
  Account deletion (`DELETE /v1/me`) keeps the report and nulls the
  learner, through the foreign key.
- `ProblemCard` joins `content.question` and `content.lesson` for `track`,
  `title` and the stem, `question.doc -> 'stem'` (Claims). Unknown or non-`verified`
  ids → 422 `unknown_card`.
- Auth is optional: a valid bearer token sets `learner_id`, and none or an
  invalid one is anonymous. The handler does not use `authed`, so an expired
  token never blocks a report.
- Rate limit: a second `limiter` (`newLimiter(10, time.Hour)`, `beta.go:41`)
  keyed by `clientKey(r)` (`beta.go:71-86`, Fly-Client-IP first, 007 T005).
- Mail: insert first, then `Send` with a 5 s timeout. On success,
  `MarkProblemEmailed`; on failure, log `problem report <id>: mail: <err>`
  and still answer 202. Subject "SkillStreak report: <card_id>". The body
  holds the card id, track, title, stem text, note and time. No install id
  and no learner email.
- Provider: any SMTP service. The owner picks it, and the same SMTP
  credentials can serve Supabase's custom SMTP for sign-in codes (003 T001
  notes the built-in sender's limit). With `SMTP_HOST` unset the sender is
  `offSender`, which logs, as `PUSH_PROVIDER=off` does for push.
- CORS: the route sits under `withCORS` like every `/v1/` route
  (`server.go:78`).

## Verification

| Area | How | Covers |
| --- | --- | --- |
| Legacy freeze | `pnpm --filter mobile test`, `pnpm --filter mobile exec tsc --noEmit`, `pnpm --filter app test` green after the move | FR-006, SC-010 |
| Tokens | `pnpm --filter web test -- styles` (regeneration equality, shape errors, appearance blocks, reduced-motion block, breakpoint block) | FR-001–FR-003 |
| Contrast | `test/styles/contrast.test.ts`, 23 pairs × 2 | FR-007, SC-002 |
| Raw values | `pnpm --filter web lint`; a scratch file with `#333`, `18px`, `300ms`, `ease-in` and a literal string gives 5 findings, then is deleted | FR-025, SC-001 |
| Copy | `test/app/copy.test.ts`; `pnpm --filter web typecheck` (legacy-key check) | FR-010–FR-012, SC-004 |
| Kit absent | `pnpm --filter web build` (runs `assert-no-kit.mjs`); `curl -s localhost:4173/kit` serves the shell and the app redirects to `/` (Playwright) | FR-021, SC-003 |
| Kit complete | `test/kit/catalogue.test.ts`: every FR-020 part has an entry with the named states; every `docs/design/states.md` row the web renders has a screen state | FR-020, SC-003 |
| Components | `test/components/*.test.tsx` (RTL): states, keyboard, a11y names | FR-020, FR-030–FR-036 |
| Learner day | `pnpm --filter core test -- day`, `go -C api test ./internal/day/...`, both over `api/testdata/learner-day.json`; `e2e/learner-day.spec.ts` (00:30 → previous day, `done.next` 04:00, 03:59 vs 04:00) | FR-040, SC-009, US5 AS1–AS2 |
| Grading | `pnpm --filter core test -- grade` | FR-032 |
| Report API | `go -C api test ./internal/httpapi/ -run Report`, `./internal/mail/...` | FR-057, SC-013 |
| Goals | `e2e/goals.spec.ts` on the local API with the real draft bundle | FR-058, SC-014 |
| Appearance | `e2e/appearance.spec.ts` (OS switch live, Profile override, reload) plus the reviewer's 20-reload check | FR-004, FR-005, SC-008 |
| Reduced motion | `e2e/reduced-motion.spec.ts` over every `/kit` entry | FR-026, SC-005 |
| Next in reach | `e2e/next-in-reach.spec.ts` over the Appendix A screen states at 360×800 | FR-031, SC-011 |
| Reviewer | `pnpm --filter web review` → `report.md` all pass | FR-027, FR-028, SC-006–SC-008 |
| Owner | reads the final `report.md` and shots, writes `pass` | SC-012 |

## Ownership (sketch for tasks.md)

| Lane | Files | Starts after |
| --- | --- | --- |
| **A. API** | `api/**` (except `api/testdata/learner-day.json`), `.specify/memory/constitution.md`, `specs/1-mvp/003-api-sync/contracts/api.md` (one route, one field) | now |
| **B. Core and day** | `packages/core/**`, `api/testdata/learner-day.json`, `packages/app/src/{flows/done.ts,flows/reminder.ts,widget.ts,flows/appView.ts,flows/keepWhich.ts,ports.ts}`, `packages/app/test/**` (day cases), `packages/store/**`, `apps/mobile/test/{db,app}.test.ts*`, "midnight" lines in `specs/1-mvp/{001,004,005,012}-*/spec.md` | now |
| **C. Design system** | `docs/design/**`, `scripts/design-tokens-to-css.mjs`, `packages/app/src/{tokens.ts,copy/index.ts}`, `packages/app/test/tokens.test.ts`, `apps/mobile/test/widget-native.test.ts`, mobile comment lines, `apps/web/{package.json,index.html,eslint.config.js,.gitignore}`, `apps/web/public/appearance.js`, `apps/web/src/styles/**`, `apps/web/src/app/{copy.ts,appearance.ts}`, `apps/web/scripts/**`, `apps/web/test/{styles,app}/**`, `pnpm-lock.yaml` | now |
| **D. Components and kit** | `apps/web/src/components/**`, `apps/web/src/kit/{route.tsx,entries/**}`, `apps/web/test/components/**`, `apps/web/test/kit/**` | C's T012, T016 |
| **E. Screens** | `apps/web/src/{app/{App,Layout,router,signIn,context}.ts*,screens/**,ports/report.ts}`, `apps/web/test/screens/**`, `specs/1-mvp/006-payer-signals/{spec,plan}.md` (FR-052 lines) | D's parts per screen; A's T042 for the report port's live use |
| **F. e2e and review** | `apps/web/e2e/**`, `apps/web/playwright.config.ts`, `apps/web/review/**`, `apps/web/src/kit/screens/**`, `specs/1-mvp/014-redesign/review/**` | D (kit), E (screens) |

The copy swap (T016) touches every screen and component file once,
mechanically. It runs before D and E start. C's `LEGACY` lists are edited
only by the task that migrates a file, and that task is in the lane owning
the file. The lists sit in `apps/web/scripts/legacy.json`, one array per
check, one path per line, so concurrent removals merge cleanly.

## Project Structure

```text
specs/1-mvp/014-redesign/
├── spec.md
├── plan.md
├── contracts/problem-api.md
├── tasks.md
└── review/<date>/report.md          # shots/ git-ignored

docs/design/**                         # new design + legacy/
scripts/design-tokens-to-css.mjs       # rewritten
packages/core/src/{day,grade}.ts, packages/core/scripts/learner-day.ts
packages/app/src/{tokens.ts,copy/index.ts,widget.ts,ports.ts,flows/{done,reminder,appView,keepWhich}.ts}
packages/store/src/db.ts
apps/web/{index.html,package.json,eslint.config.js,playwright.config.ts}
apps/web/public/appearance.js
apps/web/scripts/{check-raw-values.mjs,assert-no-kit.mjs,legacy.json}
apps/web/src/{app,components,screens,styles,kit,ports/report.ts}/**
apps/web/review/run.mjs
apps/web/e2e/{goals,learner-day,appearance,reduced-motion,next-in-reach}.spec.ts
api/internal/{day,mail}/**, api/internal/httpapi/problem.go, api/db/migrations/00007_problem_report.sql, api/db/queries/problem.sql, api/testdata/learner-day.json
```

## Conflicts found

Beyond spec.md "Conflicts with earlier docs and code":

1. **Constitution II** lists what the API may do, and problem reports are not
   on it. The owner decided the endpoint (spec decision 8). T040 amends the
   principle (PATCH 2.0.1, "and problem-report capture") in the same commit
   as the contract.
2. **FR-040's file list omits `api/internal/httpapi/push.go:34`.** That line
   compares the reminder's local calendar day for the silent cancel. Mobile
   is out of the beta, but the code is shared and must use the same day.
   T032 changes it. The spec's FR-040 list gains the line when T032 lands.
3. **SC-006 cannot see input-driven shifts.** Chromium sets `hadRecentInput`
   for 500 ms after a click, and FR-027 excludes those entries. So a verdict
   that pushes Check down right after the click scores 0 CLS, which is the
   exact failure US3 describes. The reviewer adds the anchor-stability
   check (Design, Reviewer step 4). FR-027 and SC-006 gain one sentence each
   when T061 lands: "and no `[data-anchor]` above the changed region moves
   more than 1 px across a state change".
4. **SC-010 "no changed expectation"** cannot hold literally. `core` and
   `store` are shared, so `apps/mobile/test/db.test.ts:129-137` (00:30
   Berlin, "the session day has rolled over") flips under the 04:00 rule.
   The fix moves the instant to 04:30, which keeps the test's meaning. The
   spec's SC-010 gains "other than instants moved from the midnight
   boundary to 04:00" when T031 lands.
5. **US2's independent test greps `dist/assets` for "kit"**, which matches
   unrelated words in bundled libraries. The proof is the marker string
   (Design, `/kit`). The spec's test line is edited when T020 lands.
6. **FR-051's "last used"** has no data source today: `Side` and
   `Me.summary` hold days done and tracks only (`packages/app/src/flows/keepWhich.ts:8-11`,
   `packages/app/src/ports.ts:118`). The plan adds `last_day` on both sides.
   It is additive and optional, so mobile is unaffected.
7. **The existing e2e config launches its own Chromium**
   (`apps/web/playwright.config.ts:11`), which the owner's browser rule
   prefers to avoid. The e2e suite stays as 012 built it. The new reviewer
   script, which runs often, uses the shared browser over CDP.
8. **`apps/web/e2e/restore-skin.spec.ts` and `screenshots.spec.ts`** assert
   skins. T065 rewrites them for Appearance.

## Decisions needing an ADR

None. Checked against the ADR bar:

- Learner day at 04:00: an owner decision already recorded in `CONTEXT.md`
  and the spec. The code change is reversible, since history is never
  rewritten.
- SMTP instead of a provider SDK: reversible behind `mail.Sender`, with no
  lock-in.
- The legacy freeze of mobile's design files: reversible, and recorded as
  spec author decision 1.

## Claims

| Claim | Status |
| --- | --- |
| `@fontsource/schibsted-grotesk` 5.3.0 and `@fontsource/ibm-plex-mono` 5.3.0 exist under OFL-1.1; Schibsted ships 400, 500, 600, 700, 800, 900 (normal and italic), and Plex Mono 100 to 700 | Verified: `npm view <pkg> version license` and the tarballs' `package/*.css` listed with `tar -tzf`, 2026-10-29 |
| The CSP forbids inline scripts (`script-src 'self'`) | Verified: `apps/web/vite.config.ts:64`, 2026-10-29 |
| Mobile and app read design files at the listed paths | Verified: `packages/app/src/tokens.ts:2`, `packages/app/src/copy/index.ts:5-6`, `packages/app/test/tokens.test.ts:28`, `apps/mobile/test/widget-native.test.ts:9-10`, 2026-10-29 |
| The web imports `tokens` and `payoffTimeline` from `app` for Done's payoff | Verified: `apps/web/src/screens/Done.tsx:2,53`, 2026-10-29 |
| Every legacy key the web or the flows use exists in `copy.json` except the three `profile.skin*` | Verified: Python scan of `'x.y'` literals in `packages/app/src/flows/*.ts` and `apps/web/src/**` against `copy.json`, 2026-10-29 |
| Four shared keys changed placeholders: `done.summary`, `onboarding.cap`, `tracks.cap`, `avatar.glyph` (plus `reminder.body`, mobile-only) | Verified: Python placeholder diff of `terminal.json` and `copy.json`, 2026-10-29 |
| `copy.json` has no `report.*` key | Verified: same scan, 2026-10-29 |
| 3,023 of 3,024 options cards hold `whyNot` as one `ul` whose items start `A)`…`D)` | Verified: Python over `apps/mobile/assets/content.json` (4,417 cards), 2026-10-29 |
| Day boundary call sites | Verified: `packages/core/src/day.ts:14,38-43`; `packages/core/src/index.ts:3`; `packages/core/src/session.ts:70`; `packages/app/src/flows/done.ts:33`; `packages/app/src/widget.ts:39,56-57`; `packages/app/src/flows/reminder.ts:43`; `api/internal/httpapi/server.go:182`; `api/internal/httpapi/push.go:34`; `api/internal/metrics/metrics.go:214,233-234`, 2026-10-29 |
| Tests that cross midnight | Verified: `apps/mobile/test/db.test.ts:129-137`, `apps/mobile/test/app.test.tsx:210-224`; candidates in `packages/app/test/{done,widget,appView}` and `packages/store/test/db.test.ts` from a `T0[0-3]:`/`T2[0-3]:`/`midnight` grep, 2026-10-29 |
| A shared TS/Go fixture pattern exists (`api/testdata/streak.json`, written by a core script, read by both suites) | Verified: `packages/core/scripts/streak.ts:1,114`, `packages/core/test/streak.test.ts:13`, `api/internal/httpapi/streak_test.go:18`, 2026-10-29 |
| Next migration number is 00007 | Verified: `ls api/db/migrations` ends at `00006_streak_push.sql`, 2026-10-29 |
| The limiter and client key exist and are reusable | Verified: `api/internal/httpapi/beta.go:34-86`, 2026-10-29 |
| Routes and CORS wrapping | Verified: `api/internal/httpapi/server.go:66-78`, 2026-10-29 |
| `Side` and `Me.summary` have no last-used field | Verified: `packages/app/src/flows/keepWhich.ts:8-11`, `packages/app/src/ports.ts:116-119`, `packages/store/src/db.ts:631-634`, 2026-10-29 |
| The work-email step is routed right after sign-in on the web | Verified: `apps/web/src/app/signIn.ts:18`, `apps/web/src/app/router.tsx:53-57`, 2026-10-29 |
| `content.question` holds `title` and `doc`; `track` comes through `content.lesson` | Verified: `api/db/migrations/00002_content.sql:27-29,45-71`, 2026-10-29 |
| The stem is `question.doc -> 'stem'`, a Blocks array (`p`, `ul`, `code`, `table`) | Verified: `content/SCHEMA.md:141` ("stem: Blocks") and `:150-152`; on `ss-pg` `SELECT jsonb_typeof(doc->'stem'), count(*) FROM content.question GROUP BY 1` gives `array` for all 5,616 rows, 2026-10-29 |
| Vite replaces `import.meta.env.VITE_*` statically and Rollup drops the dead dynamic import | Verified 2026-10-30 (T020): `pnpm --filter web build` prints `kit absent: 0 files`; `VITE_KIT=1 vite build` then `node scripts/assert-no-kit.mjs` prints `kit absent: 1 files` (`assets/route-*.js`) and exits 1 |
| The repeated hour on fall-back days ends before 04:00 in every zone in the fixture, so `localDay` is monotonic there | Assumed for the six fixture zones; T030's hand table is the check |
| A CLS of at most 0.01 is reachable on every screen state | Verified for the T060 catalogue (38 states × 4 contexts) on a `VITE_KIT=1` build under `vite preview`, fonts cached: worst 0.0040 (Session / resumed, 1280 light; the header's start and end shift when the progress segments mount after the first paint), `review/2026-10-31/report.md`, 2026-10-31. On the Vite dev server the worst is 0.0514 (Session / code · wide, 360 light): text and code wells shift 110–220 ms in, as dev styles and fonts arrive by script; SC-006 is judged on a build |
| Any SMTP provider the owner picks offers STARTTLS on 587 with PLAIN auth | Assumed; T001 (owner) confirms with the chosen provider |

## Complexity Tracking

| Item | Why it is needed | Simpler alternative rejected because |
| --- | --- | --- |
| Constitution II amendment | The owner asked for reports that reach them by email | A `mailto:` link was offered and the owner chose an endpoint (2026-10-29) |
| `/kit/screen/*` fake-port fixtures | SC-006 and SC-007 need every screen state reachable without an API, a clock or an account | Driving the real app into about 70 states needs seeded databases and live auth per state, which is slower and flaky |
