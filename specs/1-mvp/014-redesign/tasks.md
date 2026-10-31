# Tasks: Redesign ("Marked by hand") on the web

**Input**: `specs/1-mvp/014-redesign/` — [spec.md](./spec.md),
[plan.md](./plan.md), [contracts/problem-api.md](./contracts/problem-api.md);
the delivery in `mockups/redesign-2026-10/` (boards per spec.md "Boards").

**Status**: Approved under the blanket approval recorded in spec.md (owner,
2026-10-29).

**Tests**: written before the code they cover wherever a test file is named.
The test half of a task comes first and is expected to fail. SC-001 to SC-011,
SC-013 and SC-014 are automated. SC-012 is the owner's sign-off (T071), and
SC-013's inbox half is live (T072). Every task names its **Verify** step
(CLAUDE.md).

**Rules**:

- Work on `main`, one commit per finished task, staged by explicit pathspec.
- Tick a task only after its **Verify** step passes.
- If a task has to diverge from the spec, update `spec.md` in place first,
  final values only. When a task turns an Assumed row in plan.md Claims into
  a measurement, update that row in place.
- Never `cd`. Use `pnpm --filter <pkg>`, `go -C api`, `git -C`, and absolute
  paths.
- **Install rule** (as 012): run `pnpm install` only when `pgrep -fl pnpm`
  prints nothing and `git status --porcelain pnpm-lock.yaml` is empty. T014
  owns this feature's only dependency change.
- Browser work connects to `$AGENT_BROWSER_CDP` with one
  `browser.newContext()` per job, and never launches Chrome. The existing
  Playwright e2e config is the one exception (plan.md "Conflicts found",
  item 7).

**Local stack**: as 012 tasks.md "Local stack" (API on `ss-pg` with the
draft bundle, `apps/web/.env.local`). The design boards are served with
`python3 -m http.server 8765 --directory mockups/redesign-2026-10/boards`.
Stop the server when the task is done.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with the other open [P] tasks (different
  files, no dependency on an unfinished task)
- **[Story]**: the spec user story (US1–US6) the task serves
- **User-owned**: needs an account, a decision or a sign-off only the owner
  can give; the tasks it blocks are named

## File ownership (for parallel agents)

Disjoint sets; an agent edits only its set (plan.md "Ownership").

| Lane | Files | Tasks |
| --- | --- | --- |
| **A. API** | `api/**` except `api/testdata/learner-day.json`; `.specify/memory/constitution.md`; `specs/1-mvp/003-api-sync/contracts/api.md`; spec.md FR-040's list (T032) | T032, T040–T043 |
| **B. Core and day** | `packages/core/**`; `api/testdata/learner-day.json`; `packages/app/src/{widget.ts,ports.ts,flows/{done,reminder,appView,keepWhich}.ts}`; `packages/app/test/**` except `tokens.test.ts`; `packages/store/**`; `apps/mobile/test/{db.test.ts,app.test.tsx}`; the "midnight" lines of `specs/1-mvp/{001,004,005,012}-*/spec.md`; spec.md SC-010 (T031) | T030, T031, T033–T035 |
| **C. Design system** | `docs/design/**`; `scripts/design-tokens-to-css.mjs`; `packages/app/src/{tokens.ts,copy/index.ts}`; `packages/app/test/tokens.test.ts`; `apps/mobile/test/widget-native.test.ts` and the three mobile comment lines; `apps/web/{package.json,index.html,eslint.config.js,.gitignore}`; `apps/web/public/appearance.js`; `apps/web/src/styles/**`; `apps/web/src/app/{copy,appearance}.ts`; `apps/web/scripts/**`; `apps/web/test/{styles,app}/**`; `pnpm-lock.yaml` | T010–T019 |
| **D. Components and kit** | `apps/web/src/components/**`; `apps/web/src/kit/{route.tsx,entries/**}`; `apps/web/test/{components,kit}/**` | T020–T027 |
| **E. Screens** | `apps/web/src/app/{App.tsx,Layout.tsx,router.tsx,signIn.ts,context.ts,app.css}`; `apps/web/src/screens/**`; `apps/web/src/ports/report.ts`; `apps/web/test/screens/**`; `specs/1-mvp/006-payer-signals/{spec,plan}.md` (FR-052 lines) | T050–T058 |
| **F. e2e and review** | `apps/web/e2e/**`; `apps/web/playwright.config.ts`; `apps/web/review/**`; `apps/web/src/kit/screens/**`; `specs/1-mvp/014-redesign/review/**` | T060–T066 |
| **Final** | this file, plan.md Claims rows, spec.md in-place edits named by tasks | T070 |
| **Owner** | accounts, deploys, sign-off | T001, T002, T071, T072 |

