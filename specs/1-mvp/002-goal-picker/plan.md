# Implementation Plan: Goal Picker

**Branch**: `main` (no feature branches) | **Date**: 2026-09-27 | **Spec**: [spec.md](./spec.md)

**Status**: Approved 2026-09-27

**Input**: Feature specification from `specs/1-mvp/002-goal-picker/spec.md`

## Summary

A fresh install opens on a two-step onboarding screen: pick 1 to 3 tracks, then
a goal for each. Confirming writes `active_track` and a `track_event` log in one
transaction and builds today's session. After that, a Tracks screen lets the
learner change a goal, add a track or remove one; changes show from the next
local day's session. `buildSession` reserves 2 slots for new cards (FR-011).
The 001 dev default (`go`/`refresh`) goes away. There is no router, no state
library and no new dependency.

## Technical Context

Same as [001 plan.md](../001-daily-loop/plan.md#technical-context): Expo SDK 57,
TypeScript strict, `expo-sqlite` sync API, Vitest for `packages/core`,
`jest-expo` for the app, Maestro on the Android AVD `skillstreak`. There are no
new dependencies.

**Scale/Scope**: 1 core function changed, 3 new screens (Onboarding,
Profile and Tracks), 2 new components (GoalChoice and Avatar), 1 new table,
1 migration runner, 1 build-script line.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. Only `buildSession` changes, inside `packages/core`. |
| II. Thin Go API | N/A. No server in 002. |
| III. Content is versioned data | Pass. Retirement is a build-time exclusion in `scripts/build_content.py`; no content is edited by hand. |
| IV. Minimal diffs | Pass. Migrations are a ~10-line `user_version` runner, not a library (see Design, Database), and screens are swapped by state as in 001. |
| V. Verified or assumed | Pass. The Claims table below tags every claim. |

## Design

### Core (`packages/core/src/session.ts`)

This replaces lines 91-92 (verified 2026-09-27: they take due cards up to
`SESSION_SIZE`, then fill with new cards):

```ts
export const RESERVED_NEW = 2;
// ...
const fresh = newCards(bundle, activeTracks, cardStates, RESERVED_NEW);
const due = dueCards(bundle, activeTracks, cardStates, localDay, timeZone, SESSION_SIZE - fresh.length);
return [...due, ...newCards(bundle, activeTracks, cardStates, SESSION_SIZE - due.length)];
```

- Due and new sets never overlap: new cards exclude `cardStates` keys
  (`session.ts:47`), and due cards come only from `cardStates` (`session.ts:72`).
- The docstring at `session.ts:79-83` is updated to the FR-011 rule, and
  `RESERVED_NEW` is exported from `index.ts`.
- `newCards` runs twice, over 4,417 cards: negligible, and cheaper to read than
  threading a count through.

### Database (`apps/mobile/src/db.ts`)

See [data-model.md](./data-model.md).

- **No migration mechanism exists today.** There is no `user_version` and no
  migration code; `openDb` runs one `SCHEMA` string of `CREATE TABLE IF NOT
  EXISTS` on every launch (`db.ts:5-48`; grep for `user_version|migrat` in
  `apps/mobile/src` returns nothing; verified 2026-09-27).
- **002 adds a versioned runner.** 003 sync will alter existing tables, which
  `IF NOT EXISTS` cannot do, so the mechanism lands now while only dev installs
  exist. `SCHEMA` becomes an ordered `MIGRATIONS: string[]`; `openDb` does:

  ```ts
  const from = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!.user_version;
  MIGRATIONS.slice(from).forEach((sql, i) =>
    db.withTransactionSync(() => {
      db.execSync(sql);
      db.execSync(`PRAGMA user_version = ${from + i + 1}`);
    }),
  );
  ```

  - **Migration 1** is the 001 schema (`db.ts:6-37`) as it is, minus the
    dev seed. It keeps `IF NOT EXISTS`, so dev installs at version 0 that
    already have the tables pass through it unchanged.
  - **Migration 2** creates `track_event` and runs `DELETE FROM active_track`.
    Before 002 the only possible `active_track` row is the dev seed, so an
    unconditional delete is correct and needs no guard.
  - **Rules:** migrations are append-only and forward-only. A shipped entry
    is never edited; a fix is a new entry. Each entry runs in its own
    transaction together with its version bump, so a crash leaves the old
    version and the step reruns on next launch.
- **Dev installs.** Migration 2 sends them through onboarding with no
  reinstall. Their `card_state` and `review` rows stay. If today's session
  already exists, it stays too, and the picks show from tomorrow.
- **New functions, one transaction each, all writing `track_event`:**
  - `completeOnboarding(picks: {track, goal}[], now, timeZone)`
  - `setGoal(track, goal, now, timeZone)`
  - `addTrack(track, goal, now, timeZone)`
  - `removeTrack(track, now, timeZone)`
- The cap and minimum (FR-004) are enforced by the screens against effective
  tracks, not by the database; the functions trust their caller (internal
  code).

### Retirement (`scripts/build_content.py`)

No retire mechanism exists (verified 2026-09-27: only the `held` set at
`build_content.py:257`; `bundle.tracks` is derived from the cards at `:288`).
002 adds a `retired = set()` beside `held` with the same exclusion, so a
retired track drops out of the bundle, and `bundle.tracks` is then exactly the
FR-002 list.

In the app, "effective tracks" (data-model.md) filters `active_track` by
`bundle.tracks`. A retired track's due cards are already skipped, because
`dueCards` maps ids through the bundle (`session.ts:71-73`). If filtering
leaves nothing, the onboarding gate opens (spec edge case).

### App (`apps/mobile`)

- **`App.tsx`** gains a gate.
  - `tracks = getActiveTracks().filter(t => bundle.tracks.includes(t.track))`.
  - If `tracks` is empty, render `Onboarding` and build no session. Today
    `useState(loadToday)` builds a session at first render
    (`App.tsx:46`); that would save an empty session on a fresh install, so the
    initial state becomes `null` when there are no tracks.
  - `loadDay` passes the filtered `tracks` to `buildSession` instead of the raw
    `getActiveTracks()` (`App.tsx:30`).
  - `view: 'today' | 'profile' | 'tracks'` swaps between the day screen, the
    profile menu and the Tracks screen by state, with no router (as in 001).
  - **Missing-card guard** (spec edge case, retired track): the session handed
    to `Session` has its `cardIds` filtered to ids in the bundle. The stored
    row is left as it is. This is safe because `Session` matches reviews to cards
    by id, not position (`Session.tsx:33-35`, verified 2026-09-27), and
    the bundle is fixed for the life of the process. If nothing is left,
    `NothingDue` shows, as for an empty session (`App.tsx:70`).
- **`src/screens/Onboarding.tsx`** has two steps in one component.
  - **Step 1** lists `bundle.tracks` (12 today) in mono, with a counter
    `n / 3`. A 4th tap is ignored and shows `max 3 tracks`.
  - **Step 2** shows one `GoalChoice` per pick, in pick order, with none
    preselected. Confirm is disabled until every pick has a goal.
  - Picks live only in React state until `completeOnboarding`, so a kill
    before confirm saves nothing and the next launch starts over (spec edge
    case).
  - `onConfirm` calls `completeOnboarding`, then `setToday(loadToday())`,
    which builds today's session and shows its first card.
- **`src/components/GoalChoice.tsx`** offers three options: `learn — new to
  me`, `refresh — knew it once, decayed`, `polish — use it daily, keep it
  sharp`. This is the `CONTEXT.md:42` copy, verified 2026-09-27. It is shared
  by Onboarding, Tracks goal change and Tracks add.
- **`src/screens/Tracks.tsx`** (settings) lists the effective tracks in
  position order, each with its `GoalChoice` and a `remove` action.
  - `remove` is disabled when only one track is active (US3 AS4).
  - `add track` lists bundle tracks that are not active. At 3 tracks it shows
    `3 / 3 active — remove one to add another` and adds nothing (US3 AS2).
  - A footer line says `changes apply from tomorrow's session`.
- **Profile menu (FR-012)**: `src/components/Avatar.tsx` is a small square
  button with a `~` glyph (there is no account, so no initials yet; 003
  swaps in initials). It sits at the right of the `Session` header next to the
  verdict dots, and at the top of `Done` and `NothingDue`, as in
  `16fc8d5:mockups/home.html`. It opens `src/screens/Profile.tsx`, a list of rows in
  the `16fc8d5:mockups/settings.html` style with one row in 002: `tracks`, which opens
  Tracks. A `back` row returns to the day screen. 003 and 004 add their rows
  here.
- **Look (FR-010)**: `theme.ts` tokens, 1px `ring` borders and no shadows.
  Selection state changes instantly, and screens hard-cut (design memory
  motion grammar, `theme.ts:24`). There is no new animation, so reduced motion
  needs no handling.
- **SC-001 timing**: `console.log('first_card_ms', …)` measured from App
  module load to the first `Session` render. This follows the 001
  `verdict_ms` pattern (`Session.tsx:56-61`) and is read from `adb logcat`
  during tester runs.

## Verification

| Area | How | Covers |
| --- | --- | --- |
| FR-011 | `packages/core/test/session.test.ts`: 15 due + 5 new gives 10 most overdue + 2 new; 13 due + 1 new gives 11 + 1; 12 due + 0 new gives 12. The existing tests at `:141` and `:159` still pass unchanged (no new cards, and 2 due respectively) | SC-004, FR-011 |
| Start levels on real content | `session.test.ts`: loop the 12 `real.tracks` × 3 goals with empty states, and assert the first id's level equals the start level and the card is eligible | SC-002 |
| Removed track | New `packages/core/test/session-sim.test.ts`: two tracks, answer every card `pass` via `schedule` each day, remove track B after day 1, and assert no B card on days 2–31. Re-add on day 32 and assert B's old `cardStates` due cards return | SC-003, US3 AS3, AS5 |
| Transactions and events | `apps/mobile/test/db.test.ts` (real `node:sqlite`): each function writes its rows and events; a throw inside rolls both back; the `db.test.ts:45` dev-seed case is replaced. Migrations get their own `apps/mobile/test/migrations.test.ts` with a fresh database per case, because `db.test.ts` shares one in-memory database across cases (`db.test.ts:10`, verified 2026-09-27): a fresh DB ends at `user_version` 2 with no active tracks; a DB built from the 001 schema plus seed ends at 2 with no active tracks and its `card_state`/`review` rows intact; a second `openDb` is a no-op; a migration that throws leaves `user_version` unchanged | FR-008, FR-009 |
| Gate and timing | `apps/mobile/test/app.test.tsx`: empty tracks renders Onboarding and `saveSession` is not called; confirm calls `buildSession` with the picks; retired-only tracks renders Onboarding; a settings change leaves today's `session` unchanged; a saved session holding an id missing from the bundle renders its other cards without a crash; the avatar opens Profile and its `tracks` row opens Tracks on each of Session, Done and NothingDue | FR-001, FR-006, FR-012, retired-track edge case |
| Screens | New `apps/mobile/test/onboarding.test.tsx` and `tracks.test.tsx`: 12 tracks listed, 4th pick refused, no goal preselected, confirm disabled until every pick has a goal, remove disabled at 1, add refused at cap | FR-002 to FR-005 |
| On device | AVD `skillstreak`, fresh install, airplane mode: the US1 independent test (Kubernetes + Learn gives a K8s L1 first card). US2 and US3 independent tests, advancing the day by setting the emulator clock | US1 to US3 |
| Kill during onboarding | New `apps/mobile/e2e/onboarding.yaml` (Maestro): pick 2 tracks, kill, relaunch, and assert the track list shows with nothing selected; then complete onboarding and assert a card is on screen | Edge case, US1 AS1 |
| Median < 60 s | `first_card_ms` from 5 outside testers on a fresh install; reuse the 001 T036 cohort | SC-001 |

## Project Structure

```text
specs/1-mvp/002-goal-picker/
├── spec.md
├── plan.md
├── data-model.md
└── tasks.md            # next step, after this plan is approved

packages/core/src/session.ts          # FR-011
packages/core/src/index.ts            # export RESERVED_NEW
packages/core/test/session.test.ts    # SC-002, SC-004
packages/core/test/session-sim.test.ts  # SC-003 (new)
apps/mobile/App.tsx                   # gate, effective tracks, view state
apps/mobile/src/db.ts                 # seed out, track_event, 4 write functions
apps/mobile/src/screens/{Onboarding,Profile,Tracks}.tsx  # new
apps/mobile/src/components/{GoalChoice,Avatar}.tsx       # new
apps/mobile/src/screens/{Done,Session}.tsx           # avatar in header
apps/mobile/test/{db,app}.test.ts(x)                 # extended
apps/mobile/test/{onboarding,tracks}.test.tsx        # new
apps/mobile/test/migrations.test.ts                  # new
apps/mobile/e2e/onboarding.yaml                      # new
apps/mobile/e2e/kill-mid-session.yaml                # passes onboarding first
scripts/build_content.py              # `retired` set
```

## Conflicts found

1. **Docs ahead of code on FR-011.** `001 spec.md` FR-001,
   `001 plan.md:9-10` and `001 data-model.md` "Building a session" already
   state the 10-due cap, but `session.ts:91-92` is still due-first. 002
   implements it, and the 001 docs become true when it lands.
2. **Retirement had no mechanism.** FR-002 and the retired-track edge case
   assume one. This plan adds the `retired` set (build-time exclusion), and
   the missing-card guard in `App.tsx` so a session saved before a retirement
   can't reach the unchecked `cards.get(...) as Card` at `Session.tsx:69`.
3. **Mockups vs spec.** `a71d762:mockups/onboarding.html` says "Pick up to 4" (the
   spec cap is 3). `16fc8d5:mockups/goal.html` uses different goal copy and has a
   `#refresh` preselect deep link (against FR-003). The spec wins; the mockups
   are grooming artifacts.
4. **Mockup settings page is wider than 002.** `16fc8d5:mockups/settings.html` shows
   appearance, schedule, session and account sections. 002 builds only the
   menu shell and the tracks row (FR-012); the rest belong to later features
   or are non-goals (session size).

## Claims

| Claim | Status |
| --- | --- |
| For all 36 track × goal pairs, the first eligible new card is at the goal's start level on the current bundle | Verified 2026-09-27: Python over `apps/mobile/assets/content.json`, 0 mismatches |
| No schema versioning or migration code in the app | Verified: grep `user_version\|migrat` in `apps/mobile/src`, 2026-09-27 |
| Dev seed at `db.ts:39-41`; `active_track` columns at `db.ts:33-37` | Verified 2026-09-27 |
| App builds a session at first render | Verified: `App.tsx:46` `useState(loadToday)`, 2026-09-27 |
| `db.test.ts` runs real SQL on `node:sqlite` | Verified: `apps/mobile/test/db.test.ts:1-30`, 2026-09-27 |
| `bundle.tracks` is derived from the cards, with `held` excluded | Verified: `scripts/build_content.py:257,288`, 2026-09-27 |
| Retired tracks' due cards are dropped from sessions | Verified: `session.ts:71-73` maps ids through the bundle, 2026-09-27 |
| The emulator clock can be moved forward to cross a local day | Assumed; fallback is the emulator DB restore pattern from 001 |
| `first_card_ms` from module load approximates "first open" | Assumed; cold start before JS runs is not counted (see 001 T034) |
| `PRAGMA user_version = n` inside a transaction rolls back with it | Verified 2026-09-27: `migrations.test.ts` "roll back a failing migration together with its version bump" (node:sqlite) |

## Complexity Tracking

No constitution violations.
