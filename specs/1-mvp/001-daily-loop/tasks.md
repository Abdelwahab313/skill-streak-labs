# Tasks: Daily Loop

**Input**: `specs/1-mvp/001-daily-loop/` — [spec.md](./spec.md), [plan.md](./plan.md),
[research.md](./research.md), [data-model.md](./data-model.md),
[contracts/content-bundle.md](./contracts/content-bundle.md), [quickstart.md](./quickstart.md)

**Tests**: included. The spec's success criteria (SC-002, SC-004, SC-005) are
automated checks, and CLAUDE.md requires every task to name its verification.

**Rules**: work on `main`, one commit per finished task. Tick a task only after
its **Verify** step passes. If a task has to diverge from the spec, update
`spec.md` in place first (CLAUDE.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the spec user story (US1–US4) the task serves

## Path conventions

pnpm workspace: `packages/core/` (pure TS, FSRS, rules), `apps/mobile/` (Expo
app), `scripts/` (Python build and parity). See plan.md "Project Structure".

---

## Phase 1: Setup

**Purpose**: workspace, the two packages, and a booting app.

- [x] T001 Create the workspace root: `package.json` (`"private": true`, scripts `test` = `pnpm -r test`), `pnpm-workspace.yaml` (`apps/*`, `packages/*`), `.npmrc` with `node-linker=hoisted` (research R5), `.tool-versions` pinning the Node version in use (`node --version`), and append `node_modules/`, `.expo/`, `apps/mobile/ios/`, `apps/mobile/android/` to `.gitignore`. **Verify**: `pnpm install` exits 0.
- [x] T002 Scaffold `packages/core/`: `package.json` with `"name": "core"` (quickstart uses `pnpm --filter core`), exact dependency `ts-fsrs@5.4.2`, dev dependencies `typescript`, `vitest`; `tsconfig.json` with `"strict": true`; `src/index.ts` exporting a placeholder `CORE_VERSION`; `vitest.config.ts` with `passWithNoTests`. **Verify**: `pnpm --filter core test` exits 0 and `pnpm --filter core exec tsc --noEmit` exits 0.
- [x] T003 Scaffold `apps/mobile/` with Expo SDK 57, blank TypeScript template, no expo-router (research R4). First confirm the template flag with `npx create-expo-app@latest --help` and record the confirmed value in research.md R4 (removing its UNVERIFIED line). Set `"name": "mobile"`, add `"core": "workspace:*"`, then `npx expo install expo-sqlite expo-font react-native-reanimated` and dev dependency `jest-expo`. Make `App.tsx` render `CORE_VERSION` imported from `core`. **Verify**: `pnpm --filter mobile start`, press `i`: the iOS simulator shows the `CORE_VERSION` text (proves Metro resolves the workspace package); `expo`, `react-native`, `react` versions in `apps/mobile/package.json` match plan.md (57.x, 0.86.3, 19.2.3).
- [x] T004 [P] Add Inter and JetBrains Mono font files under `apps/mobile/assets/fonts/` and create `apps/mobile/src/theme.ts` with the Terminal Prestige tokens: canvas `#040506`, surface `#0D0E12`, hairline `#1F2128`, text `#E6E7EB`, text-muted `#8A8F98`, accent `#3DD68C`, error `#FF6363`, amber `#F5A623`; font families; 1px ring borders, no shadows; durations `instant: 0`, `transition: 150` (grammar: 120–180 ms), `payoff: 1200`. Load fonts in `App.tsx` with `expo-font` before first render. **Verify**: simulator shows the `CORE_VERSION` text in JetBrains Mono on the `#040506` canvas.

---

## Phase 2: Foundational

**Purpose**: the content bundle and the pure core functions every story needs.

**⚠️ No user story work starts before this phase is done.**

- [x] T005 Create `scripts/build_content.py`, part 1 (extraction): run `scripts/validate_content.py` first and exit non-zero if it fails; import the validator's parsers; keep only questions with status `verified` in the 8 launch formats (`mcq`, `what-breaks`, `predict-output`, `fill-blank`, `debug-snippet`, `order-steps`, `cloze-config`, `command-recall`); map `format` to `input` per contracts/content-bundle.md "Mapping" (`predict-output` is `options` only when it has `### Options`, else `reveal`); extract `answer.key` (options: one letter; order: `"A, C, B, D"`), and for `typed` cards `answer.accepted` = the first backtick span on the Answer section's first line (the whole first line when it has none), plus every span of an `(accepted: …)` clause when that clause contains only comma-separated backtick spans (research R8), each whitespace-normalized (runs of whitespace collapsed to one space, trimmed). Accept an optional content-dir argument (default `content/`). **Verify**: `python3 scripts/build_content.py` prints per-input counts `options 2737`, `order 236`, `typed 549`, `reveal 564` (total 4,086, research R8); running it against a temp copy of `content/` with one lesson's `status` line corrupted exits non-zero.
- [x] T006 Extend `scripts/build_content.py`, part 2 (blocks and output): convert stem, code (Code / Config / Scenario), options, steps, answer section (`answer.reveal`, for `typed` and `reveal` cards), Why, Why not, Handle, Deeper/Probe into Blocks (`{"p": [spans]}`, `{"code", "lang"}`, `{"ul": [[spans]]}`; bold and links flattened to text spans; fail the build on any construct it can't map); set `deeperKind` (`deeper` | `probe`), `title` (schema 2 only), `intent` (omitted when absent), `level`, `lesson` ordinal, `q`; sort cards by track, level (L1<L2<L3<L4<BR), lesson, q; write `apps/mobile/assets/content.json` with `version` = `<YYYY-MM-DD>.<git short sha of HEAD>` and `tracks`; assert contract invariants (count equals verified launch-format questions, 4 options with key A–D, order key is a permutation of step letters, every typed card has ≥1 accepted value, unique ids) and print the file size. **Verify**: the script exits 0, prints `4086 cards` and the byte size; record the size in research.md R7; commit `content.json`.
- [x] T007 [P] Create `packages/core/src/bundle.ts` with TS types `Bundle`, `Card`, `Block`, `Span`, `Input` (`'options' | 'order' | 'typed' | 'reveal'`) matching contracts/content-bundle.md field for field, and `packages/core/test/bundle.test.ts` that loads `apps/mobile/assets/content.json` and asserts the contract invariants (4,086 cards; unique ids; options cards have exactly 4 options and a key in A–D; order keys are permutations of the step letters; typed cards have ≥1 `accepted`). **Verify**: `pnpm --filter core test -- bundle` passes.
- [x] T008 [P] Create `packages/core/src/day.ts`: `localDay(date: Date, timeZone: string): string` (`YYYY-MM-DD`, via `Intl.DateTimeFormat('en-CA', {timeZone})`), `endOfLocalDay(day, timeZone): number` (epoch ms of the last ms of that local day), `nextLocalMidnight(date, timeZone): Date`. Tests in `packages/core/test/day.test.ts`: a DST-transition day in `Europe/Berlin`, `Pacific/Kiritimati` (UTC+14), `Pacific/Pago_Pago` (UTC−11), and the same instant yielding different days in two zones (spec edge case: timezone change). **Verify**: `pnpm --filter core test -- day` passes.
- [x] T009 [P] Create `packages/core/src/fsrs.ts`: `schedule(cardBefore: Card | null, verdict: 'pass' | 'fail', now: Date): Card` using `fsrs(generatorParameters({enable_short_term: false, enable_fuzz: false}))`, `request_retention` left at default 0.9, `createEmptyCard(now)` when `cardBefore` is null, pass → `Rating.Good`, fail → `Rating.Again` (research R1, spec FR-006; the content `difficulty` field is not used). Test in `packages/core/test/fsrs.test.ts` pinning the first interval after Good on a new card, and asserting a failed new card is due within 1 day. **Verify**: `pnpm --filter core test -- fsrs` passes; record the pinned first interval in research.md R1, replacing its UNVERIFIED line.
- [x] T010 [P] Create `packages/core/src/grade.ts`: `grade(card, response): 'pass' | 'fail'` — `options`: `response === answer.key`; `order`: the response letter sequence equals `answer.key` exactly; `typed`: the whitespace-normalized response equals any `answer.accepted` entry (same normalization as T005); `reveal`: returns the learner's own `'pass' | 'fail'`. Test in `packages/core/test/grade.test.ts` including, over the whole bundle, that every `options`, `order` and `typed` card grades its own key (`accepted[0]` for typed) as pass (SC-002). **Verify**: `pnpm --filter core test -- grade` passes.
- [x] T011 Create `apps/mobile/src/db.ts`: open with `openDatabaseSync('skillstreak.db')`; create tables exactly as data-model.md: `card_state(card_id TEXT PK, track TEXT, due INTEGER, fsrs TEXT)` with an index on `due`; `review(id INTEGER PK AUTOINCREMENT, card_id TEXT, local_day TEXT, answered_at INTEGER, verdict TEXT 'pass'|'fail', overruled INTEGER 0/1, self_graded INTEGER 0/1, ms_taken INTEGER, card_before TEXT NULL)`; `session(local_day TEXT PK, card_ids TEXT JSON array, created_at INTEGER, done_at INTEGER NULL)`; `active_track(track TEXT PK, goal TEXT 'learn'|'refresh'|'polish', position INTEGER)`. Seed `active_track` with `('go', 'refresh', 0)` when empty (dev default until 002). **Verify**: launch on the iOS simulator, then `sqlite3 "$(xcrun simctl get_app_container booted <bundleId> data)/Documents/SQLite/skillstreak.db" '.schema'` shows the 4 tables and the `due` index, and `select * from active_track` returns `go|refresh|0`.
- [x] T012 [P] Create `apps/mobile/src/components/Blocks.tsx`: renders `p` (text spans in Inter, inline `c` spans in JetBrains Mono on surface), `code` (JetBrains Mono inside a horizontal `ScrollView`, no wrapping — spec edge case "very long code"), `ul`. Test in `apps/mobile/test/blocks.test.tsx` rendering one of each block type. **Verify**: `pnpm --filter mobile test -- blocks` passes.

**Checkpoint**: bundle built and committed; core functions tested; DB schema on device.

---

## Phase 3: User Story 1 — Complete today's daily session (P1) 🎯 MVP

**Goal**: open the app, answer 12 cards in all 4 input modes, see verdicts and explanations, reach the summary, and see "done for today" on reopen.

**Independent Test**: fresh install with the dev default track; answer 12 cards; the summary appears and the session reads as done for today (quickstart scenarios 1–3).

- [x] T013 [US1] Create `packages/core/src/session.ts` `buildSession(bundle, activeTracks, cardStates, localDay, timeZone): string[]`, new-card path: eligible cards per data-model.md "Rules" — format is a launch format (all bundle cards already are), status `verified` (already filtered), `intent` absent or contains the track's goal, level ≥ the goal's start level (Learn L1, Refresh L2, Polish L3; order L1 < L2 < L3 < L4 < BR); skip cards present in `cardStates`; order within a track by level, lesson, q; alternate across tracks in `position` order, skipping exhausted tracks; cap at 12; return fewer when fewer are eligible, `[]` when none. Export from `packages/core/src/index.ts` with `schedule`, `grade`, `localDay`, `endOfLocalDay`, `nextLocalMidnight` and the bundle types. Tests in `packages/core/test/session.test.ts`: refresh goal yields only L2+; a card whose `intent` lacks the goal is excluded; two tracks alternate; exhausted tracks give fewer than 12; nothing eligible gives `[]`. **Verify**: `pnpm --filter core test -- session` passes.
- [x] T014 [US1] Extend `apps/mobile/src/db.ts` with `getActiveTracks()`, `getCardStates(): Map<card_id, {due, fsrs}>`, `getSession(localDay)`, `saveSession(localDay, cardIds)`, `getReviews(localDay)`, and `answer({cardId, track, localDay, verdict, selfGraded, msTaken, now})` as one `withTransactionSync`: return early without writing if a `review` row already exists for this `card_id` and `local_day` (spec edge case "double submit"); insert the `review` row with `card_before` = the current `card_state.fsrs` (null for a new card); upsert `card_state` from `schedule(cardBefore, verdict, now)` with `due` copied out; if this was the last unanswered card of the session and `localDay(now)` still equals the session day, set `session.done_at`. **Verify**: answer one card in the app, then `sqlite3 … 'select * from review; select card_id, due from card_state; select done_at from session'` shows exactly one review, one card_state and a null `done_at`.
- [x] T015 [P] [US1] Create `apps/mobile/src/components/VerdictDots.tsx`: one dot per session card — accent `#3DD68C` for pass, error `#FF6363` for fail, a 1px ring for the current card, hairline for unanswered. Instant state change (no transition). **Verify**: covered by T023 visual check.
- [x] T016 [P] [US1] Create `apps/mobile/src/components/OptionsInput.tsx`: 4 tappable options A–D, each rendered with `Blocks`; one tap submits; disabled after the first tap. **Verify**: covered by T023 (scenario 2).
- [x] T017 [P] [US1] Create `apps/mobile/src/components/OrderInput.tsx`: steps shown in a seeded shuffle (seed = a string hash of the card id, so the order is stable across resumes); tapping appends a step's original letter to the sequence; an undo-last control; submit enabled when all steps are placed; submits the letter sequence. **Verify**: covered by T023 — reopening the app on the same order card shows the same shuffle.
- [x] T018 [P] [US1] Create `apps/mobile/src/components/TypedInput.tsx`: one `TextInput` in JetBrains Mono (autocorrect and autocapitalize off, multiline off) with a submit button; disabled after submit. **Verify**: covered by T023.
- [x] T019 [P] [US1] Create `apps/mobile/src/components/RevealInput.tsx`: a "reveal" button that shows `answer.reveal` via `Blocks`, then pass and fail buttons; the tap submits that verdict with `selfGraded: true`. **Verify**: covered by T023.
- [x] T020 [US1] Create `apps/mobile/src/components/Reveal.tsx`: shown after submit, in this order (FR-007): the verdict line (`pass` / `fail`); for a fail on options/order/typed, a `- <chosen>` / `+ <correct>` diff in JetBrains Mono (typed: correct = `accepted[0]`); then `why`, `whyNot`, `handle`, `deeper` (heading "Probe" when `deeperKind` is `probe`), omitting absent sections; then a "next" button. Verdict appears instantly (FR-014). **Verify**: covered by T023 (scenario 2).
- [x] T021 [US1] Create `apps/mobile/src/screens/Session.tsx`: `VerdictDots` header, the card (`title` if present, `stem`, `code` via `Blocks`), the input component chosen by `card.input`, then `Reveal`. Record `ms_taken` from card shown to submit; compute the verdict with `grade`; call `db.answer`; log `verdict_ms <n>` (time from submit tap to verdict render) for SC-003. Start at index 0 for now (resume is T030). After the last card's "next", hand control to `Done`. Add `testID`s: `card`, `submit`, `reveal`, `pass`, `fail`, `next`, `dot-<i>`. **Verify**: covered by T023.
- [x] T022 [US1] Create `apps/mobile/src/screens/Done.tsx`: summary line `real m:ss · NN% first-attempt` where elapsed = last `answered_at` − (first `answered_at` − first `ms_taken`) and accuracy = pass reviews (overruled count as pass) ÷ answered; the pipeline-seal payoff with Reanimated (dots flash, then `✔ exit 0` types on, about 1.2 s total), skipped when `useReducedMotion()` is true; "next session opens at <time>" from `nextLocalMidnight`. Also render the "nothing due today" state when the session is empty (spec edge case). **Verify**: covered by T023 (scenario 3); with iOS Reduce Motion on, the summary appears with no animation.
- [x] T023 [US1] Wire `apps/mobile/App.tsx`: load fonts, `require('./assets/content.json')`, open the DB, compute `localDay(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone)`, get today's session or build and save it via `buildSession`, and show `Session`, `Done` (session done), or the empty state. Screens swap by state; no router. **Verify**: quickstart scenarios 1–3 pass on the iOS simulator: 12 cards, all L2 or above (dev default `go`/`refresh`); a wrong option shows `fail`, the diff, then Why, Why not, Handle, Deeper in order; after 12 answers the summary shows, and a relaunch shows "done for today". Also confirm `localDay` returns the simulator's local date under Hermes (Intl `timeZone` support).

**Checkpoint**: the daily loop is usable end to end on a fresh install.

---

## Phase 4: User Story 2 — Cards come back when they are about to be forgotten (P1)

**Goal**: due cards fill the session first, most overdue first; schedules match an independent FSRS.

**Independent Test**: with a test clock, failed cards reappear before passed ones and passed cards return at growing intervals (quickstart scenario 4).

- [x] T024 [US2] Extend `buildSession` in `packages/core/src/session.ts`: first take cards from `cardStates` whose `due <= endOfLocalDay(localDay, timeZone)`, ordered by `due` ascending, up to 12, restricted to active tracks; then fill remaining slots with new cards (T013 path). Tests in `packages/core/test/session.test.ts`: more than 12 due → the 12 most overdue, the rest stay due (AS2); fewer than 12 due → new cards fill the rest in lesson order, alternating tracks (AS3). **Verify**: `pnpm --filter core test -- session` passes.
- [x] T025 [US2] Create `packages/core/test/schedule.test.ts`: a simulated clock drives `buildSession` → `schedule` day by day; a card failed today is in tomorrow's session (AS1); a card passed on 3 consecutive due days has strictly growing gaps (AS4). **Verify**: `pnpm --filter core test -- schedule` passes.
- [x] T026 [US2] Create `packages/core/scripts/simulate.ts` (run with `pnpm --filter core exec tsx scripts/simulate.ts`; add `tsx` as a dev dependency) that writes a deterministic 60-day review log (card ids, timestamps, verdicts, and core's resulting `due`) as JSON to stdout, and `scripts/fsrs_parity.py` that replays that log through `py-fsrs` and compares every due date. First step inside the task: confirm the installed `py-fsrs` implements FSRS-6 and its default weights equal `ts-fsrs@5.4.2`'s `default_w`, and confirm its constructor names for no learning/relearning steps, no fuzz and retention 0.9 from its docs or `help()`; record the result in research.md R3. If the weights differ, replay in a fresh `ts-fsrs` process instead and record that. **Verify**: `pnpm --filter core exec tsx scripts/simulate.ts > /tmp/fsrs-log.json && python3 scripts/fsrs_parity.py /tmp/fsrs-log.json` exits 0 and prints the count of reviews compared with 0 mismatches (SC-005).

**Checkpoint**: US1 + US2 give a real spaced-repetition loop.

---

## Phase 5: User Story 3 — Free-answer cards are graded fairly (P2)

**Goal**: whitespace-tolerant typed grading, accepted variants, one "I was right" per typed fail, self-graded recall cards.

**Independent Test**: quickstart scenarios 5 and 6.

- [x] T027 [P] [US3] Add US3 cases to `packages/core/test/grade.test.ts`: accepted `restartPolicy: Always` passes for `restartPolicy:  Always ` (AS1); each listed accepted variant passes (AS2); a reveal card returns the learner's grade. **Verify**: `pnpm --filter core test -- grade` passes.
- [x] T028 [US3] Add `overrule(reviewId: number, input: Input, now: Date): boolean` to `apps/mobile/src/db.ts` (`Input` from `core`; the db holds no card input column, so the caller passes the card's input; returns true when written): one `withTransactionSync` that loads the review by id, returns without writing unless `verdict = 'fail'`, `overruled = 0`, and `input` is `typed`; recomputes `card_state` from `card_before` with `schedule(cardBefore, 'pass', now)`; updates the review to `verdict = 'pass'`, `overruled = 1` (the only allowed review update, data-model.md). If the overruled answer completes the session, `done_at` logic is unchanged (the answer already counted). **Verify**: covered by T029.
- [x] T029 [US3] In `apps/mobile/src/components/Reveal.tsx`, add an "I was right" button last in the order, shown only on a typed fail that is not yet overruled; tapping calls `db.overrule`, flips the verdict line to `pass` and the header dot to green, and hides the button. **Verify**: quickstart scenarios 5 and 6 on the simulator; then `sqlite3 … "select verdict, overruled, self_graded from review"` shows `pass|1|0` for the overruled typed card and `self_graded = 1` for the revealed `command-recall` card.

**Checkpoint**: all 4 input modes graded per FR-004 and FR-005.

---

## Phase 6: User Story 4 — An interrupted session picks up where it stopped (P2)

**Goal**: kills and backgrounding lose nothing; midnight starts a new day.

**Independent Test**: answer 5 of 12, force-quit, reopen, resume at card 6 (quickstart scenario 7).

- [x] T030 [US4] In `apps/mobile/src/screens/Session.tsx`, start at the first card id in `session.card_ids` with no `review` row for that `local_day`, and seed `VerdictDots` from existing reviews. **Verify**: answer 5 cards, kill the app from the simulator's app switcher, relaunch: card 6 shows with 5 dots coloured (US4 AS1).
- [x] T031 [US4] In `apps/mobile/App.tsx`, subscribe to `AppState` `change`; on `active`, recompute `localDay`; if it differs from the loaded session's day, load or build the new day's session (yesterday's row stays, `done_at` null if unfinished). **Verify**: with the simulator mid-session, set the macOS clock (or simulator time zone) past local midnight, foreground the app: a new session is built, and `sqlite3 … 'select local_day, done_at from session'` shows yesterday with null `done_at` while yesterday's `card_state` updates remain (US4 AS2).
- [x] T032 [US4] Create `apps/mobile/e2e/kill-mid-session.yaml` (Maestro): from a fresh install, loop 20 times: answer a random 0–3 cards (via `runScript` random count, using the `testID`s from T021), `killApp`, `launchApp`, then assert the current `dot-<i>` index equals the number of answers given so far. `pressKey: Home` precedes `killApp` because Maestro's `killApp` is `am kill`, which Android ignores for a foreground process. **Verify**: `maestro test apps/mobile/e2e/kill-mid-session.yaml` passes (SC-004); real-kill verification is 011 T039 `e15b996` (run 2026-09-30_061810, 20/20, 21 distinct process ids).

**Checkpoint**: all four stories work.

---

## Phase 7: Polish & cross-cutting

- [x] T033 [P] Create `apps/mobile/test/render-all.test.tsx` (jest-expo): for every card in `content.json`, render the card view (stem, code, the input component for its `input`) and `Reveal` in the fail state with all sections, and assert no render error. **Verify**: `pnpm --filter mobile test -- render-all` passes for 4,086 cards (SC-002).
- [ ] T034 Measure cold start (research R7): a release build on a mid-range Android phone, launch-to-first-card time over 5 cold launches. If the median is over 2 s (assumed budget), switch to an embedded asset read with `expo-file-system` and re-measure. **Verify**: median recorded in research.md R7, replacing its UNVERIFIED line. AVD release build 2026-09-30: median 443 ms over 5 cold launches (research.md R7); open for the mid-range phone run (owner device).
- [x] T035 Measure SC-003: on the same release build, run one full session and collect the `verdict_ms` log lines with `adb logcat -s ReactNativeJS`. **Verify**: p95 under 100 ms, recorded in research.md. Done 2026-09-30 on the AVD release build: p95 35 ms, median 24 ms, n = 12 (research.md R7).
- [ ] T036 SC-001, done by the user: 5 people other than the builder each complete one session on a device. **Verify**: the median elapsed time from their Done summaries is 5 minutes or less; record the 5 times in research.md.
- [ ] T037 Final check: walk every FR-001…FR-014 and SC-001…SC-005 in spec.md against the build and the task verifications above, and confirm research.md has no UNVERIFIED lines left. **Verify**: every item traced to a passing task; any gap becomes a new task here before 001 is called done.

---

## Dependencies & execution order

### Phases

- **Setup (T001–T004)**: T001 → T002 → T003; T004 after T003.
- **Foundational (T005–T012)**: T005 → T006 → T007. T008, T009, T010 need only T002. T011 and T012 need T003/T004. Blocks every story.
- **US1 (T013–T023)**: needs Foundational. T013 → T014; T015–T019 in parallel; T020 after T012; T021 after T015–T020; T022, then T023 last.
- **US2 (T024–T026)**: needs T013; independent of the US1 UI.
- **US3 (T027–T029)**: T027 needs T010 only; T028–T029 need T014 and T020.
- **US4 (T030–T032)**: needs T021 and T023.
- **Polish (T033–T037)**: after the stories; T033 can start once T020 and T021 exist.

### Story independence

US2's work is pure core and is testable without the app. US3 and US4 each add
to screens built in US1, so they follow US1.

## Parallel examples

```text
# After T002:
T008 day.ts   T009 fsrs.ts   T010 grade.ts

# Inside US1, after T014:
T015 VerdictDots   T016 OptionsInput   T017 OrderInput   T018 TypedInput   T019 RevealInput

# Alongside US1 UI work:
T024–T026 (US2, core only)   T027 (US3 grade tests)
```

## Implementation strategy

1. Setup + Foundational: bundle builds, core is tested, DB schema is on device.
2. US1: the loop works on a fresh install. **Stop and validate** with quickstart 1–3.
3. US2: scheduling proven against `py-fsrs`.
4. US3 and US4: fairness and kill-safety.
5. Polish: SC measurements, then the final FR/SC walk (T037).

## Final check (T037)

Walked 2026-09-28 at `44a1af7`. Suites: core 42/42, mobile 71/71 (render-all 4,086 cards), both `tsc --noEmit` exit 0, `validate_content.py` 356/356, parity 720 reviews with 0 mismatches. Test evidence is the assertion in the file; on-device evidence is the task commit.

| Item | Evidence | Status |
| --- | --- | --- |
| FR-001 one session per local day, due first, 10 + 2 new | `session.test.ts:159,224,229,234,239`; `day.test.ts:8,37` | pass |
| FR-002 new cards in lesson order from the goal's level, alternating tracks | `session.test.ts:43,97,110,177` | pass |
| FR-003 8 formats rendered, others excluded | `LAUNCH_FORMATS` `scripts/build_content.py:24,219`; `bundle.test.ts:11` (4,086); `render-all.test.tsx:64,87` | pass |
| FR-004 grading by key, sequence, whitespace-tolerant typed, self-graded reveal | `grade.test.ts:12,19,26,33,41,54`; `db.test.ts:72`; T029 `e676e96` | pass |
| FR-005 overrule once, counts as pass | `db.test.ts:123,139,146`; `session.test.tsx:91,107` | pass |
| FR-006 FSRS, fail = Again, pass = Good | `packages/core/src/fsrs.ts:8`; `fsrs.test.ts:10,16`; parity (SC-005) | pass |
| FR-007 verdict, diff on fail, sections in order | `inputs.test.tsx:135,149` | pass |
| FR-008 persist per answer, resume at first unanswered | `db.test.ts:72,86`; `session.test.tsx:135,158`; 011 T039 `e15b996` (run 2026-09-30_061810, 20 real kills) | pass |
| FR-009 done only if last answer before local midnight | `db.test.ts:93,108` | pass |
| FR-010 summary and done-for-today | `session.test.tsx:169,195` | pass |
| FR-011 offline, content bundled | no network call in `apps/mobile/src`; content `require()` of `assets/content.json`; on-device T023 `4fb9a45` | pass |
| FR-012 goal start levels, skipped levels never introduced, BR after L4 | `session.test.ts:43,53,128` | pass |
| FR-013 verified status and intent filter | `build_content.py:219`; `session.test.ts:75` | pass |
| FR-014 Terminal Prestige, 1.2 s payoff skipped under reduced motion | `theme.ts:28` (`payoff: 1200`); `Done.tsx:124-129` | pass |
| SC-001 median session ≤ 5 min, 5 outside people | T036 open | pending-user |
| SC-002 every card renders and self-grades | `render-all.test.tsx:64,87`; `grade.test.ts:60` | pass |
| SC-003 verdict < 100 ms p95 on a mid-range phone | `verdict_ms` log at `Session.tsx:63`; T035 open | pending |
| SC-004 20 forced kills lose nothing | 011 T039 `e15b996`: run 2026-09-30_061810, 20/20 with `pressKey: Home` before `killApp` (Maestro `killApp` is `am kill`, which Android ignores for a foreground process; the T032 run `ca9382c` never killed the process) | pass |
| SC-005 py-fsrs parity after ts-fsrs rating spacing | `scripts/fsrs_parity.py` run 2026-09-28, 0 mismatches (research.md R3) | pass |
| US1 AS1–AS5 | `app.test.tsx:170`; `session.test.tsx:48,169`; `inputs.test.tsx:135`; T023 `4fb9a45` | pass |
| US2 AS1–AS4 | `schedule.test.ts:44,53`; `session.test.ts:159,177,224` | pass |
| US3 AS1–AS4 | `grade.test.ts:33,41,54`; `session.test.tsx:91`; `inputs.test.tsx:121` | pass |
| US4 AS1–AS2 | `session.test.tsx:135`; `app.test.tsx:94`; `db.test.ts:108`; T030 `b666c77`, T031 `c3076c6` | pass |
| Edge: nothing to show | `session.test.ts:146`; `session.test.tsx:195` | pass |
| Edge: time zone change mid-day | `app.test.tsx:136`; `day.test.ts:8` | pass |
| Edge: formats not rendered, retired or unverified content | `build_content.py:219`; `app.test.tsx:238,248` | pass |
| Edge: goal filtering by intent | `session.test.ts:75` | pass |
| Edge: double submit | `db.test.ts:86`; `inputs.test.tsx:68,109` | pass |
| Edge: long code scrolls horizontally | `Blocks.tsx:31` (`ScrollView horizontal`) | pass |

Result: 27 pass, 1 pending-user (SC-001, closed by T036), 1 pending (SC-003, closed by T035). research.md still has one UNVERIFIED line (R7 cold start, closed by T034). T037 stays open until T034–T036 are done; no new gaps found.