`apps/web/scripts/legacy.json` lists files that the raw-value and copy checks
skip. A lane may remove only the paths of files it owns. T016 and the
`LEGACY` lists are the only cross-lane touch, and T016 runs before D and E
start.

---

## Phase 0: User-owned setup (start now)

- [ ] T001 **User-owned.** Pick an SMTP provider. One that can also serve
  Supabase's custom SMTP for sign-in codes (003 T001) saves a second
  account. Verify a sending domain, and set these on the API host:
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`
  - `MAIL_FROM`, an address on the verified domain
  - `REPORT_TO`, your inbox

  Confirm the provider offers STARTTLS on 587 with PLAIN auth (plan.md
  Claims). **Blocks**: T072 only; everything else runs on the logging
  sender. **Verify**: `fly secrets list` (or the host's equivalent) shows
  the six names, recorded here with the date.
- [ ] T002 **User-owned.** Deploy the Preview: 012 T044 with `pnpm --filter
  web build:preview` (`VITE_KIT=1`) instead of `build`. **Blocks**: the
  deployed-URL run of T066 (until then the reviewer runs on the dev server).
  **Verify**: `https://<preview-origin>/kit` shows the gallery, recorded here.

---

## Phase 1: P1 — tokens, Appearance, copy, components, gate

**Purpose**: one design source, one copy map, the library with `/kit`, and
every automated check in place. After this phase, nothing new can drift.

### Lane C (design system)

- [x] T010 [US1] Freeze mobile on the legacy files (author decision 1,
  FR-006):
  - `git mv` `docs/design/{tokens.json,tokens.schema.json,README.md,states.md,motion.md,contrast.md}`
    and `docs/design/copy/{terminal,plain}.json` into `docs/design/legacy/`,
    keeping the same relative layout.
  - Repoint `packages/app/src/tokens.ts:2`,
    `packages/app/src/copy/index.ts:5-6`,
    `packages/app/test/tokens.test.ts:28` and
    `apps/mobile/test/widget-native.test.ts:9-10`, and the comments at
    `apps/mobile/src/theme.ts:1`, `apps/mobile/test/theme.test.ts:1` and
    `Colors.kt:3`.
  - Point `scripts/design-tokens-to-css.mjs` `SOURCE` and its schema path at
    `docs/design/legacy/` until T012.

  **Verify**: `pnpm --filter mobile test`, `pnpm --filter mobile exec tsc
  --noEmit`, `pnpm --filter app test` and `pnpm --filter web test` all pass
  with no test expectation edited; `git diff --stat` shows only renames and
  path lines.
- [x] T011 [US1] Write `docs/design/tokens.json` and
  `docs/design/tokens.schema.json` in the plan.md shape (FR-001, FR-002):
  - values from `mockups/redesign-2026-10/tokens.json`
  - light `on-disabled` `#55575C`, and `focus` = `highlighter-edge` in both
    appearances
  - `layout` split out of `space` and `size`
  - `reduced` as data, per the plan.md mapping
  - the three added type roles (`row-title`, `brand`, `summary`)

  Test first: extend `apps/web/test/styles/tokens.test.ts` with schema
  cases. A key present in one appearance only, an unknown top-level key and
  a weight outside `font.*.weights` each fail with the path. **Verify**:
  `node -e` loading both files parses; the new schema cases fail on purpose
  until T012's generator enforces them.
- [x] T012 [US1] Rewrite `scripts/design-tokens-to-css.mjs` for the new
  shape (FR-003; plan.md "Generated CSS" blocks 1–5), switch `SOURCE` back to
  `docs/design/tokens.json`, and regenerate `apps/web/src/styles/tokens.css`.
  Update `tokens.test.ts` expectations: variable count from the source, both
  `[data-appearance]` blocks, both `system` media blocks, the 900 px block,
  the reduced-motion block, and `--color-focus` in both appearances.
  **Verify**: `pnpm --filter web tokens && pnpm --filter web test --
  styles/tokens` passes; `grep -c 'data-appearance' apps/web/src/styles/tokens.css`
  ≥ 4.
- [x] T013 [P] [US3] Contrast test `apps/web/test/styles/contrast.test.ts`
  (FR-007): the 23 pairs per appearance (20 text, 3 non-text) from the token file, with `rgba`
  composited over `canvas`. **Verify**: `pnpm --filter web test --
  styles/contrast` passes, and the lowest text pair it prints is ≥ 4.5
  (expected 4.52, dark `on-disabled`); temporarily setting light
  `on-disabled` back to `#5F6166` makes it fail with that pair named
  (revert).
