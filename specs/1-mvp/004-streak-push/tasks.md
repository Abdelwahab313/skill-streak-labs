# Tasks: Streak and Push

**Input**: `specs/1-mvp/004-streak-push/` — [spec.md](./spec.md),
[plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md)

**Status**: Approved 2026-09-30 (pre-approved chain; ADR-0014, ADR-0015)

**Tests**: included. SC-001, SC-004, SC-005, SC-007 are automated; SC-002,
SC-003, SC-006 run on the AVD. Tests are written before the code they cover
wherever plan.md "Verification" names a test file.

**Rules**: work on `main`, one commit per finished task. Tick a task only
after its **Verify** step passes. If a task has to diverge from the spec,
update `spec.md` in place first (CLAUDE.md). Never `cd`; use `pnpm --filter
<pkg>` and `go -C api`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an
  unfinished task)
- **[Story]**: the spec user story (US1–US5) the task serves
- **[device]**: needs the AVD `skillstreak`, the emulator clock or Maestro;
  run by the device lane only
- **User-owned**: needs an account or device only the user has

## Path conventions

pnpm workspace: `packages/core/`, `packages/app/` (011 shared layer),
`apps/mobile/`. Go API in `api/`; Go tests use testcontainers against Docker
(003 quickstart). On-device checks: AVD `skillstreak`, debug dev build
(`pnpm --filter mobile exec expo run:android`), local API at
`http://10.0.2.2:8080` with `PUSH_PROVIDER=off`, emulator clock moves as in
005.

## File ownership

| Set | Files | Tasks |
| --- | --- | --- |
| **A. Core streak + fixture** | `packages/core/src/{streak,index}.ts`, `packages/core/scripts/streak.ts`, `packages/core/test/streak.test.ts`, `api/testdata/streak.json` | T002–T004 |
| **C1. Mobile store** | `apps/mobile/src/{db,sync}.ts`, `apps/mobile/test/{db,sync}.test.ts`, `packages/app/src/ports.ts` (one method, two `Me` fields), `packages/app/test/fakes.ts` | T005–T006 |
| **B. Go** | `api/db/migrations/00006_streak_push.sql`, `api/db/queries/{streak,push}.sql`, `api/db/sqlc/*`, `api/{streak,push,install,handlers,main}.go`, `api/{streak,push,install,sync,delete,main}_test.go` | T007–T013 |
| **C2. Shared flows + reminder** | `packages/app/src/flows/{streak,reminder}.ts`, `packages/app/src/index.ts`, `packages/app/test/{streak,reminder}.test.ts`, `apps/mobile/src/reminder.ts`, `apps/mobile/test/reminder.test.ts`, `apps/mobile/{package.json,app.json}`, `pnpm-lock.yaml`, `docs/design/copy/{terminal,plain}.json`, `docs/design/states.md`, `packages/app/test/copy.test.ts` | T014–T017 |
| **D. Screens** | `apps/mobile/src/screens/{Done,Profile}.tsx`, `apps/mobile/src/components/ReminderRow.tsx`, `apps/mobile/App.tsx`, `apps/mobile/test/{done,profile,app}.test.tsx` | T018–T020 |
| **E. Device** | AVD runs; measurement rows here; plan.md Claims rows | T022–T026 |
| **Final** | this file | T028 |

A first; C1 right after A so 012's move of `db.ts`/`sync.ts` into
`packages/store` carries the 004 additions. B after A. C2 after A and C1. D
after C2. E after D and the T021 gate.

---

## Phase 1: Plan fit

- [x] T001 Bring plan.md and data-model.md in line with the tree as it
  stands on 2026-09-30: the migration is `00006_streak_push.sql` (00001–00005
  exist); the decisions of `reminder.ts` and the streak read live in
  `packages/app/src/flows/{reminder,streak}.ts` (011 handoff); `StoragePort`
  gains `dayRecords()`; the reminder is a rolling set of one-shot DATE
  notifications, one per coming local day, because a DAILY trigger cannot skip
  a day already done (spec FR-005 updated in place first). **Verify**:
  `grep -n 00004_streak plan.md data-model.md` is empty; spec FR-005,
  plan.md "Device reminder" and data-model.md "Device" describe the same
  mechanism.

## Phase 2: Core streak (owner: A)

