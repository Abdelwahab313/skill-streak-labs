# Tasks: Goal Picker

**Input**: `specs/1-mvp/002-goal-picker/` — [spec.md](./spec.md), [plan.md](./plan.md),
[data-model.md](./data-model.md)

**Status**: Approved 2026-09-27

**Tests**: included. SC-002, SC-003 and SC-004 are automated checks, and CLAUDE.md
requires every task to name its verification.

**Rules**: work on `main`, one commit per finished task. Tick a task only after
its **Verify** step passes. If a task has to diverge from the spec, update
`spec.md` in place first (CLAUDE.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the spec user story (US1–US3) the task serves

## Path conventions

pnpm workspace: `packages/core/` (pure TS, rules), `apps/mobile/` (Expo app),
`scripts/` (Python build). See plan.md "Project Structure". On-device checks run
on the Android AVD `skillstreak`; database checks pull the app's SQLite file with
the 001 emulator pattern (`adb exec-out run-as com.skillstreak.mobile cat
files/SQLite/skillstreak.db > /tmp/ss.db`, then `sqlite3 /tmp/ss.db …`).

---

## Phase 1: Foundational

**Purpose**: versioned schema, the choice log and its write functions, and retirement in the build.

**⚠️ No user story work starts before this phase is done.**

- [x] T001 Create `apps/mobile/test/migrations.test.ts` (new; its own `expo-sqlite` fake over `node:sqlite`, copied from `apps/mobile/test/db.test.ts:6-32`, with `jest.resetModules()` + a fresh `:memory:` database per case so each case starts from its own file). Cases: (a) a fresh DB after `openDb()` has `PRAGMA user_version` 2, the 5 tables (`card_state`, `review`, `session`, `active_track`, `track_event`) and no `active_track` rows; (b) a DB pre-loaded with the 001 schema (`db.ts:6-41` as of commit `ae8b54b`, seed included) plus one `card_state` and one `review` row ends at version 2 with no `active_track` rows and both data rows intact; (c) a second `openDb()` changes nothing; (d) a `MIGRATIONS` entry that throws leaves `user_version` at its old value and no partial table. Write it before T002; it fails until T002 lands. **Verify**: `pnpm --filter mobile test -- migrations` runs and fails only on the missing runner.
- [x] T002 In `apps/mobile/src/db.ts`, replace `SCHEMA` with `MIGRATIONS: string[]` and the `user_version` runner from plan.md "Database": migration 1 = the 001 tables (`db.ts:6-37`) unchanged, `IF NOT EXISTS` kept, dev seed (`db.ts:39-41`) removed; migration 2 = `CREATE TABLE track_event` exactly as data-model.md (`kind` CHECK over the 4 kinds, `old_goal`/`new_goal` nullable, `at` INTEGER, `local_day` TEXT) and `DELETE FROM active_track`. Export `MIGRATIONS` for T001 case (d). Replace the `seeds the dev default track` case in `apps/mobile/test/db.test.ts:45` with one that inserts an `active_track` row directly. **Verify**: `pnpm --filter mobile test -- migrations db` passes (confirms the `user_version` rollback assumption in plan.md Claims; update that row to Verified with the test name); on the AVD, install over an existing 001 build, launch, pull the DB: `pragma user_version` = 2, `select count(*) from active_track` = 0, `select count(*) from review` unchanged from before the install.
- [x] T003 Add `completeOnboarding(picks, now, timeZone)`, `setGoal(track, goal, now, timeZone)`, `addTrack(track, goal, now, timeZone)`, `removeTrack(track, now, timeZone)` to `apps/mobile/src/db.ts`, each one `withTransactionSync` per data-model.md "Rules": onboarding deletes `active_track`, inserts picks at positions 0..n-1 and one `onboarding_complete` event per pick; `setGoal` updates the goal and logs `goal_change` with old and new goal; `addTrack` inserts at `MAX(position) + 1` and logs `track_add`; `removeTrack` deletes the row, logs `track_remove` with `old_goal`, and never touches `card_state`; `local_day` via core `localDay(now, timeZone)`. Add a `getTrackEvents()` read for tests. Cases in `apps/mobile/test/db.test.ts`: each function writes its `active_track` change and event rows; `removeTrack` leaves the track's `card_state` rows; a throw injected after the `active_track` write rolls back both tables. **Verify**: `pnpm --filter mobile test -- db` passes (FR-008, FR-009).
- [x] T004 [P] In `scripts/build_content.py`, add `retired: set[str] = set()` beside `held` (`:257`) and exclude it the same way (`:259`), so `bundle.tracks` (`:288`) holds only tracks that are neither held nor retired. **Verify**: `python3 scripts/build_content.py` still prints `4086 cards` and `content.json` `tracks` has 12 entries; temporarily set `retired = {"linux"}`, rerun: the card count drops by linux's 267 and `tracks` has 11 entries; revert and rebuild, and `git diff apps/mobile/assets/content.json` shows no change beyond `version`.

**Checkpoint**: schema versioned, choice log writable, retirement possible at build time.

---

## Phase 2: Session rule (FR-011) and core checks

**Purpose**: the 2 reserved new-card slots and the automated success criteria. Pure core, testable without the app.

- [x] T005 Add FR-011 cases to `packages/core/test/session.test.ts` before changing the code: 15 due + 5 eligible new gives the 10 most overdue due ids then 2 new ids (SC-004); 13 due + exactly 1 eligible new gives 11 due + 1 new; 12 due + 0 new gives the 12 most overdue; 3 due + many new gives 3 due + 9 new. Keep the existing cases (plan.md Verification: `:141`, `:159`) unchanged. **Verify**: `pnpm --filter core test -- session` runs and only the new 10+2 and 11+1 cases fail.
- [x] T006 In `packages/core/src/session.ts`, replace lines 91-92 with the plan.md "Core" code, add `export const RESERVED_NEW = 2`, update the docstring at `:79-83` to the FR-011 rule, and export `RESERVED_NEW` from `packages/core/src/index.ts`. **Verify**: `pnpm --filter core test` passes in full and `pnpm --filter core exec tsc --noEmit` exits 0 (FR-011, SC-004).
- [x] T007 [P] Add the SC-002 case to `packages/core/test/session.test.ts`: for each of the 12 `tracks` in the real `apps/mobile/assets/content.json` × `learn`/`refresh`/`polish`, `buildSession` with one active track and empty `cardStates` returns a first id whose card level equals the goal's start level (L1/L2/L3) and whose `intent` is absent or includes the goal; also assert `tracks` contains none of `backend-engineering`, `frontend-engineering`, `sre` (held-tracks edge case). **Verify**: `pnpm --filter core test -- session` passes with 36 combinations checked.
- [x] T008 [P] [US3] Create `packages/core/test/session-sim.test.ts` (new): two active tracks from the real bundle; each simulated day, build the session, answer every card `pass` via `schedule`, and advance one day; remove track B after day 1 and assert no B card appears on days 2–31 (SC-003, US3 AS3); re-add B on day 32 and assert B's existing `cardStates` entries that are due appear again, with no new B card ahead of them in the due slots (US3 AS5, Decision 3). Also assert a goal change from `refresh` to `polish` on a track keeps its introduced L2 cards in later due sets while new cards start at L3 (US2 AS2–AS3, Decision 2). **Verify**: `pnpm --filter core test -- session-sim` passes.

**Checkpoint**: FR-011 live in core; SC-002, SC-003, SC-004 automated.

---

## Phase 3: User Story 1 — Pick skills and goals on first launch (P1) 🎯 MVP

**Goal**: a fresh install opens on onboarding, and confirming picks builds today's session from them.

**Independent Test**: fresh install, pick Kubernetes with Learn, and the first card is a Kubernetes L1 card, with no account or network.

- [x] T009 [P] [US1] Create `apps/mobile/src/components/GoalChoice.tsx` (new): three rows `learn — new to me`, `refresh — knew it once, decayed`, `polish — use it daily, keep it sharp` (`CONTEXT.md:42`), controlled `value: Goal | null`, none selected when `null`; selection changes instantly with the accent 1px ring, no animation (FR-010). `testID`s `goal-learn`, `goal-refresh`, `goal-polish`. **Verify**: covered by T010 tests.
- [x] T010 [US1] Create `apps/mobile/src/screens/Onboarding.tsx` (new) per plan.md: step 1 lists `bundle.tracks` in JetBrains Mono with a `n / 3` counter; a 4th tap is ignored and shows `max 3 tracks`; continue is disabled with 0 picks; step 2 shows one `GoalChoice` per pick in pick order; confirm is disabled until every pick has a goal; picks live only in component state; `onConfirm(picks)` prop. `testID`s `track-<slug>`, `continue`, `confirm`. Tests in `apps/mobile/test/onboarding.test.tsx` (new): exactly the bundle's 12 tracks listed (FR-002); a 4th pick is refused and the counter stays `3 / 3` (FR-004); no goal is preselected (FR-003); confirm disabled until every pick has a goal; `onConfirm` receives picks in pick order (FR-008). **Verify**: `pnpm --filter mobile test -- onboarding` passes.
- [x] T011 [US1] Gate in `apps/mobile/App.tsx` per plan.md "App": compute effective tracks (`getActiveTracks()` filtered by `bundle.tracks`); when empty, render `Onboarding` and build no session (initial `today` state `null`); `loadDay` passes effective tracks to `buildSession` (`App.tsx:30`); `onConfirm` calls `completeOnboarding(picks, new Date(), zone)` then `setToday(loadToday())`. Cases in `apps/mobile/test/app.test.tsx`: no active tracks renders Onboarding and `saveSession` is not called (FR-001, AS1); confirming calls `buildSession` with the picks and the first card renders (AS4); active tracks that are all absent from the bundle render Onboarding (retired-track edge case). **Verify**: `pnpm --filter mobile test -- app` passes.
- [x] T012 [US1] Log `first_card_ms <n>` once per process: time from `App.tsx` module evaluation to the first `Session` render, following the `verdict_ms` pattern (`Session.tsx:60`). **Verify**: fresh install on the AVD, complete onboarding, `adb logcat -s ReactNativeJS` shows exactly one `first_card_ms` line.
- [x] T013 [US1] Update `apps/mobile/e2e/kill-mid-session.yaml`: after `launchApp` with `clearState`, complete onboarding (pick `go`, goal `refresh`, confirm) before the kill loop, so the 001 SC-004 flow keeps passing now that a fresh install opens on onboarding. **Verify**: `maestro test apps/mobile/e2e/kill-mid-session.yaml` passes on the AVD.
- [x] T014 [US1] Create `apps/mobile/e2e/onboarding.yaml` (new, Maestro, `appId: com.skillstreak.mobile`): `clearState`, launch, tap 2 tracks, `killApp`, `launchApp`, assert the track list shows with no track selected (edge case "app killed during onboarding"); then pick `kubernetes`, choose `goal-learn`, confirm, and assert `card` is visible. **Verify**: `maestro test apps/mobile/e2e/onboarding.yaml` passes on the AVD.
- [x] T015 [US1] On-device US1 independent test: uninstall, install the release build on the AVD, enable airplane mode, launch. **Verify**: onboarding shows with no sign-in prompt (FR-007, AS1); pick Kubernetes + Learn, confirm; the first card's lesson is a Kubernetes L1 lesson (check its id in `content.json`, AS5); pull the DB: `select * from active_track` = `kubernetes|learn|0`, `select kind, track, new_goal from track_event` = one `onboarding_complete|kubernetes|learn`. The screens match the Terminal Prestige tokens with hard cuts (FR-010).

**Checkpoint**: a fresh install reaches its first card through onboarding.

---

## Phase 4: User Stories 2 and 3 — Change a goal; add or remove a track (P2)

**Goal**: the profile menu leads to a Tracks screen where goals change and tracks come and go, effective from the next local day.

**Independent Test**: US2: Go on Refresh, switch to Polish, advance a day, new Go cards start at L3. US3: add Postgres with Learn, it appears next session; remove it, it disappears; re-add, progress is kept.

- [x] T016 [P] [US2] Create `apps/mobile/src/components/Avatar.tsx` (new): small square button, 1px ring, `~` glyph in JetBrains Mono, `testID="avatar"`, `onPress` prop. **Verify**: covered by T019 tests.
- [x] T017 [P] [US2] Create `apps/mobile/src/screens/Profile.tsx` (new): row list in the `mockups/settings.html` style with one row `tracks` (`testID="profile-tracks"`) and a `back` row (`testID="profile-back"`); props `onTracks`, `onBack`. **Verify**: covered by T019 tests.
- [x] T018 [US2] [US3] Create `apps/mobile/src/screens/Tracks.tsx` (new) per plan.md: effective tracks in position order, each with `GoalChoice` (current goal selected) and `remove-<slug>`; `remove` disabled when one track is active; `add track` lists bundle tracks not active, and adding needs a goal via `GoalChoice`; at 3 active it shows `3 / 3 active — remove one to add another` and adds nothing; footer `changes apply from tomorrow's session`. Calls `setGoal`, `addTrack`, `removeTrack` with `new Date()` and the current zone. Tests in `apps/mobile/test/tracks.test.tsx` (new): goal change calls `setGoal` with the other goal (US2 AS1); remove disabled at 1 active (US3 AS4); add refused at 3 with the cap message (US3 AS2); add at 2 calls `addTrack` only after a goal is chosen (US3 AS1). **Verify**: `pnpm --filter mobile test -- tracks` passes.
- [x] T019 [US2] [US3] Wire the profile menu in `apps/mobile/App.tsx` and screens: `view: 'today' | 'profile' | 'tracks'` state; `Avatar` at the right of the `Session` header next to `VerdictDots` (`apps/mobile/src/screens/Session.tsx`), and at the top of `Done` and `NothingDue` (`apps/mobile/src/screens/Done.tsx`); returning from Tracks re-reads nothing for today (today's `session` stays as loaded). Cases in `apps/mobile/test/app.test.tsx`: on each of Session, Done and NothingDue, `avatar` opens Profile and `profile-tracks` opens Tracks (FR-012); after a `setGoal` from Tracks and `profile-back`, today's `cardIds` are unchanged (FR-006, edge case "today's session is already built"). Update `apps/mobile/test/session.test.tsx` if the header change breaks a query. **Verify**: `pnpm --filter mobile test` passes in full.
- [x] T020 [US2] On-device US2 independent test on the AVD: onboard Go + Refresh, answer the day's session, open avatar → tracks, switch Go to Polish; confirm today's session is unchanged; move the emulator clock past local midnight and foreground. **Verify**: the new session's new Go cards are L3 or above while any earlier L2 Go cards that are due still appear (AS2, AS3); `select kind, old_goal, new_goal from track_event` ends with `goal_change|refresh|polish`. If the clock move fails, use the 001 emulator DB restore pattern (plan.md Claims).
- [x] T021 [US3] On-device US3 independent test on the AVD: from the T020 state, add Postgres + Learn, advance a day: Postgres L1 cards appear; answer them; remove Postgres, advance a day: no Postgres card; re-add Postgres + Learn, advance enough days for its cards to fall due: its earlier cards return. **Verify**: observed on screen at each step, and `select kind, track from track_event` shows `track_add`, `track_remove`, `track_add` for postgres while `select count(*) from card_state where track = 'postgres'` never drops (AS1, AS3, AS5).

**Checkpoint**: all three stories work on device.

---

## Phase 5: Polish & cross-cutting

- [x] T022 Missing-card guard in `apps/mobile/App.tsx` per plan.md: the session passed to `Session` has `cardIds` filtered to ids present in the bundle (a `Set` built once at module load); the stored row is not rewritten; an all-missing session renders `NothingDue` (`App.tsx:70`). Case in `apps/mobile/test/app.test.tsx`: a saved session with one id absent from the bundle renders its other cards, the dots count excludes the missing card, and nothing throws (retired-track edge case). **Verify**: `pnpm --filter mobile test -- app` passes.
- [x] T023 [P] Full suites and types. **Verify**: `pnpm -r test` passes, `pnpm --filter core exec tsc --noEmit` and `pnpm --filter mobile exec tsc --noEmit` exit 0, and `python3 scripts/validate_content.py` is clean.
- [ ] T024 **User-owned.** SC-001: 5 people other than the builder each do a fresh install of the release build and go from first open to the first card; read `first_card_ms` via `adb logcat -s ReactNativeJS` or a stopwatch from tap-to-open. Run with the same cohort as 001 T036. **Verify**: median under 60 s; record the 5 times in plan.md Claims, replacing the `first_card_ms` Assumed row with the measured values.
- [x] T025 Final check: walk every FR-001…FR-012, SC-001…SC-004 and each edge case in spec.md against the build and the task verifications above, using the coverage table below. **Verify**: every item traced to a passing task; any gap becomes a new task here before 002 is called done.

---

## Dependencies & execution order

### Phases

- **Foundational (T001–T004)**: T001 → T002 → T003. T004 independent.
- **Session rule (T005–T008)**: independent of Phase 1 (core only). T005 → T006; T007 and T008 after T006.
- **US1 (T009–T015)**: needs T003 and T006. T009 → T010 → T011 → T012; T013 and T014 after T011; T015 last.
- **US2/US3 (T016–T021)**: needs T011. T016, T017 in parallel; T018 needs T009; T019 after T016–T018; T020 → T021.
- **Polish (T022–T025)**: T022 needs T011; T023 after T022; T024 after T015 and T019; T025 last.

### Story independence

Phase 2 is pure core and testable without the app. US2 and US3 share the Tracks
screen and the profile menu built on the US1 gate, so they follow US1.

## Parallel examples

```text
# Start:
T001–T003 (db)   T004 build_content.py   T005–T006 session.ts

# After T006:
T007 SC-002 test   T008 session-sim.test.ts   T009 GoalChoice

# After T011:
T016 Avatar   T017 Profile   T022 guard
```

## Implementation strategy

1. Foundational + session rule: schema versioned, FR-011 in core, SC-002–SC-004 green.
2. US1: onboarding on a fresh install. **Stop and validate** with T014 and T015.
3. US2/US3: profile menu and Tracks, validated on device (T020, T021).
4. Polish: guard, full suites, SC-001 with testers, final walk (T025).

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T011, T014, T015 |
| FR-002 | T004, T007, T010 |
| FR-003 | T009, T010 |
| FR-004 | T010, T018 |
| FR-005 | T018, T019, T020, T021 |
| FR-006 | T019, T020 |
| FR-007 | T015 |
| FR-008 | T002, T003, T010 |
| FR-009 | T003, T015, T020, T021 |
| FR-010 | T009, T015 |
| FR-011 | T005, T006 |
| FR-012 | T016, T017, T019 |
| SC-001 | T012, T024 |
| SC-002 | T007 |
| SC-003 | T008 |
| SC-004 | T005, T006 |
| Edge: today's session already built | T019, T020 |
| Edge: app killed during onboarding | T010, T014 |
| Edge: existing installs with dev default | T001, T002 |
| Edge: track retired after pick | T004, T011, T022 |
| Edge: track runs out of new cards | 001 `session.test.ts` exhausted-track case, rerun in T006 |
| Edge: held tracks | T007, T010 |
| Decisions 2 and 3 (goal change keeps cards, re-add resumes) | T008, T020, T021 |
| Decision 4 (due cards pooled) | T005 (unchanged `dueCards` ordering) |

## Final check (T025)

Walked 2026-09-27 at `9ade042`. Test evidence is the assertion read in the file, not the test name; on-device evidence is the task commit.

| Item | Evidence | Status |
| --- | --- | --- |
| FR-001 onboarding before any card | `App.tsx:65,103-114` gate; `app.test.tsx:162` (no card, no `saveSession`/`buildSession`); T015 `3c7ffe5` | pass |
| FR-002 exactly the non-retired bundle tracks | `onboarding.test.tsx:18` (12 ids = `bundle.tracks`); `retired` set T004 `3ef5d62`; `App.tsx:41` effective tracks | pass |
| FR-003 one goal each, none preselected | `GoalChoice.tsx:13-26` (`value: null`); `onboarding.test.tsx:37` (all unselected, confirm disabled); `Tracks.tsx:94` add starts `null`, `tracks.test.tsx:80` | pass |
| FR-004 at least 1, at most 3 | Onboarding: `Onboarding.tsx:31,75`, `onboarding.test.tsx:24,32`. Tracks: `Tracks.tsx:28,33,63,75`, `tracks.test.tsx:43,60` | pass |
| FR-005 change goal, add, remove any time | `tracks.test.tsx:34,50,71`; reachable after onboarding via `app.test.tsx:203` | pass |
| FR-006 from next session, built session untouched | `app.test.tsx:214` (row equal, no `saveSession`/`buildSession` after goal change); on device T020 `d39e1f8` | pass |
| FR-007 no network, no account | T015 `3c7ffe5` (airplane mode, no sign-in prompt) | pass |
| FR-008 stored on device, pick order | `db.test.ts:169` (positions 0..n-1); `onboarding.test.tsx:57` (pick order kept); `migrations.test.ts:94,102` (dev default gone) | pass |
| FR-009 choice events with timestamp | `db.test.ts:169,182,188,194` (kind, goals, `at`, `local_day`), `:203` rollback; T015/T020/T021 DB pulls | pass |
| FR-010 Terminal Prestige look, motion grammar | theme tokens and 1px ring in `Onboarding.tsx:119-140`, `Tracks.tsx:110-131`, `GoalChoice.tsx:38-45`; no animation; screenshots in T015 `3c7ffe5` and T019–T021 | pass |
| FR-011 2 reserved new slots | `session.ts` `buildSession` (T006 `e1afba7`); `session.test.ts:224,229,234,239` | pass |
| FR-012 profile menu from avatar on every day screen | `App.tsx:120-126,136`; `Done.tsx:110-128,142`; `app.test.tsx:203` on Session, Done, NothingDue | pass |
| SC-001 median < 60 s, 5 outside people | `first_card_ms` at `App.tsx:88-99` (T012 `6ee3bbc`, one AVD run 9,375 ms); T024 open | pending-user |
| SC-002 36 track × goal start levels | `session.test.ts:128` (asserts `checked === 36`, level and intent) | pass |
| SC-003 removed track absent 30 days | `session-sim.test.ts:57` (days 2–31 hold no postgres card) | pass |
| SC-004 exactly 2 new + 10 most overdue | `session.test.ts:224` | pass |
| US1 AS1 track list, no sign-in | `app.test.tsx:162`; T015 | pass |
| US1 AS2 exactly 12 launch tracks | `onboarding.test.tsx:18`; `session.test.ts:130` held absent | pass |
| US1 AS3 goal with one-line meaning, none preselected | `GoalChoice.tsx:6-10` copy matches `CONTEXT.md:42`; `onboarding.test.tsx:37` | pass |
| US1 AS4 confirm builds today's session, first card shown | `app.test.tsx:170` | pass |
| US1 AS5 first new card at goal's start level | `session.test.ts:128`; T015 Kubernetes + Learn gave `kubernetes-L1-01-pods-basics-q01` | pass |
| US2 AS1 change goal from profile → tracks | `tracks.test.tsx:34`; `app.test.tsx:214` path via avatar | pass |
| US2 AS2 new cards follow new goal | `session-sim.test.ts:75` (new cards L3+); T020 (next day 2 new L3) | pass |
| US2 AS3 lower cards keep coming back | `session-sim.test.ts:75` (introduced L2 still due); T020 (10 due L2) | pass |
| US3 AS1 add under cap, active next session | `tracks.test.tsx:71`; T021 `dab3f9c` (postgres L1 next day) | pass |
| US3 AS2 cap reached: says so, adds nothing | `tracks.test.tsx:60` | pass |
| US3 AS3 removed track's cards gone | `tracks.test.tsx:50`; `session-sim.test.ts:57`; T021 | pass |
| US3 AS4 last track cannot be removed | `Tracks.tsx:28,63`; `tracks.test.tsx:43` | pass |
| US3 AS5 re-add resumes old schedule | `session-sim.test.ts:62`; `db.test.ts:194` keeps `card_state`; T021 | pass |
| Edge: today's session already built | `app.test.tsx:214`; onboarding exception `app.test.tsx:170` | pass |
| Edge: app killed during onboarding | picks only in state (`Onboarding.tsx:22-25`); `e2e/onboarding.yaml:18-28` (T014 `d68927f`) | pass |
| Edge: existing installs with dev default | `migrations.test.ts:102`; T002 `0603d30` on AVD (v2, 0 tracks, 12 reviews kept) | pass |
| Edge: track retired after pick | effective tracks `App.tsx:41,48`; only-track case `app.test.tsx:184`; saved-session guard `app.test.tsx:238,248` | pass |
| Edge: track runs out of new cards | `session.test.ts:110` | pass |
| Edge: held tracks never listed | `session.test.ts:130`; `build_content.py` `held` | pass |
| Decision 1 cap 3 | `MAX_TRACKS` `Onboarding.tsx:7`, used by `Tracks.tsx:6`; `onboarding.test.tsx:24`, `tracks.test.tsx:60` | pass |
| Decision 2 goal change keeps lower cards | `session-sim.test.ts:75` | pass |
| Decision 3 re-add resumes | `session-sim.test.ts:62`; T021 | pass |
| Decision 4 due pooled, most overdue first | `session.test.ts:159,177` (cross-track order by overdue) | pass |
| Decision 5 onboarding median < 60 s | as SC-001 | pending-user |
| Decision 6 2 reserved new slots | as FR-011 | pass |

Result: 39 pass, 2 pending-user (SC-001 and Decision 5, both closed by T024), 0 gaps.

Note, not a gap: when onboarding reopens because the only track was retired, today's already-saved session stays (FR-006); the guard shows its surviving cards or `NothingDue`, and the new picks take effect from the next day.