- [x] T014 [P] [US1] Fonts (FR-008, author decision 7): in `apps/web`, replace
  `@fontsource/inter` and `@fontsource/jetbrains-mono` with
  `@fontsource/schibsted-grotesk@5.3.0` and `@fontsource/ibm-plex-mono@5.3.0`
  (install rule above). `src/styles/fonts.css` imports Schibsted Grotesk
  400–800 and IBM Plex Mono 400–600. **Verify**: `pnpm --filter web build`
  passes; `ls apps/web/dist/assets | grep -c woff2` > 0; in the shared
  Chromium, loading `vite preview` makes no request to any origin other than
  the app's and the API's (Network log), recorded here.
  Recorded 2026-10-29: `vite preview` on :4179 in the shared Chromium made
  13 requests to `http://localhost:4179` and 1 to the API
  `http://localhost:8090`, none elsewhere; 25 woff2 files in `dist/assets`.
- [x] T015 [US1] Appearance before first paint (FR-004, FR-005 storage,
  author decision 3). Test first: `apps/web/test/app/appearance.test.ts`
  covers `readAppearance` defaults to `system`, `setAppearance` writes `kv`,
  `localStorage` and the attribute, and `kv` wins on reconcile. Then:
  - write `apps/web/public/appearance.js` as a classic script (plan.md
    "Appearance")
  - in `index.html`, load it in `<head>` before styles and drop `data-skin`
  - write `src/app/appearance.ts`

  **Verify**: `pnpm --filter web test -- app/appearance` passes;
  `pnpm --filter web build && grep -c appearance.js apps/web/dist/index.html`
  is 1; the built `_headers` CSP is unchanged.
- [x] T016 [US1] Copy swap (FR-010–FR-012, author decision 2):
  - Write `docs/design/copy/en.json` from `mockups/redesign-2026-10/copy.json`
    with the plan.md edits (`onboarding.goalsSub`, the five `report.*` keys).
  - Add `apps/web/src/app/copy.ts` (`EnKey`, `t`, `useT`, `asEnKey`, the
    compile-time legacy check).
  - Replace every `useCopy`/`SkinContext`/`useSkin` use under
    `apps/web/src` with `useT`, and remove the skin control from Profile.
  - Fix the four changed placeholders at their call sites: `done.summary`,
    `onboarding.cap`, `tracks.cap`, `avatar.glyph`.
  - Add `no-restricted-imports` for `useCopy`, `SkinContext`, `useSkin`,
    `tokens` and `payoffTimeline` from `app` in `apps/web/eslint.config.js`.
    Done's two uses go through a temporary `// eslint-disable-next-line`
    that T052 removes.

  **Verify**: `pnpm --filter web typecheck && pnpm --filter web lint &&
  pnpm --filter web test` pass. `grep -rn "useCopy\|SkinContext" apps/web/src`
  is empty. Mobile and app suites are unchanged (`pnpm --filter mobile test`,
  `pnpm --filter app test`).
- [x] T017 [US3] Raw-value check (FR-025):
  - Test first: `apps/web/test/styles/rawValues.test.ts` runs the checker on
    fixture strings (one per rule in plan.md "Raw values", plus allowed
    cases: `0`, `1px`, `transparent`, a `@media` line with `900px`, and
    `style={{ '--x': … }}`).
  - Write `apps/web/scripts/check-raw-values.mjs`, and
    `apps/web/scripts/legacy.json` seeded with every current file that
    fails.
  - Chain `lint` = `eslint . && node scripts/check-raw-values.mjs`.
  - Delete `test/styles/literals.test.ts`, which this replaces.

  **Verify**: `pnpm --filter web lint` passes. A scratch
  `src/components/Scratch.tsx` with `#333`, `padding: 18px`, `300ms`,
  `ease-in` and `style={{ padding: 4 }}` gives exactly 5 findings with
  `file:line`, then is deleted.
- [x] T018 [US3] Copy check (FR-011): `apps/web/test/app/copy.test.ts` with
  the three assertions in plan.md "Copy", the reserved prefixes and list
  from FR-012, and `legacy.json`'s `copy` array for files not yet migrated.
  It also fails on any `{name}` left in rendered text, checked by rendering
  each screen state in T060's catalogue once it exists (until then, the
  screen tests' renders). **Verify**: `pnpm --filter web test -- app/copy`
  passes. Adding `<p>Hello</p>` to a migrated component fails it with the
  file and line (revert).