- [x] T002 [US1] [US2] Create `packages/core/scripts/streak.ts` writing
  `api/testdata/streak.json`: a list of `{ name, today, records, expected:
  { days, freezes, longest, last_done_day, extended_today, week } }` with the
  expectations written by hand for every SC-001 history (plain run; missed
  day with a freeze; without; two missed with one freeze; empty days inside a
  run; the earn on the 7th; the cap at 2; a restart then an earn; a skipped
  local date after a zone change; a repeated local date; today not yet done;
  days before the first record; empty history). **Verify**: `pnpm --filter
  core exec tsx scripts/streak.ts` writes the file; running it twice gives a
  byte-identical file.
- [x] T003 [US1] [US2] Create `packages/core/test/streak.test.ts` over
  `api/testdata/streak.json`. **Verify**: `pnpm --filter core test -- streak`
  fails only on the missing module.
- [x] T004 [US1] [US2] Create `packages/core/src/streak.ts`
  (`computeStreak`, `DayRecord`, `Streak`, `WeekCell`) per data-model.md "The
  streak function"; export from `src/index.ts`. **Verify**: `pnpm --filter
  core test` passes; `pnpm --filter core exec tsc --noEmit` exits 0
  (FR-001, FR-003, FR-004, SC-001 TS half).

## Phase 3: Mobile store (owner: C1) — lands early for 012

- [x] T005 [US1] [US4] `db.ts`: `dayRecords()` (done_at → `done`, `card_ids
  = '[]'` → `empty`); `pendingInstallBatch` also returns `empty_days`
  (empty sessions with `install_synced = 0`); `markInstallSynced` marks them.
  Add `dayRecords(): DayRecord[]` to `StoragePort` and the fake; `Me.summary`
  gains optional `streak` and `reminder`. Tests in `db.test.ts` first.
  **Verify**: `pnpm --filter mobile test -- db` passes; `pnpm --filter app
  typecheck` and `pnpm --filter mobile exec tsc --noEmit` exit 0 (FR-003,
  FR-012).
- [x] T006 [US1] [US4] [US5] `sync.ts`: the install batch sends `empty_days`
  and `push` (when `kv.push_token` differs from `kv.push_token_sent` or the
  zone changed; `push_token_sent`/`push_tz_sent` set on 200); the learner batch
  sends `reminder` while `kv.reminder_dirty` is `'1'`; a 200 stores
  `streak` in `kv.streak_server` and, unless a local change is pending,
  `reminder` in `kv.reminder_on`/`reminder_minute`; `putMe` stores the same; `onSynced(listener)`
  fires after every successful run. Tests in `sync.test.ts` first.
  **Verify**: `pnpm --filter mobile test -- sync` passes; tsc exits 0
  (FR-002, FR-009 fallback, FR-012, FR-013).

## Phase 4: Go (owner: B)

- [x] T007 [US1] [US4] Migration `api/db/migrations/00006_streak_push.sql`
  per data-model.md. **Verify**: `go -C api test -run TestMigrations ./...`
  passes (up, down to 5, up; `main_test.go`).
- [x] T008 [US1] [US4] Queries `api/db/queries/streak.sql`
  (`LearnerDayRecords`, `SetReminder`, `GetReminder`) and `push.sql`
  (`UpsertPushToken`, `InsertEmptyDay`, `InstallToken`, `CancelTargets`,
  `InsertPushSend`, `PendingPushSends`, `UpdatePushSend`, `ObsoletePushSends`,
  `DisablePushToken`, `DeletePushTokens`, `DeletePushSends`,
  `DeleteEmptyDays`); `sqlc generate`. **Verify**: `go -C api build
  ./...` and `go -C api vet ./...` exit 0.
- [x] T009 [US1] [US2] `api/streak.go` mirror of `computeStreak`;
  `api/streak_test.go` runs every case of `testdata/streak.json`. **Verify**:
  `go -C api test -run TestStreak ./...` passes (SC-001 Go half).
- [x] T010 [US1] [US4] `install.go`: validate and store `empty_days` (≤ 500,
  dates, no repeats) and `push` (token 1–512, platform, zone) per
  contracts/api.md; tests in `install_test.go` first. **Verify**: `go -C api
  test -run TestInstall ./...` passes (FR-012).
- [x] T011 [US1] [US4] [US5] `postSync` stores `reminder` and answers
  `streak` and `reminder`; `putMe` summary adds both; `sync_test.go`: two
  installs of one learner with different days, both sync responses and
  `PUT /v1/me` carry the same streak equal to `computeStreak` on the union.
  **Verify**: `go -C api test -run 'TestSync|TestMe' ./...` passes (FR-002,
  FR-012, SC-004).
- [x] T012 [US4] `push.go`: `pushSender` with `expoSender` (5 s, ≤ 100 per
  request, optional bearer `EXPO_ACCESS_TOKEN`) and `offSender`
  (`PUSH_PROVIDER=off`); the silent-cancel step and the one retry per
  contracts/api.md; `DeviceNotRegistered` disables the token. `push_test.go`
  against an `httptest` provider. **Verify**: `go -C api test -run TestPush
  ./...` passes: B finishes today → exactly one message to A's token, none to
  B's, none when A already finished or A's reminder time has passed; a 500
  leaves `pending` with 1 attempt and the next sync sends once more; a past
  day becomes `obsolete` (FR-009, SC-005).
- [x] T013 [US4] `deleteLearner` deletes `push_token`, `push_send`,
  `install_day_empty` of erased installs; `delete_test.go` case. **Verify**:
  `go -C api test -run TestDelete ./...` passes (FR-014, SC-007).

## Phase 5: Shared flows, reminder module, copy (owner: C2)

- [x] T014 [US1] [US2] `packages/app/src/flows/streak.ts`: `readStreak(storage,
  today, log)` (device value from `dayRecords()`; the server value from
  `kv.streak_server` while its `last_done_day` is today or yesterday and not
  older than the device's; a difference goes to `ports.log('streak_diff', …)`), `useStreak`
  (tick once per day through `kv.streak_ticked`). Tests first in
  `packages/app/test/streak.test.ts`. **Verify**: `pnpm --filter app test`,
  `lint`, `typecheck` pass (FR-002, FR-010 tick-once, FR-011).
- [x] T015 [US3] [US5] `packages/app/src/flows/reminder.ts`: pure
  `planReminders({ on, minute, permission, today, todayDone, todayEmpty, now,
  timeZone })` → the instants of the next 14 local days at `minute` (today
  only when not done, not empty and the time is still ahead), and the
  `reminder_for` key; `readReminder`/`saveReminder` for the setting (a save
  sets `reminder_dirty`). Tests first (DST day, zone change, time in the
  past, off, denied). **Verify**: `pnpm --filter app test -- reminder` passes
  (FR-005, FR-006, FR-013).
- [x] T016 [US3] `npx expo install expo-notifications expo-task-manager`
  in `apps/mobile`, the config plugin in `app.json`; `apps/mobile/src/reminder.ts`
  (the only import of both): `assertReminder`, `requestReminderPermission`,
  `reminderPermission`, `registerPush`, `cancelAllReminders`, the `day_done`
  background task. `reminder.test.ts` first (module mocked). **Verify**:
  `pnpm --filter mobile test -- reminder` passes; tsc exits 0; the lockfile
  diff holds only the new packages (FR-005–FR-008).
- [x] T017 [P] [US1] [US3] Copy keys `streak.*`, `reminder.*` in both maps
  (Terminal: uptime, maintenance window, restart; Plain: streak, freeze,
  missed day), a copy test case (Plain free of `uptime`, `✔`, `exit`; neither
  map has `!`), and the Done-uptime, week-row and reminder-row states in
  `docs/design/states.md`. **Verify**: `pnpm --filter app test -- copy`
  passes; `grep -c '| |' docs/design/states.md` is 0.

## Phase 6: Screens (owner: D)

- [x] T018 [US1] [US2] `Done.tsx`: the uptime line under the summary, the
  freeze count and longest; the tick (N−1 → N, 180 ms accent, starts 750 ms
  after the seal, no spring, skipped under reduced motion) only when
  `useStreak().tick`; restart wording when the run restarted. `done.test.tsx`
  first. **Verify**: `pnpm --filter mobile test -- done session render-all`
  passes; no streak text under `Session` (FR-010, US1 AS1–AS4, US2 AS1).
- [x] T019 [US2] [US3] [US5] `Profile.tsx`: the uptime line, the week row
  (seven cells), `ReminderRow` (`testID="reminder"`, on/off, `19:00` with
  −15/+15 steps, denied state with `Linking.openSettings()`); the permission is
  asked from the row only. `profile.test.tsx` first. **Verify**: `pnpm
  --filter mobile test -- profile` passes (FR-008, FR-010, US3 AS4, US5
  AS1, AS3).
- [x] T020 [US3] [US4] `App.tsx`: `assertReminder` at open, after a session is
  done and on `onSynced` (the app syncs on open and every foreground, and
  `onSynced` fires even offline); the setting change asserts from `ReminderRow`;
  `registerPush` once the permission is granted; `wipeLocal` paths call
  `cancelAllReminders`. `app.test.tsx` cases first; onboarding never asks the
  permission. **Verify**: `pnpm --filter mobile test -- app` passes (FR-005,
  FR-006, FR-008, FR-013, FR-014).
- [x] T021 Whole-workspace gate: `pnpm -r test`, `pnpm --filter app lint`,
  `pnpm --filter app typecheck`, `pnpm --filter mobile exec tsc --noEmit`,
  `pnpm --filter core exec tsc --noEmit`, `go -C api vet ./...`, `go -C api
  test ./...`. **Verify**: all exit 0; counts recorded here. Done 2026-09-30
  on `615f3c3` (pnpm run through `corepack pnpm`, 10.23.0): core 67, app 145,
  store 80, web 90, mobile 214 tests; lint, the three typechecks and `pnpm
  --filter web typecheck` exit 0; `go -C api test -count=1 ./...` ok 5.2 s.

## Phase 7: Device (owner: E)

- [ ] T022 [device] [US1] Rebuild the dev build (native modules). Spec US1
  independent test: fresh install, API port black-holed, 3 scripted days;
  Done shows 1d, 2d, 3d, the tick only on the extending Done (reopen the
  same day: no tick); Profile 3d; then network on, sign in, `psql` streak 3
  through `PUT /v1/me` and the screen still 3d. **Verify**: every step
  observed and recorded here (US1 AS1–AS4, US2 via a missed day with 1
  freeze). Offline half done 2026-09-30 on the AVD dev build (native modules
  rebuilt), API port black-holed with `iptables`, fresh install go/refresh,
  emulator days 2026-12-05 … 12-10: Done read `uptime 1d`, `2d`, `3d`, `4d`
  on consecutive days; on 12-08 Maestro saw `uptime 3d` right after the seal,
  then `uptime 4d` (the tick); reopening 12-08 showed `uptime 4d` at once and
  never `3d`, `streak_ticked` = `2026-12-08`; Profile read `uptime 4d |
  longest 4d | 0 restarts | maintenance windows: 1`. US2: 12-09 skipped,
  12-10 done → `uptime 5d | longest 5d | maintenance windows: 0` (the one
  freeze covered the missed day). The sign-in prompt comes before Done each
  day while signed out; the tick is not consumed behind it (`streak_ticked`
  stays on the previous day until Done mounts after `not now`). **Open**:
  the sign-in half (`PUT /v1/me` streak in `psql`) needs 003 T001.
- [ ] T023 [device] [US3] SC-003: reminder 2 minutes ahead, session not done
  → one notification within 60 s, tap opens today's session; next scripted
  day, done 1 minute before → none within 5 minutes. **Verify**: observed;
  `adb shell dumpsys notification` output noted here. Run 2026-09-30 on the AVD dev build: one
  notification per day at 19:00 with the session not done, posted at
  19:00:50 (12-11), 19:01:27 (12-12), 19:01:25 (12-13, `when=1797181285447`):
  Android holds the one-shot as an inexact `RTC_WAKEUP` (`dumpsys alarm`:
  `window=+49s`, `maxWhenElapsed=+1m50s`), so the 60 s bound held once in
  three. **Open for the coordinator**: SC-003's 60 s cannot hold without the
  exact-alarm permission 004 declined; the spec bound needs the owner's call
  (for example "within 2 minutes"). Fixed on the way: the notification went to
  Expo's fallback channel whenever the permission was already granted (the
  channel was created only in `requestReminderPermission`), so `assertReminder`
  now creates the `reminder` channel before scheduling; 12-13 posted on
  `channel=reminder`. A tap opened the app where it was left (Profile); a
  reminder tap now routes to today (`onReminderOpened`), and on 12-13 it opened
  `card` from Profile. 12-14: session done at 10:00, clock to 18:59, no
  notification through 19:05:03 (`dumpsys notification` count 0).
- [x] T024 [device] [US3] SC-006: deny the permission → the row says so,
  `getAllScheduledNotificationsAsync` is empty (log line), the streak still
  updates. **Verify**: observed and recorded. Done 2026-09-30 on the AVD dev build:
  `POST_NOTIFICATIONS` revoked with `user-set user-fixed` (Maestro's
  `launchApp` grants every permission unless told
  `permissions: { notifications: deny }`, which the runs use). Profile's row
  read "notifications are off in system settings" with `open settings`
  (`reminder-denied`, `reminder-settings`); nothing scheduled: `dumpsys alarm`
  0 entries for the package and `kv.reminder_for = none` (in place of a
  `getAllScheduledNotificationsAsync` log line, which the app does not
  print); on 2026-12-16 a session done with the permission denied moved Done
  to `uptime 3d`.
- [x] T025 [device] [US1] SC-002: 20 answers with streak and reminder on,
  `verdict_ms` median and last-answer-to-Done against the 011 T037 baseline.
  **Verify**: within 50 ms; numbers recorded here and in plan.md Claims. Done 2026-09-30 on the AVD dev build,
  reminder on with the permission granted, sync on, 5 scripted days
  (2026-12-22 … 12-26, `answer-session-continue.yaml`) with
  `signin_prompt_day` seeded so the sign-in prompt does not sit between the
  last answer and Done: `verdict_ms` first 20 median 41.5 ms (all 60: 48.5)
  against the 36.0 ms guard baseline; last-answer-to-Done (temporary
  `done_ms`, removed) 329, 178, 174, 178, 203 ms, median 178 ms, equal to 006
  T022's 178.0 ms. A first run without the seed measured about 9.6 s: that is
  the prompt waiting for Maestro's `not now`, not the streak.
- [x] T026 [device] [US5] Zone change: set 07:30, change the emulator zone,
  foreground → the scheduled instants are 07:30 in the new zone (log line).
  **Verify**: observed and recorded (US5 AS2, FR-013). Done 2026-09-30 on the AVD dev build:
  reminder minute 450 seeded in `kv` (the row steps by 15 minutes), emulator
  2026-12-27 12:00 Africa/Cairo: `dumpsys alarm` instants 1798435800000,
  1798522200000, 1798608600000 = 07:30+02:00 on 12-28 … 12-30. Zone changed
  to Asia/Tokyo (`service call alarm 3 s16`), app brought back without a
  restart (same pid 11157): instants 1798410600000, 1798497000000,
  1798583400000 = 07:30+09:00 on 12-28 … 12-30; `kv.reminder_for =
  2026-12-28@Asia/Tokyo@450`, `kv.tz = Asia/Tokyo`. Zone restored after.
- [ ] T027 **User-owned / pending-device**: the silent cancel on a real
  device pair needs the EAS project id and push credentials (009 T003,
  T013) and two signed-in installs. **Verify**: install B finishes today,
  install A's pending notification for today disappears without opening A
  (US4 AS3).

## Phase 8: Final check

- [ ] T028 Final check: walk every FR-001…FR-014, SC-001…SC-007, each user
  story's acceptance scenarios and each edge case in spec.md against the
  build and the task verifications above; write a "Final check" table here,
  one row per item (pass, pending-device with the task, or gap). **Verify**:
  every item traced; any gap becomes a new task before 004 is called done.

---

## Dependencies & execution order

- T001 first. A (T002 → T003 → T004). C1 (T005 → T006) after T004.
- B: T007 → T008 → T009 (needs T002) → T010 → T011 → T012 → T013.
- C2: T014 and T015 after T005; T016 after T015; T017 any time.
- D: T018, T019 after T014, T016, T017; T020 after T016, T006.
- T021 after D and B. E (T022–T026) after T021. T027 after 009 T003/T013.
- T028 last.

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001, FR-003, FR-004 | T002–T004, T009, T022 |
| FR-002 | T006, T011, T014, T022 |
| FR-005, FR-006 | T015, T016, T020, T023 |
| FR-007 | T020 (today's session is the default view), T023 |
| FR-008 | T016, T019, T024 |
| FR-009 | T006 (sync fallback), T012, T027 |
| FR-010 | T014, T017, T018, T019, T022 |
| FR-011 | T014, T025 |
| FR-012 | T005, T006, T010, T011 |
| FR-013 | T006, T015, T020, T026 |
| FR-014 | T013, T020 |
| SC-001 | T004, T009 |
| SC-002 | T025 |
| SC-003 | T023 |
| SC-004 | T011 |
| SC-005 | T012 |
| SC-006 | T024 |
| SC-007 | T013 |
