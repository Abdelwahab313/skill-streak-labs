# Feature Specification: Shared Layer

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-29

**Status**: Approved 2026-09-29 (the owner pre-approved the spec, plan and
tasks chain in writing on 2026-09-29)

**Input**: `specs/1-mvp/stage.md` candidate feature 011: "the headless package
that mobile and web share (ADR-0012), the two-step Check input (001 FR-015),
the Plain skin and its toggle, and the written design guide under
`docs/design/`." Decision record:
[ADR-0012](../../../docs/adr/0012-headless-shared-layer-dom-renderer.md).

Terms (learner, skill, track, goal, skin, client, install, daily session, daily
session done) follow [`CONTEXT.md`](../../../CONTEXT.md).

This feature moves the brain of the app out of the React Native screens into a
package that has no renderer, so that the web client (012) and the mobile app
run the same flows. It also lands two learner-visible changes that were decided
on 2026-09-29 and are cheaper to build once on the shared layer than twice: the
two-step Check input (001 FR-015) and the Plain skin with its toggle. Finally it
writes the design decisions that today live only in `mockups/` down as data, so
the two renderers cannot drift.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Answer with Check, change your mind first (Priority: P1)

A learner taps an option, sees it selected, taps another one, and only when
they tap **Check** is the answer graded and the verdict shown, inline, under the
options. On an order card they place the steps one by one, undo a step, and
Check becomes available only when every step is placed. Nothing is graded or
stored before Check. On a keyboard (web, later) `1`–`4` select and `Enter`
checks.

**Why this priority**: it is the one visible change to the daily loop and the
first thing every learner does. The 2026-09-29 decision replaced tap-commits
because a mis-tap on a phone graded a card the learner never meant to answer.

**Independent Test**: on the Android AVD, open a session, tap option A, tap
option C, kill the app, relaunch: the same card is on screen with nothing
selected and no verdict. Tap C, tap Check: the verdict appears inline; the dot
turns green or red. On an order card, place all but one step: Check is disabled;
place the last step: Check is enabled.

**Acceptance Scenarios**:

1. **Given** an option card with nothing selected, **When** the learner looks at
   the Check button, **Then** it is disabled, and tapping it does nothing.
2. **Given** an option card, **When** the learner taps option A and then option
   C, **Then** C is shown selected, A is not, and no verdict is shown.
3. **Given** option C is selected, **When** the learner taps Check, **Then** the
   verdict appears inline below the options with no perceptible delay (001
   FR-007, SC-003), the review is stored (001 FR-008), the options can no longer
   be changed, and the button now reads "next".
4. **Given** an order card with 5 steps and 4 placed, **When** the learner looks
   at Check, **Then** it is disabled; **When** they place the 5th, **Then** it is
   enabled; **When** they tap undo, **Then** it is disabled again.
5. **Given** a selection made but not checked, **When** the app is killed and
   relaunched, **Then** the same card shows with nothing selected, no review
   exists for it, and the verdict dots are unchanged.
6. **Given** the keyboard mapping exposed by the flow, **When** it receives
   `"2"` then `"Enter"` on an option card, **Then** the flow state is: option B
   selected, then checked with B as the response.

---

### User Story 2 - One brain, two bodies (Priority: P1)

A builder (the 012 web agent, or a future maintainer) reads one package,
`packages/app`, to learn what every screen does: which state it holds, which
events it accepts, which ports it needs, and which screen the app should show
next. The mobile app renders those flows with React Native; nothing about the
daily loop, onboarding, tracks, sign-in or done summary is decided in a screen
file. The package cannot import a renderer, and a lint run proves it.