- [x] T019 [US6] Rewrite `docs/design/{README,states,motion,contrast}.md` for
  the new design, final values only (FR-056):
  - `states.md` rows per screen follow the boards, minus the ADR-0021
    exclusions.
  - `motion.md` lists `motion.duration` with its reduced value.
  - `contrast.md` holds T013's printed table.
  - `no-ai-look.md` stays.

  **Verify**: every `##` screen in `states.md` has a matching
  `src/kit/screens/<Screen>.states.tsx` name list once T060 lands (checked by
  `test/kit/catalogue.test.ts`); `grep -n "skin\|Terminal\|Plain"
  docs/design/{states,motion,contrast,README}.md` is empty.
  Recorded 2026-10-29: the grep is empty and every copy key `states.md`
  names exists in `en.json`; the catalogue half runs in T060's test.

### Lane D (components and kit)

- [x] T020 [US2] `/kit` scaffold (FR-021, author decision 8):
  - Mount the kit from `src/main.tsx` before boot, behind
    `import.meta.env.VITE_KIT === '1'` (plan.md "`/kit`").
  - Write `src/kit/route.tsx` with `KIT_MARKER`, Dark/Light frames and
    `?w=360`, and the `import.meta.glob` registry.
  - Write `apps/web/scripts/assert-no-kit.mjs`. `build` =
    `vite build && node scripts/assert-no-kit.mjs`, and `build:preview` =
    `VITE_KIT=1 vite build`. These script lines are in C's `package.json`;
    D hands the two lines to C, or C adds them on request.
  - Add `VITE_KIT: '1'` to `playwright.config.ts` `webServer.env` (lane F
    file, one line).

  Test first: `test/kit/catalogue.test.ts` loads the registry and asserts
  ≥ 1 entry. **Verify**: `VITE_KIT=1 pnpm --filter web dev` serves `/kit`
  with two frames. `pnpm --filter web build` passes, and the marker check
  prints `kit absent: 0 files`. `VITE_KIT=1 pnpm --filter web exec vite
  build` contains the marker (the check is not vacuous). Record both in
  plan.md Claims (the Vite dead-code row).
- [x] T021 [P] [US2] Base and primitives (FR-020, FR-022). Rewrite
  `src/styles/base.css`:
  - reset
  - type role classes from `--type-*`
  - the focus ring on `--color-focus`
  - `[data-layout="column"]` with `--column-card` or `--column-form`, and
    `--gutter-phone`
  - the reduced-motion swaps

  Components: `Button` (primary, secondary, destructive, quiet; rest,
  pressed, busy, disabled), `Field`, `SegmentedControl`, `Spinner`, `Row`,
  `Notice`, `BrandMark`, `Header` with `Avatar`, and `ProgressSegments`.
  Each has a `.kit.tsx` entry with every FR-020 state, and RTL tests in
  `test/components/`. Remove migrated files from `legacy.json`. Board:
  `1-system…` § Components. **Verify**: `pnpm --filter web test --
  components && pnpm --filter web lint` pass with these files out of
  `legacy.json`; `/kit` shows each state in both frames (screenshot in the
  task's commit message notes).

---

## Phase 2: P2 — card, day, core loop

### Lane D (card parts)

- [x] T022 [P] [US4] `OptionsInput` and `Option` (FR-020 option states),
  `Verdict` (Right with the `mark` swipe, Not quite with the `squiggle`,
  Counted as right), and `RevealInput` with `Reveal` grading (FR-034: only
  the answer on reveal; "I didn't" in ink with `card.selfFailNote`). Kit
  entries and tests. Board: `2-onboarding-cards.html` § Card · options,
  Card · reveal. **Verify**: `pnpm --filter web test -- components/{options,verdict,reveal}`
  passes; lint passes with the files out of `legacy.json`.
- [x] T023 [P] [US4] `CodeWell`, `OpenWide` and `Blank` (FR-033, FR-036):
  - no wrapping
  - sentinel-driven edge fades
  - `card.codeColumns` on output (no language) wider than the well
  - a `dialog` reader at the `wide` code size, closed by Escape and
    `action.close`
  - the in-place blank over a real `<input>`

  `TypedInput` and `Blocks` restyled on them, with the overrule pair side by
  side (FR-032 UI). Board: § Card · typed, including "Answering · the
  longest code block" and "Code opened wide · phone turned". **Verify**:
  RTL tests check that the input keeps focus and its name while the overlay
  shows the text. A kit state with the iostat block (199 columns, the
  bank's widest, `linux-L2-04-disk-io-tools-q08`) shows the column count.
  Lint passes.
- [x] T024 [P] [US4] `OrderSlots` (FR-035): numbered slots, ghosts, tap to
  return, Undo, per-slot marks with `card.shouldBe`, and keys `1`–`9` and
  `Backspace`. Board: § Card · order. **Verify**: `pnpm --filter web test --
  components/order` passes, including the keyboard cases ported from 012's
  `inputs.test.tsx`.
- [x] T025 [P] [US4] `Explanation`, `whyNot.ts` and `ReportSheet` (FR-030,
  FR-031, FR-057 UI), with `Sheet` and scrim. Test first: `whyNotFor` on
  three shapes — a letter-prefixed `ul` (the pick first, rest kept), a
  non-list `whyNot` (all in rest), and a missing pick. Then:
  - the clamp
  - sections only when open, and an empty section never rendered
  - the footer
  - `ReportSheet` states: empty, typing, busy, sent and error, with a
    1,000-character cap

  **Verify**: `pnpm --filter web test -- components/{explanation,whyNot,report}`
  passes; kit shows each state.
- [x] T026 [P] [US5] Day parts: `WeekCell` with the seven states (hatch for
  freeze, dotted for nothing due), `StreakNumber` (with and without the
  highlighter, plus `seal`/`tick` animation classes), `DoorCard` restyle
  (offer, invite empty/prefilled/error, sent; primary button, not
  highlighter), and `TrackRow` with `GoalChoice` and the cap message
  (`refuse` nudge). Board: `3-done…` § Done, § Tracks; `2-onboarding…`
  § Onboarding. **Verify**: tests and kit entries for every state; lint
  passes.
- [x] T027 [US2] Kit completeness: `test/kit/catalogue.test.ts` asserts every
  FR-020 part and named state has an entry (a typed list in the test, copied
  from FR-020). **Verify**: `pnpm --filter web test -- kit` passes. Removing
  one state from an entry fails it with the part and state named (revert).

### Lane B (core and day)

- [x] T030 [P] [US5] Learner day in core (FR-040):
  - Test first: `packages/core/scripts/learner-day.ts` writes
    `api/testdata/learner-day.json` from its own hand table, ≥ 40 rows over
    the six zones and the cases in plan.md "Fixture".
    `packages/core/test/day.test.ts` reads it.
  - Rewrite `packages/core/src/day.ts`: `DAY_START_HOUR`, `localDay` by
    `formatToParts`, the widened search, and `nextLocalMidnight` →
    `nextDayStart` with `index.ts:3`.
  - Run `packages/core/scripts/cohort.ts`'s calendar assertions; fix any
    that assumed midnight.

  **Verify**: `pnpm --filter core test` passes; `node --experimental-strip-types
  packages/core/scripts/learner-day.ts` regenerates an identical file
  (`git diff --exit-code api/testdata/learner-day.json`).
- [x] T031 [US5] Callers and shared tests (FR-040):
  - `packages/app/src/flows/done.ts:3,33` and `widget.ts:3,57` move to
    `nextDayStart`, and `reminder.ts:43` to `localDay`.
  - Move midnight-crossing instants to 04:xx with the same meaning in
    `packages/app/test/{done,widget,appView}*`,
    `packages/store/test/db.test.ts`, `apps/mobile/test/db.test.ts:129-137`
    and the comment at `apps/mobile/test/app.test.tsx:225`.
  - Edit spec.md SC-010 in place as plan.md "Conflicts found" item 4 says.

  **Verify**: `pnpm -r test` and `pnpm --filter mobile exec tsc --noEmit`
  pass; `git diff apps/mobile/test` changes only instants and that comment.
- [x] T032 [P] [US5] Go mirror (FR-040, SC-009):
  - Test first: `api/internal/day/day_test.go` reads
    `api/testdata/learner-day.json`.
  - Write `day.go` (`StartHour`, `LearnerDay`, `Start`).
  - Replace `server.go:182`, `metrics.go:214`, `metrics.go:233-234` and
    `push.go:34`.
  - Add `push.go:34` to spec.md FR-040's list (Conflicts found, item 2).

  Lane A owns `api/**`. This task is lane A's, scheduled here because of
  T030's fixture. **Verify**: `go -C api test ./...` passes, including
  `metrics_test.go` and `push_test.go` unchanged in expectation, or with
  instants moved as in T031.
- [x] T033 [P] [US4] Typed grading (FR-032): test cases first in
  `packages/core/test/grade.test.ts`: `"a b"` ↔ `a b`, `` `x` `` ↔ `x`,
  inner quotes kept, and mismatched quotes kept. Then change
  `packages/core/src/grade.ts:6`'s normaliser. **Verify**: `pnpm --filter
  core test -- grade` passes; `pnpm -r test` stays green.
- [x] T034 [P] [US5] Wording: replace "local midnight" with "the learner day
  turns (04:00 local)" in `specs/1-mvp/{001-daily-loop,004-streak-push,005-instrumentation,012-web-client}/spec.md`,
  final values only. **Verify**: `grep -rn "local midnight"
  specs/1-mvp/{001,004,005,012}-*/spec.md` is empty.

### Lane E (core-loop screens)

- [x] T050 [US5] Layout and router (FR-022, FR-028):
  - `Layout.tsx` uses `Header`, `BrandMark` and `ProgressSegments` with
    `data-anchor="header"`. Each screen root is wrapped in
    `[data-layout="column"]` with its group's column.
  - `App.tsx` uses `useAppearance`.
  - `/auth/callback` gets `loader: () => redirect('/')`, and
    `AuthCallback.tsx` is deleted (FR-050).
  - `app.css` keeps only layout. Everything else moves into components.

  **Verify**: `pnpm --filter web test -- app/router screens/semantics`
  passes; lint passes with `app/*` out of `legacy.json`.
- [x] T051 [US4] Session (FR-030–FR-037 composition, FR-057 wiring):
  - The screen uses T022–T025 parts, with `data-anchor="prompt"` and
    `data-anchor="primary-action"` on the action bar. Check, Next and
    Submit share one slot.
  - Write `src/ports/report.ts` (`postReport`; fetch mocked in tests).
  - Keep 012's keyboard map.

  Test first in `test/screens/session.test.tsx`: wrong pick shows Why not
  first; collapsed explanation; overrule and Undo until Next; the report
  sheet posts the four fields. **Verify**: `pnpm --filter web test --
  screens/session` passes; lint passes with the file out of `legacy.json`.
- [x] T052 [US5] Today, Done and NothingDue (FR-041, FR-043–FR-047, FR-054):
  - drop `payoffTimeline` and `tokens`, and the T016 disable line
  - `streakView.ts` `coveredSinceLastDone`
  - `done.next` at the 04:00 start
  - already done: no animation and no highlighter
  - restarted: lead lines, no door card
  - resume count

  Test first in `test/screens/done.test.tsx` and `today.test.tsx`, one case
  per FR. **Verify**: `pnpm --filter web test -- screens/{done,today,door}`
  passes; `grep -n "payoffTimeline\|tokens" apps/web/src/screens` is empty.
- [x] T053 [US5] Onboarding (FR-042, FR-058 copy): `TrackRow`, the cap
  message naming the tapped track above Continue, and the nudge unless
  reduced motion. **Verify**: `pnpm --filter web test -- screens/onboarding`
  passes, with a case that taps a fourth track and reads `onboarding.cap`
  filled with that track's name.

### Lane F (e2e and review, P1 and P2 parts)

- [x] T060 [US3] Screen-state catalogue `apps/web/src/kit/screens/*.states.tsx`
  for Onboarding, Session (each input, each state, plus the Appendix A cards
  of `mockups/redesign-2026-10/BRIEF.md` as a fixture bundle), Today, Done
  and NothingDue. Fake ports per plan.md `/kit`, transitions declared per
  state, and `/kit/screen/index.json`. **Verify**: `pnpm --filter web test
  -- kit` passes with the catalogue check for these screens. Each listed
  state renders at `/kit/screen/<s>/<state>` (a Vitest render loop).
- [x] T061 [US3] Reviewer script `apps/web/review/run.mjs` and
  `pnpm --filter web review` (FR-027, FR-028), steps 1–7 of plan.md
  "Reviewer session". Ignore `specs/1-mvp/014-redesign/review/*/shots/` in
  `specs/1-mvp/014-redesign/review/.gitignore`. Edit spec.md FR-027 and
  SC-006 in place with the anchor sentence (Conflicts found, item 3).
  **Verify**: against a `VITE_KIT=1 vite build` served by `vite preview`
  (the dev server injects styles and fonts by script, so its layout shift
  is not the product's), it writes
  `review/<date>/report.md` with CLS, anchor and sibling tables for every
  catalogued state. A scratch CSS change that moves the primary action on
  verdict makes it exit 1 and name the state (revert). Record the first
  measured worst CLS in plan.md Claims.
- [x] T062 [P] [US3] `e2e/reduced-motion.spec.ts` (FR-026, SC-005): with
  `reducedMotion: 'reduce'`, every element on `/kit` and `/kit?w=360` has no
  running transform animation, and every `transition-duration` of a
  transitioned property and `animation-duration` of a named animation is
  ≤ 120 ms. **Verify**: `pnpm --filter web exec playwright test
  reduced-motion` passes. Each reduced swap has two layers (the token's
  reduced duration in `tokens.css` and the `base.css` or component swap), so
  removing one layer alone still passes; removing both for the spinner fails
  it with every spinner named by entry, state and appearance (revert).
- [x] T063 [P] [US5] `e2e/goals.spec.ts` (FR-058, SC-014), on the local API
  with the draft bundle:
  - Onboard on `go` three times with fresh contexts (Learn, Refresh,
    Polish). Read day 0's session card ids through `__ss_debug`, and look
    each up in the bundle. Assert level ≥ the goal's start and that the
    intent admits the goal.
  - Then change the goal on Tracks, move the clock past 04:00, and assert
    the next day's new cards follow the new goal.

  **Verify**: `pnpm --filter web e2e -- goals` passes; the case count per
  goal is printed and is ≥ 1.
- [x] T064 [P] [US5] `e2e/learner-day.spec.ts` (US5 AS1, AS2):
  - At 00:30 on 2026-11-11 in Europe/Berlin, finishing the session records
    learner day 2026-11-10, and `done.next` shows 04:00.
  - At 03:59 Done still shows; at 04:00 a new session is built.

  **Verify**: `pnpm --filter web e2e -- learner-day` passes.

---

## Phase 3: P3 — around the loop, the report endpoint, the final gate

### Lane A (API)

- [x] T040 [P] [US6] Contract and governance:
  - Copy [contracts/problem-api.md](./contracts/problem-api.md)'s route and
    the `last_day` field into `specs/1-mvp/003-api-sync/contracts/api.md`.
  - Amend `.specify/memory/constitution.md` principle II with "and
    problem-report capture" (PATCH 2.0.1, Last Amended 2026-10-29, citing
    spec decision 8).

  **Verify**: `grep -n "problem-report" .specify/memory/constitution.md`
  and `grep -n "/v1/report" specs/1-mvp/003-api-sync/contracts/api.md` each
  print one line.
- [x] T041 [P] [US6] `api/internal/mail`: `Sender` interface,
  `smtpSender` (`net/smtp`, STARTTLS, PLAIN, 5 s dial and command
  deadline), and `offSender` (logs). Add the config fields in
  `internal/config/config.go`. Test first: `mail_test.go` against an
  in-process fake SMTP listener on `127.0.0.1:0` that records the DATA.
  Assert subject, recipients and body, and that a 5xx from the fake returns
  an error. **Verify**: `go -C api test ./internal/mail/... ./internal/config/...`
  passes.
- [x] T042 [US6] `POST /v1/report` (FR-057, SC-013):
  - Find the stem's path in `question.doc` from `content/SCHEMA.md` and one
    `ss-pg` row, and record it in plan.md Claims.
  - Migration `00007_problem_report.sql`, `db/queries/problem.sql`,
    `sqlc generate`.
  - `internal/httpapi/problem.go` with the limiter, optional auth, insert
    then mail, and `MarkProblemEmailed`. Route in `server.go`.

  Test first in `problem_test.go` (testcontainers, as the other handler
  tests):
  - anonymous 202 with one row and one `Send` (fake sender) whose body has
    the card id, track and note, and no install id
  - signed-in 202 with `learner_id` set
  - expired token 202, anonymous
  - unknown card 422
  - a note of 1,001 characters gives 400
  - the 11th call gives 429
  - a failing sender keeps the row with `emailed_at` null, and still 202

  **Verify**: `go -C api test ./internal/httpapi/ -run Report` passes;
  `go -C api test ./...` stays green.
- [x] T043 [P] [US6] `summary.last_day` on `PUT /v1/me` (FR-051): the
  `LearnerLastDay` query, `putMe`, and `me_test.go` cases (none → null,
  reviews → latest `local_day`). **Verify**: `go -C api test
  ./internal/httpapi/ -run Me` passes.

### Lane B (store and flows for P3)

- [x] T035 [P] [US6] Keep which data (FR-051): add `lastDay` to `localSummary()`
  in `packages/store/src/db.ts`, to `Side` in
  `packages/app/src/flows/keepWhich.ts`, and to `last_day?` in
  `packages/app/src/ports.ts` `Me.summary`. Tests in
  `packages/store/test/db.test.ts` and `packages/app/test/keepWhich*`.
  **Verify**: `pnpm -r test` and `pnpm --filter mobile exec tsc --noEmit`
  pass.

### Lane E (around the loop)

- [x] T054 [US6] Profile and Tracks (FR-005, FR-043, FR-053, FR-055):
  - Profile: Appearance `SegmentedControl` via `useAppearance`, streak line
    with no restart count, week row of `WeekCell`s, no reminder row.
  - Tracks: `tracks.kept` after removal.

  **Verify**: `pnpm --filter web test -- screens/{profile,tracks}` passes,
  with a case that picks Light and asserts `data-appearance="light"` and
  `kv.appearance`.
- [x] T055 [US6] SignIn, KeepWhich and Account (FR-050, FR-051):
  - SignIn: email and code only.
  - KeepWhich: per-side days, tracks and last used (after T035 and T043),
    and the one-line `keep.oneEmptyWeb` confirmation.
  - Account: restyled.

  **Verify**: `pnpm --filter web test -- screens/{signin,keepWhich,account}`
  passes; `grep -rn "signin.apple\|signin.google" apps/web/src/screens` is
  empty.
- [x] T056 [US6] Work email timing (FR-052):
  - Edit 006 spec Decision 7 and the 006 plan route note in place first.
  - `src/app/signIn.ts:18` stops routing to `/work-email`.
  - Done shows the step once on the first Done after sign-in, prefilled
    unless the domain is free-mail.

  **Verify**: `pnpm --filter web test -- screens/{workEmail,done,signin}`
  passes, with cases for sign-in then no redirect, first Done then prompt,
  second Done then none, and a free-mail domain left unprefilled.
- [x] T057 [US6] Door card on Done (FR-054), content notices and the browser
  guard (FR-055, `5-web-only…` § Web only minus the exclusions), restyled
  from components. **Verify**: `pnpm --filter web test --
  screens/{door,notices}` passes; every file under `src/screens` is out of
  both `legacy.json` arrays.
- [x] T058 [US6] Remove the empty `legacy.json` arrays' consumers. Once both
  arrays are empty, delete the file and the skip logic. **Verify**: `pnpm
  --filter web lint && pnpm --filter web test` pass with no skip list
  (SC-001, SC-004).

### Lane F (P3 parts)

- [x] T065 [US6] Catalogue the P3 screens in `src/kit/screens/`: Profile,
  Tracks, SignIn, KeepWhich, Account, WorkEmail, door card states,
  ContentNotice and Guard. Then:
  - Rewrite `e2e/restore-skin.spec.ts` as `e2e/appearance.spec.ts`: OS
    switch with the tab open, Profile override, reload, and `kv` winning
    over `localStorage`.
  - Update `e2e/screenshots.spec.ts` for appearances.

  **Verify**: `pnpm --filter web test -- kit` (catalogue complete against
  `docs/design/states.md`) and `pnpm --filter web e2e` pass.
- [ ] T066 [US4] `e2e/next-in-reach.spec.ts` (FR-031, SC-011): at 360×800,
  for every Appendix A screen state with the explanation collapsed, the
  primary action's rect bottom is ≤ 800. Then run the full reviewer on a
  `VITE_KIT=1` build under `vite preview`, and on the Preview once T002 is
  done (`--base https://<preview-origin>`). **Verify**: `pnpm --filter web
  e2e next-in-reach` passes; `pnpm --filter web review` exits 0, and its
  `report.md` is committed.

---

## Final

- [ ] T070 Walk every FR-001…FR-058, SC-001…SC-014 and every acceptance
  scenario in spec.md against the code and the last `report.md`. Confirm
  the in-place spec edits named by T031, T032, T020 and T061 landed. Run
  `pnpm -r test`, `pnpm --filter web lint`, `pnpm --filter web typecheck`,
  `pnpm --filter web e2e` and `go -C api test ./...`. **Verify**: every row
  is marked met (with the evidence) or open (with the owning task); the
  suites are green.
- [ ] T071 **User-owned.** Read the last `review/<date>/report.md` and its
  shots, and replace `owner sign-off: pending` with `pass` or a list of
  fixes (SC-012). **Verify**: the line reads `pass`, committed.
- [ ] T072 **User-owned.** After T001 and T042, report a card from the
  Preview, and confirm the email arrives with no install id in it (SC-013,
  live half). **Verify**: date and card id recorded here.

---

## Dependencies

- T010 → T011 → T012 → (T013, T015, T021, T022–T026). T012 and T016 gate
  lanes D and E.
- T016 → T017, T018 (the checks start with the post-swap tree), and before
  any lane D or E task.
- T020 → every `.kit.tsx` entry being visible; T021 → T022–T026 (they use
  the primitives).
- T030 → T031, T032; T030 → T064.
- T022–T025 → T051; T026 → T052, T053; T021 → T050.
- T060 → T061 → T066; T020 → T062; T051 → T063.
- T035, T043 → T055; T041 → T042; T042 → T072.
- T057 and every D/E migration → T058 → T070.
- T001 → T072; T002 → T066's Preview run.

## Parallel lanes

From the start: **A** (T040, T041, then T042, T043), **B** (T030, T033,
T034, then T031, T032, T035) and **C** (T010–T019). **D** starts after T012
and T016, with T021–T026 in parallel by file. **E** starts per screen as
its parts land. **F** builds T060–T062 as soon as the kit exists, and T063
and T064 once Session and the day change land.