**Why this priority**: 012 cannot start until this exists (ADR-0012,
Consequences), and every feature after 011 (006, 007's app rows, 009) lands on
the shared layer once instead of twice (stage.md candidate 11).

**Independent Test**: `pnpm --filter app lint`, `pnpm --filter app test` and
`pnpm --filter app exec tsc --noEmit` all exit 0 on a machine with no Android
SDK and no browser; then every mobile suite and the four Maestro flows pass
unchanged in outcome (001 SC-004 20/20 kills, 002 onboarding kill, 005 answer
session).

**Acceptance Scenarios**:

1. **Given** `packages/app/src`, **When** any file imports `react-native`,
   `react-native/*`, `expo*`, `react-dom`, `react-dom/*`, or reads `window`,
   `document`, `navigator`, `localStorage` or `fetch`, **Then** `pnpm --filter
   app lint` exits non-zero naming the file and the import.
2. **Given** the flow tests in `packages/app/test`, **When** they run, **Then**
   they pass with no React Native and no DOM screen rendered, in under 10 s of
   wall time on the dev Mac.
3. **Given** the migrated mobile app, **When** the existing mobile test suites
   run, **Then** every case passes with only the changes this spec names
   (two-step Check, skin, privacy row), and `render-all` still renders all 4,417
   cards.
4. **Given** the migrated mobile app on the AVD, **When**
   `apps/mobile/e2e/kill-mid-session.yaml` runs, **Then** 20 of 20 kills resume
   at the first unanswered card (001 SC-004 unchanged).
5. **Given** a screen-picking question (onboarding needed? today's session,
   done, nothing due, sign-in prompt due?), **When** a client asks the package,
   **Then** it gets the answer from a pure function that takes state and returns
   a screen name, and the client alone decides how to get there (ADR-0012:
   navigation is not shared).

---

### User Story 3 - Choose the Plain skin (Priority: P2)

A learner who does not live in a terminal opens Profile, switches the skin to
Plain, and from then on sees "correct" and "incorrect" instead of "pass" and
"fail", "Done" instead of `✔ exit 0`, and sans-serif labels instead of mono.
Every screen behaves exactly as before: the same cards, the same Check, the
same summary. The choice survives a relaunch and is per install.

**Why this priority**: `CONTEXT.md` defines Skin and stage.md assigns it to
011; it is the proof that the terminal grammar is a dressing over neutral
mechanics (design memory 2026-09-21), and it broadens the beta cohort beyond
terminal-culture engineers without touching the loop.

**Independent Test**: on the AVD, switch to Plain in Profile, kill and relaunch,
answer a card wrongly: the verdict reads "incorrect"; finish the session: the
summary reads "Done" with "time" and "accuracy" labels. Switch back to Terminal:
the same reads "fail" and `✔ exit 0`.

**Acceptance Scenarios**:

1. **Given** a fresh install, **When** any screen renders, **Then** it uses the
   Terminal skin (default).
2. **Given** Profile, **When** the learner selects Plain, **Then** every word,
   glyph and label font that the copy map defines changes at once, on the
   current screen and on every later screen, and nothing else changes: the
   same session, index, verdicts, selection and dots.
3. **Given** Plain selected, **When** the app is killed and relaunched, **Then**
   Plain is still active.
4. **Given** the skin is switched in the middle of a session with a verdict on
   screen, **When** the screen re-renders, **Then** the verdict line re-labels
   (`fail` becomes `incorrect`), the stored review is unchanged, and the card
   stays checked.
5. **Given** the flow reducers and screen-picking functions in `packages/app`,
   **When** their inputs are inspected, **Then** none of them takes the skin as
   an input (the skin reaches only copy and token lookups), which is what
   `CONTEXT.md` "never what a screen does or when" means in code.

---

### User Story 4 - Design decisions as data (Priority: P2)

A builder starting the web renderer (012) opens `docs/design/` and finds the
tokens, the type scale, the spacing steps, the motion numbers, both skins' copy
maps, the state of every screen in every situation, the contrast rule and the
list of looks the product must never have. They generate CSS variables from
`tokens.json` and build the same screens without opening a mockup.

**Why this priority**: ADR-0012 makes it a precondition of 012 ("must be
written as data before the web renderer starts, or the two bodies drift").
Without it the web client would be designed from screenshots.

**Independent Test**: a reader with only `docs/design/` and `packages/app`
answers, for each of the 9 screens, what shows while loading, when empty, on
error, offline and when done, and which hex value, font and size every text
role uses, without opening `mockups/` or `apps/mobile/`.

**Acceptance Scenarios**:

1. **Given** `docs/design/tokens.json`, **When** the mobile theme is built from
   it, **Then** every colour, font, radius, ring width and duration the mobile
   app uses comes from that file, and `apps/mobile/src/theme.ts` holds no
   literal hex value.
2. **Given** `docs/design/tokens.json`, **When** each readable-text colour is
   checked against the canvas and the surface, **Then** every one reaches at
   least 4.5:1, and the one colour that does not (`#5C616B`) is listed as
   allowed only for borders, hairline glyphs and disabled glyphs, never for
   readable text.
3. **Given** `docs/design/states.md`, **When** a screen and a state are looked
   up (9 screens × loading, empty, error, offline, busy, done, disabled),
   **Then** the cell names what shows or says "n/a" with the reason; no cell is
   blank.
4. **Given** `docs/design/copy/terminal.json` and `copy/plain.json`, **When**
   their keys are compared, **Then** they are identical sets, and the package's
   `CopyMap` type is derived from them so a missing key fails `tsc`.
5. **Given** `docs/design/motion.md`, **When** a builder needs a duration,
   **Then** every one is a number in `tokens.json` (`instant` 0 ms, transitions
   120–180 ms with 150 ms as the value in use, payoff 1,200 ms, type-on 30
   ms per character) and the two known mockup violations (300 ms sheet slide,
   150 ms verdict-reveal transition) are recorded as removed.

---

### User Story 5 - Read the privacy policy from the app (Priority: P3)

A learner opens Profile and taps "privacy"; the site's privacy page opens in
the browser. Inherited from `007-static-site/tasks.md` T018: 007 owns the site
and the URL, 011 owns the Profile screen edit.

**Why this priority**: both app stores require the privacy link inside the app
(007 spec, Claims). It is one row and one constant.

**Independent Test**: on the AVD dev build, tap the row: the browser opens
(any page; the domain need not resolve yet).

**Acceptance Scenarios**:

1. **Given** Profile, **When** the learner taps the `privacy` row, **Then** the
   client opens `SITE_URL + '/privacy'` in the system browser, where `SITE_URL`
   comes from `apps/mobile/src/config.ts` (placeholder
   `https://skillstreak.invalid` until 007 T001 replaces it).

---

### Edge Cases

- **Skin switch mid-session.** The skin is read from the storage port on each
  render of the copy hook; switching it re-renders every mounted screen with the
  other copy map. Flow state (index, selection, verdicts, `answered`) is untouched
  because no flow reads the skin (US3 AS5). A verdict on screen re-labels; the
  review row is not rewritten.
- **Check with nothing selected.** The Check event is a no-op in the reducer
  when there is no complete response (no option, or an incomplete order), and
  the client renders the button disabled. Both hold, so a client that forgets
  the disabled state still cannot grade an empty answer.
- **Order input partial.** Placed steps are flow state; Check is available only
  when `placed.length === steps.length`. Undo removes the last placed step. The
  seeded shuffle (001 T017) stays a pure function in the package so a resumed
  card shows the same order.
- **App killed between select and Check.** Selection is memory only (001
  FR-015: nothing stored before Check). On relaunch the card shows with no
  selection, and 001 US4's resume rule (first card with no review) is unchanged.
- **Double Check.** The second Check event on a checked card is a no-op, and
  `storage.answer` still refuses a duplicate review (001 edge case "double
  submit"). Two guards, so a double tap on a slow device stores one review.
- **Low-contrast tokens.** `#5C616B` (`--text-3` in the mockups) fails 4.5:1 on
  every surface (3.28:1 on the canvas, 3.10:1 on the surface; computed
  2026-09-29 with the WCAG formula, matching 007's finding of about 3.2:1). It
  stays in `tokens.json` as `textDim` with an `allowedFor` list, and a test in
  `packages/app` fails if any token named `text*` other than `textDim` drops
  below 4.5:1 on the canvas or the surface. Readable text in the current mobile
  app uses `textMuted` (`#8A8F98`, 6.28:1 on the canvas) or brighter, so no
  screen changes.
- **Typed and reveal cards.** They are already two-step (type then submit;
  reveal then self-grade). Their flow states are the same shape as options and
  order (`selecting` → `checked`), and "submit" is relabelled "check" so every
  card has one confirm word. The self-grade tap on a reveal card is its Check.
- **Keyboard keys on a card that cannot use them.** `1`–`4` on a typed card,
  or `5` on a 4-option card, are ignored by the mapping; `Enter` on a checked
  card means next.
- **Skin after account deletion.** `wipeLocal` keeps only `install_id` in `kv`
  (`apps/mobile/src/db.ts:500-505`), so the skin resets to Terminal with the
  rest of the local data. Accepted: the skin is per install and deletion makes a
  fresh install.
- **Skin and analytics.** No event is captured for a skin change; 005 FR-017
  allows exactly two events and 011 adds none.
- **Reduced motion.** Motion numbers are data; whether to play the payoff stays
  a renderer decision (`useReducedMotion` on mobile, `prefers-reduced-motion`
  on web). The package exposes the payoff timeline as numbers only.
- **Mobile Profile grows.** The skin row and the privacy row join `tracks` and
  `account`. 004 (reminder time) is not yet specified and adds its own row
  later, on the migrated screen.

## Requirements *(mandatory)*

### Functional Requirements

**The package**

- **FR-001**: A workspace package `packages/app` (name `app`) MUST hold, for
  every learner-facing flow, the state, the events, the decisions and the port
  calls: session (answering, Check, next, overrule, resume), onboarding, tracks
  settings, done summary, app view state (today's session, day change on
  foreground, onboarding gate, nothing due), sign-in (methods, email code
  steps, after-sign-in decision), keep-which, account (sign out, delete), and
  skin. FSRS, grading and session building stay in `core` (constitution I).
- **FR-002**: `packages/app/src` MUST NOT import `react-native`,
  `react-native/*`, any `expo*` or `@react-native*` package, `react-dom`,
  `react-dom/*`, `posthog-react-native` or `@supabase/*`, and MUST NOT use the
  globals `window`, `document`, `navigator`, `localStorage`, `sessionStorage`
  or `fetch`. A lint command enforces both lists, and the package's TypeScript
  config excludes the DOM library so DOM types do not type-check either.
- **FR-003**: Every flow is a pure reducer (`(state, event) => state`) with
  selectors, wrapped by a thin React hook that wires the reducer to the ports.
  Reducers and decision functions are tested with no renderer of any kind;
  hooks are tested with `renderHook` and no screen.
- **FR-004**: The package MUST define these ports as TypeScript interfaces and
  take them as arguments; it MUST NOT implement any of them: `StoragePort`
  (the learner database: the `apps/mobile/src/db.ts` read and write surface
  the flows use), `AuthPort` (the `auth.ts` surface plus the list of sign-in
  methods the client offers), `NetworkPort` (the `sync.ts` surface: `syncNow`,
  `getSyncStatus`, `putMe`, `restore`, `deleteData`, `deleteAccount`,
  `noteTimeZone`, and reachability changes), `LifecyclePort` (foreground
  events), `ClockPort` (`now()`, `timeZone()`), `AnalyticsPort`
  (`captureInstallLinked`, `flushAnalytics`, `dropQueuedEvents`).
- **FR-005**: The package MUST export the screen-picking decisions as pure
  functions: which day screen to show (onboarding, session, done, nothing due),
  whether the sign-in prompt is due (003 FR-002), and what to do after a
  sign-in (`upload`, `restore`, `keep_which`; today
  `apps/mobile/src/sync.ts:193-198`). Clients own navigation: which screen is
  mounted, and how the learner moves between profile, tracks, account and the
  day screen (ADR-0012).
- **FR-006**: The package MUST abstract at the feature-behaviour level only: a
  hook per flow and per input mode, never a shared Button, Text or View
  (ADR-0012, Consequences).

**Two-step Check (001 FR-015, FR-016, FR-007)**

- **FR-007**: For option and order cards the flow MUST hold a selection that
  the learner can change, and grade and store only on the Check event. Check
  is a no-op unless the response is complete (an option chosen; every step
  placed). Typed cards check on submit of non-empty text; reveal cards check
  on the self-grade tap.
- **FR-008**: The flow MUST expose a keyboard mapping as a pure function from
  a key name to a flow event: digits `1`–`4`, and the letters on the options'
  badges in either case (019 US1), select option A–D (digits `1`–`6`
  place the step shown at that position on an order card), `Enter` is Check
  when checkable and next when checked, `Backspace` is undo on an order card,
  anything else is ignored. Binding keys to DOM events is 012's; mobile does
  not bind them.
- **FR-009**: After Check the verdict and explanation MUST render inline below
  the input in the same scrolling content on every client; no sheet, no
  overlay, no slide (001 FR-007). The verdict state change is instant; the
  option rows change state instantly too.
- **FR-010**: Every button MUST be a 1 px hairline ring with a mono label
  (Plain: sans label); the primary action of a screen (Check, next, continue,
  confirm, sign in) uses the accent colour for ring and label; disabled buttons
  use the hairline ring and `textMuted` label; no filled buttons anywhere
  (001 FR-016).
- **FR-011**: Option rows MUST show these states: idle (hairline ring),
  selected (accent ring and `accentTint` fill), and after Check on a fail: the
  chosen row (error ring and `errorTint`), the correct row (accent ring and
  `accentTint`), other rows dimmed to `textMuted`; on a pass the chosen row is
  the correct row. Order rows show placed steps with their rank number.

**Skin**

- **FR-012**: Two skins exist, Terminal and Plain, defined as data: a copy map
  (every learner-facing word and glyph the shared screens use) and a label
  font role (`mono` for Terminal, `sans` for Plain). Both skins use the same
  palette in 011 (`CONTEXT.md` allows colours to differ; no Plain palette is
  designed yet). The two copy maps MUST have identical key sets.
- **FR-013**: The skin is chosen in Profile with a two-way control, stored per
  install through the storage port under the key `skin`, defaults to
  `terminal` when unset, and is read on every render of the copy hook so a
  change applies at once.
- **FR-014**: No flow reducer, selector or screen-picking function takes the
  skin as an input. The skin reaches only the copy map lookup and the label
  font token.

**Design guide (`docs/design/`)**

- **FR-015**: `docs/design/tokens.json` MUST be the single source of colours,
  font families and weights, the type scale, spacing steps, radii, ring width,
  motion durations and the contrast rule, and `packages/app` MUST import it
  (not copy it). `apps/mobile/src/theme.ts` MUST derive from it and hold no
  literal value that the file defines. 012 generates CSS variables from the
  same file.
- **FR-016**: `docs/design/` MUST also hold: `states.md` (every shared screen
  × state: loading, empty, error, offline, busy, done, disabled; each cell
  filled or "n/a" with a reason), `motion.md` (the grammar as numbers and the
  list of where each is used), `copy/terminal.json` and `copy/plain.json`,
  `contrast.md` (the 4.5:1 rule, the computed ratios of every text token on
  the canvas and the surface, and the `textDim` exception), and `no-ai-look.md`
  (the banned tells, verbatim from the design memory and 007 FR-004).
- **FR-017**: `mockups/quiz.html`, `quiz-spanish.html`, `home.html`,
  `onboarding.html`, `goal.html`, `skill.html` and `landing.html` MUST be
  updated to the decisions in FR-009, FR-010 and FR-011: ring CTAs, inline
  verdict block, no sheet, no 300 ms slide, no 150 ms transition on the option
  reveal classes. `settings.html`'s preview MUST drop the points cell (points
  are a 001 non-goal). `index.html` captions follow.

**Mobile migration**

- **FR-018**: Every mobile screen MUST keep React Native rendering and take its
  state and events from the package's hooks; the mobile view-state machine in
  `App.tsx` (`view`, `signinFrom`) stays in the client. `db.ts`, `auth.ts`,
  `sync.ts` and `analytics.ts` become the port implementations and MUST
  satisfy the port interfaces by type.
- **FR-019**: Every `testID` the Maestro flows use (`card`, `option-<L>`,
  `step-<L>`, `typed`, `reveal`, `pass`, `fail`, `next`, `dot-<i>`, `submit`,
  `undo`, `track-<slug>`, `continue`, `goal-<g>`, `confirm`, `signin-not-now`,
  `seal`, `nothing-due`, `avatar`, `profile-*`) MUST survive, plus a new
  `check` id; the flows in `apps/mobile/e2e/` MUST be updated for the Check
  step and pass on the AVD.
- **FR-020**: `apps/mobile/src/screens/Profile.tsx` MUST gain a `privacy` row
  (`testID="profile-privacy"`) that opens `SITE_URL + '/privacy'` with
  `Linking.openURL`, with `SITE_URL` exported from `apps/mobile/src/config.ts`
  (007 T018 wording).

### Key Entities

- **Flow**: one learner-facing behaviour (session, onboarding, tracks, done,
  app view, sign-in, keep-which, account, skin) as a reducer, its state type,
  its event type, selectors and one hook.
- **Port**: an interface the flows call and a client implements (storage,
  auth, network, lifecycle, clock, analytics).
- **Screen decision**: a pure function from flow state to a screen name that
  a client maps to its own navigation.
- **Token**: one named design value in `tokens.json` (colour, font, size,
  spacing, radius, duration, contrast rule).
- **Skin**: a copy map plus a label font role; `terminal` or `plain`; stored
  per install under `kv.skin`.
- **Copy map**: the set of learner-facing strings and glyphs keyed by a fixed
  key list; one file per skin.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `packages/app` has zero imports of `react-native`, `react-dom`,
  `expo*` and zero uses of DOM globals, verified by `pnpm --filter app lint`
  exiting 0, by `pnpm --filter app exec tsc --noEmit` exiting 0 with `lib`
  lacking `DOM`, and by a deliberate `import 'react-native'` making the lint
  exit non-zero.
- **SC-002**: `pnpm --filter app test` passes with no React Native and no DOM
  screen rendered, in under 10 s of wall time on the dev Mac (M-series; number
  recorded in plan.md Claims).
- **SC-003**: After the migration every mobile suite passes
  (`pnpm --filter mobile test`, `render-all` 4,417 cards) and
  `maestro test apps/mobile/e2e/kill-mid-session.yaml` passes 20 of 20 on the
  AVD (001 SC-004 regression guard).
- **SC-004**: Nothing is stored before Check: an automated case selects an
  option and unmounts without Check and asserts `storage.answer` was not
  called; a Maestro case selects, kills, relaunches and asserts the same card
  with no selection and the same current dot.
- **SC-005**: Every `tokens.json` colour named `text*` except `textDim` reaches
  at least 4.5:1 on the canvas and the surface, asserted by a test; the
  computed ratios are recorded in `docs/design/contrast.md`.
- **SC-006**: The skin changes no behaviour: a test runs the session, onboarding
  and tracks reducers through the same event script under both skins and
  asserts identical state; a static check confirms the `Skin` type is not
  referenced under `packages/app/src/flows/`.
- **SC-007**: Verdict latency does not regress: `verdict_ms` medians over 20
  answers on the AVD, before and after the migration on the same build type,
  differ by at most 20 ms.
- **SC-008**: Mockups match the decisions: `grep -c "background:var(--accent)"`
  on `.btn-cta` rules is 0 in every listed mockup, and `grep -c 'class="sheet'`
  is 0 in `quiz.html` and `quiz-spanish.html`.
- **SC-009**: `docs/design/states.md` has a filled cell for every screen ×
  state (9 screens × 7 states = 63 cells, none blank), checked in the final
  task.

## Non-goals

- The web renderer, its router, keyboard binding, CSS generation and port
  implementations (012, ADR-0011).
- The API's per-track bundle endpoint and the client bundle cache (012,
  ADR-0013). The package takes a `Bundle` as input; how it is loaded is the
  client's.
- Moving the sync engine (`apps/mobile/src/sync.ts` batching and back-off) into
  the package. It stays a mobile port implementation behind `NetworkPort`; 012
  decides whether to lift it.
- New formats, the widget, streak and push (004), payer signals (006).
- A Plain palette or a light mode. Plain in 011 changes words, glyphs and the
  label font only.
- Syncing the skin between installs.
- A shared Button, Text or View component (ADR-0012).

## Assumptions

- **The mobile app already behaves as the flows will.** Assumed: the migration
  is a refactor plus the three named changes; the mobile suites are the
  regression net (SC-003).
- **Metro resolves a JSON file under `docs/` imported from `packages/app`.**
  Assumed from the fact that Metro already resolves `packages/core/src` through
  the `core` workspace link (`apps/mobile/package.json:8`, `packages/core/package.json:6`),
  so the watch scope covers the repository root. Checked by the first on-device
  run; the fallback is a copy step with a test asserting equality.
- **`renderHook` under jsdom counts as "no renderer".** Assumed reading of
  ADR-0012 "tested once, without a renderer": no React Native and no DOM
  screen is rendered; jsdom is a test-only dependency and never an import in
  `src/`.
- **The same 150 ms transition value serves both clients.** Assumed; the
  grammar allows 120–180 ms.
- **Learners accept an extra tap per card.** Assumed; the owner decided it on
  2026-09-29; 001 SC-001's 5-minute median is re-measured by 001 T036 on the
  new input.

## Conflicts with earlier docs and code

Final values are the ones in this spec.

1. **001 tasks T016/T017 and `apps/mobile/test/inputs.test.tsx:68-76`** say one
   tap submits and the option input disables itself. Final: tap selects, Check
   submits (FR-007); the test cases change with the code.
2. **001 spec Non-goals** put "keyboard answering" under 012. Final: the key
   mapping is flow data in `packages/app` (FR-008); binding it to DOM events is
   012's. Both statements hold.
3. **001 plan.md "Design, App"** describes "a reveal sheet". The code is already
   inline (`apps/mobile/src/screens/Session.tsx:120-136`) and 001 FR-007 says
   inline. Final: inline; the 001 plan wording is stale and is not rewritten.
4. **Mockups** (at `a71d762:mockups/`: `quiz.html:261-282`, `quiz-spanish.html:170-187`, `goal.html:124-134`,
   `onboarding.html:124-134`, `home.html:144-150`, `skill.html:147-153`,
   `landing.html:98-104`) use a filled accent CTA and a sliding sheet. Final:
   FR-009, FR-010; updated by FR-017.
5. **`a71d762:mockups/settings.html:204-207`** previews a points cell. Final: no points
   (001 Non-goals); dropped by FR-017.
6. **`a71d762:mockups/quiz.html:229` and `a71d762:mockups/landing.html:181`** transition option state
   over 150 ms. Final: option state changes are instant (FR-009); the design
   memory flagged this violation on 2026-09-25.
7. **`apps/mobile/src/screens/SignIn.tsx:65`** decides the Apple button with
   `Platform.OS`. Final: the client's `AuthPort.methods` lists what it offers;
   the flow renders what it is given.
8. **007 T007** builds `apps/site/src/styles/tokens.css` from
   `16fc8d5:mockups/landing.html:12-42`. Final: unchanged for 007; from 012 on the CSS
   variables are generated from `docs/design/tokens.json`, and the two must
   agree (a 012 task).
9. **stage.md candidate 11** says 011 builds after 004. On 2026-09-29
   `specs/1-mvp/004-streak-push/` holds a plan, research, data model and
   contracts (commit `0bd3566`, "stopped at the push provider and host ADRs")
   and no `tasks.md`, so 004 has no code yet. Final: 011 migrates the tree as
   it stands when its build starts; a 004 row (reminder time in Profile) that
   lands earlier is moved with the screen, one that lands later is built on
   the migrated screen.

## Claims

| Claim | Status |
| --- | --- |
| The mobile app renders the verdict inline, not in a sheet | Verified: `apps/mobile/src/screens/Session.tsx:120-136`, 2026-09-29 |
| Option input submits on the first tap and disables itself | Verified: `apps/mobile/src/components/OptionsInput.tsx:18-22`, 2026-09-29 |
| Order input enables submit only when every step is placed | Verified: `apps/mobile/src/components/OrderInput.tsx:52-58,86`, 2026-09-29 |
| Every mobile button is already a hairline ring with a mono label; the primary uses the accent ring | Verified: `OrderInput.tsx:101-118`, `Onboarding.tsx:141-144`, `SignIn.tsx:137-140`, 2026-09-29 |
| `theme.ts` holds the 8 colour literals, 4 font names, ring width 1, durations 0/150/1200 | Verified: `apps/mobile/src/theme.ts:1-29`, 2026-09-29 |
| `kv` table exists with `getKv`/`setKv`; `wipeLocal` keeps only `install_id` | Verified: `apps/mobile/src/db.ts:81-82,446-452,500-505`, 2026-09-29 |
| `decideAfterSignIn` is a pure function in the mobile sync module | Verified: `apps/mobile/src/sync.ts:193-198`, 2026-09-29 |
| The sign-in prompt decision reads `kv.signin_prompt_day` and the access token | Verified: `apps/mobile/App.tsx:194-200`, 2026-09-29 |
| `#5C616B` on `#040506` is 3.28:1; on `#0D0E12` 3.10:1; `#8A8F98` is 6.28:1 and 5.94:1 | Verified: WCAG relative-luminance formula in Node, 2026-09-29; 007 spec FR-004 states about 3.2:1 independently |
| The design memory flags a 300 ms sheet slide and 150 ms verdict-reveal transition as grammar violations | Verified: memory `project_design_direction.md` (2026-09-25 motion pass); `a71d762:mockups/quiz.html:229,278`, 2026-09-29 |
| The 005 analytics module allows exactly two events | Verified: `apps/mobile/src/analytics.ts:36-46`; 005 plan.md "Test mock", 2026-09-29 |
| Maestro flows depend on the listed `testID`s | Verified: `apps/mobile/e2e/{kill-mid-session,onboarding,answer-card,answer-session}.yaml`, 2026-09-29 |
| 007 T018 wording: `config.ts` `SITE_URL`, `profile-privacy` row, `Linking.openURL`, case in `app.test.tsx` | Verified: `specs/1-mvp/007-static-site/tasks.md:116`, 2026-09-29 |
| 004 is specced (plan, research, data model, contracts) but has no `tasks.md` and no code | Verified: `ls specs/1-mvp/004-streak-push/`, `git show --stat 0bd3566`, 2026-09-29 |
| Metro resolves files outside `apps/mobile` through the `core` workspace link | Verified by use: the app runs on the AVD with `core` at `packages/core/src` (memory 2026-09-28); `docs/` reachable the same way is Assumed |
| Learners accept the extra Check tap inside the 5-minute median | Assumed; 001 T036 re-measures |
