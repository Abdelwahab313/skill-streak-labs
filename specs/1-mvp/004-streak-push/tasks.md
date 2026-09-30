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
| **C2. Shared flows + reminder** | `packages/app/src/flows/{streak,reminder}.ts`, `packages/app/src/index.ts`, `packages/app/test/{streak,reminder}.test.ts`, `apps/mobile/src/reminder.ts`, `apps/mobile/test/reminder.test.ts`, `apps/mobile/{package.json,app.json}`, `pnpm-lock.yaml`, `docs/design/copy/{terminal,plain}.json`, `docs/design/states.md`, `packages/app/test/copy.test.ts` | T014–T017, T030 |
| **D. Screens** | `apps/mobile/src/screens/{Done,Profile}.tsx`, `apps/mobile/src/components/ReminderRow.tsx`, `apps/mobile/App.tsx`, `apps/mobile/test/{done,profile,app}.test.tsx` | T018–T020 |
| **E. Device** | AVD runs; measurement rows here; plan.md Claims rows | T022–T026 |
| **Final** | this file | T028, T029 (owner) |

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

- [x] T022 [device] [US1] Rebuild the dev build (native modules). Spec US1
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
  stays on the previous day until Done mounts after `not now`). Sign-in half
  done 2026-09-30, stand-in sign-in; the live Supabase run is 003 T031. A
  local-only stand-in outside the tree (as 006 T021) served supabase-js's
  email-code endpoints and the JWKS on host port 9998 (any email, code
  `123456`, ES256 tokens, `iss http://localhost:9998/auth/v1`); API built
  from `HEAD` (`870a829`) in a detached worktree against a separate `lane_g`
  database in `ss-pg`; Metro with `EXPO_PUBLIC_API_URL=http://10.0.2.2:8080`,
  `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:9998`; no product code changed.
  The server's `today` is the host clock, so the 3 days end on the real
  date: fresh install go/refresh, API port black-holed with `iptables`,
  emulator days 2026-09-28, 09-29 (`adb shell date`, 10:00) and 09-30 (real
  time); Done read `uptime 1d`, `2d`, `3d` (runs `2026-09-30_223658`,
  `_224106`, `_224507`). Before the network: `lane_g` 0 `install`, 0
  `install_day_done`, 0 `learner`; device sessions 09-28 … 09-30 done,
  `synced = 0`, `install_synced = 0`, install `c985a653`. Black hole
  removed, run `_224927`: launch read `uptime 3d`, Profile `uptime 3d`,
  sign-in from `profile-account` with `t022@standin.example` (stand-in:
  `/otp`, then `/verify` → sub `1cb26c54`), `work-skip`, Profile still
  `uptime 3d`, Done still `uptime 3d`. `psql`: the 3 `install_day_done`
  rows arrived unsigned at 19:49:39Z, before the link (`install.linked_at`
  19:50:02.012Z, learner `1cb26c54`), so `PUT /v1/me` counted them; the
  learner sync followed at 19:50:02.107Z (3 done `daily_session` rows, 36
  `review`); the `LearnerDayRecords` query in `psql` gives 09-28, 09-29,
  09-30 done. Device `kv.streak_server` = `{"days":3,"freezes":1,
  "longest":3,"last_done_day":"2026-09-30","extended_today":true,
  "restarts":0}`, `kv.learner_id` = `1cb26c54…`, every session and review
  `synced = 1`; a second `PUT /v1/me` for the install by `curl` with a
  stand-in token returned the same `streak` (`days 3`, `days_done 3`). No
  `streak_diff` line in `logcat` (device and server agree: edge case
  "Sign-in after unsigned days").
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
- [ ] T029 **User-owned decision** (gap from the T028 walk). SC-003's "one
  notification arrives within 60 s of that time": on the AVD the reminder
  posted 50 s, 87 s and 85 s after 19:00 (T023), because Android holds the
  one-shot as an inexact `RTC_WAKEUP` alarm (`window=+49s`,
  `maxWhenElapsed=+1m50s`) and 004 does not request `SCHEDULE_EXACT_ALARM`
  (research.md:18). Decide whether SC-003's bound becomes a looser one (for
  example "within 2 minutes", which all three runs met and the alarm window
  bounds), or the app requests the exact-alarm permission (a new permission,
  and FR-005, FR-008 and research.md change with it). **Verify**: SC-003
  carries the final wording, the T028 row for SC-003 reads pass, and T023 can
  be ticked.
- [x] T030 [US4] (gap from the T028 walk) The sync fallback of FR-006 and
  FR-009 is not wired on the device: after a sync, `assertReminder` decides
  "today is done" from this install's `session.done_at` or
  `kv.day_done_remote` only (`apps/mobile/src/reminder.ts:54`), and
  `kv.day_done_remote` is set only by the silent push (`reminder.ts:128`).
  The sync response's `streak.last_done_day` is stored in `kv.streak_server`
  (`packages/store/src/sync.ts:175`) but nothing reads it for the reminder, so
  a day finished on install B leaves today's reminder scheduled on install A
  after A syncs, while the server already marks A's pending cancel `obsolete`
  on A's own sync (`api/push_test.go:198-206`). In `assertNow`, also treat
  today as done when `kv.streak_server` parses and its `last_done_day` is
  today; `reminder.test.ts` case first. **Verify**: `pnpm --filter mobile test
  -- reminder` passes with a case where `kv.streak_server.last_done_day` =
  today leaves today out of the set and one where it is yesterday keeps it;
  `pnpm --filter mobile exec tsc --noEmit` exits 0 (FR-006, FR-009, US4 AS2,
  US4 AS3 fallback). Done 2026-09-30: `assertNow` also counts today done when
  `serverStreak(db)?.last_done_day === today` (`apps/mobile/src/reminder.ts:55`),
  reusing the `kv.streak_server` parser now exported from
  `packages/app/src/flows/streak.ts:17` (field `last_done_day`: `api/streak.go:23`,
  `packages/store/src/sync.ts:25`). Path that re-asserts after a sync: `run()`
  stores the response streak through `adopt(res)` (`packages/store/src/sync.ts:295`,
  `:175`), `syncNow` then calls every `onSynced` listener
  (`packages/store/src/sync.ts:162`), and the app subscribes `assertReminder`
  with `onSynced(assert)` (`apps/mobile/App.tsx:77`). Tests:
  `apps/mobile/test/reminder.test.ts:86` (last done day today: 13 instants from
  12-11; yesterday: 14 from 12-10; failed before the fix with 14) and
  `apps/mobile/test/app.test.tsx:200` (a sync listener firing calls
  `assertReminder` once). `pnpm --filter mobile test -- reminder` 14 pass;
  `pnpm --filter mobile exec tsc --noEmit` exit 0; full `pnpm --filter mobile
  test` 245 pass (22 suites), `pnpm --filter app test` 159 pass (23 files).
  Files: `apps/mobile/src/reminder.ts`, `packages/app/src/flows/streak.ts`,
  `packages/app/src/index.ts`, `apps/mobile/test/reminder.test.ts`,
  `apps/mobile/test/app.test.tsx`.

### Final check (T028 walk, 2026-09-30)

Suites re-run for this walk on `6630ad1` (pnpm through `corepack pnpm`): core
67, app 159, mobile 243, store 84 tests pass; `go -C api test -count=1 -v
./...` ok 17.6 s, 33 top-level tests pass, 0 fail (`TestStreakFixture`,
`TestStreakIgnoresFutureRecords`, `TestInstallStreakPush`, `TestSyncStreak`,
`TestPush`, `TestPushOffSender`, `TestDelete`, `TestMigrations` among them).
The fixture `api/testdata/streak.json` holds 16 histories, run by both
`packages/core/test/streak.test.ts` and `api/streak_test.go`. Commits: T002
`e073190`, T003–T004 `f4c2a14`, T005 `c68f733`, T006 `405ea9b`, T007
`8119abd`, T008 `0a8b1e3`, T009 `68ff822`, T010 `01f25ac`, T011 `99c4647`,
T012 `73fa803`, T013 `5593c95`, T014 `85238b2` (`2e4b15b`), T015 `5d01db5`,
T016 `74da328`, T017 `1e4da6c`, T018 `df05041`, T019 `1865bfb`, T020
`615f3c3`, T021 `8b46b56`, T022 `5cd2727`, T023 `8a121f2`, T024 `89a9086`,
T025 `09f5ae0`, T026 `c85f11b`.

| Item | Result | Evidence |
| --- | --- | --- |
| FR-001 | pass | `packages/core/src/streak.ts:41-103`, `api/streak.go`; 16 fixture histories in both languages (T004, T009); T022 device 1d…5d |
| FR-002 | pass | Server: `TestSyncStreak` both sync responses and `PUT /v1/me` carry one streak (`api/sync_test.go:420-477`, T011); device: `readStreak` shows the live server value and logs `streak_diff` (`packages/app/src/flows/streak.ts:38-41`, `packages/app/test/streak.test.ts:25-47`, T014); `kv.streak_server` stored on sync and `putMe` (`packages/store/src/sync.ts:174-180`, `:316`, T006); T022 sign-in half: `kv.streak_server` `days 3` after sign-in, screen still 3d (stand-in sign-in; live 003 T031) |
| FR-003 | pass | Fixture "missed day covered by the starting freeze", "missed day without a freeze restarts", "a local date skipped by a zone change is a missed day" (T004, T009); T022 12-09 skipped, freeze used |
| FR-004 | pass | `streak.ts:26-28`, `:64-67`; fixture "a freeze is earned on the 7th session", "freezes cap at 2", "a restart, then an earn, then the earned freeze used" (T004, T009) |
| FR-005 | pass | `planReminders` 14 one-shot DATE instants (`packages/app/src/flows/reminder.ts:61-69`, `packages/app/test/reminder.test.ts:19-54`, T015); `assertReminder` at open, after every sync and after a session is done (`apps/mobile/App.tsx:71-78`, `:199-204`, `apps/mobile/test/app.test.tsx:188`, `:479`, `:200`, T020); T023 one notification per day, T026 instants in `dumpsys alarm` |
| FR-006 | pass | Done today on this install drops today (`apps/mobile/src/reminder.ts:55`, `apps/mobile/test/reminder.test.ts:69-84`, T023 12-14 none through 19:05); done on another install drops today after the next sync through `kv.streak_server.last_done_day` (`reminder.ts:55`, `reminder.test.ts:86`, `App.tsx:77` via `onSynced`, `app.test.tsx:200`, T030); through the silent push the handler passes in jest (`reminder.test.ts:156-160`), device delivery pending-user T027 |
| FR-007 | pass | `onReminderOpened` routes a reminder tap to today (`reminder.ts:74-81`, `App.tsx:98`, `reminder.test.ts:182-194`); Done if finished meanwhile through `pickDayScreen` (`App.tsx:81`, `:191`); body "session waiting / today's cards are due", no count or card (`reminder.test.ts:56`); T023 12-13 tap opened `card` |
| FR-008 | pass | `ReminderRow` asks only on switch-on, denied state links to settings (`apps/mobile/test/profile.test.tsx:92-131`, T019); open never asks (`app.test.tsx:188`, T020); T024 on the AVD |
| FR-009 | pass | Server: `cancelOthers` (`api/push.go:115-215`), `TestPush` one cancel to A, none to B, none when A done, past 19:00 or off, one retry, obsolete, `DeviceNotRegistered` (`api/push_test.go:101-227`, T012). Fallback: A's next sync re-asserts and drops today from `kv.streak_server` (`reminder.ts:55`, `App.tsx:77`, `reminder.test.ts:86`, `app.test.tsx:200`, T030); delivery of the silent push to a real device is T027 |
| FR-010 | pass | Done uptime line, tick once, restart and earn wording (`apps/mobile/test/done.test.tsx:57-84`, T018); Profile line and Monday-first week row (`profile.test.tsx:45-64`, T019); no streak under `Session` (T018 verify); T022 device |
| FR-011 | pass | `readStreak` reads local rows only (`streak.ts:35`); T025 `verdict_ms` median 41.5 ms vs 36.0 ms baseline, last answer to Done 178 ms vs 178.0 ms |
| FR-012 | pass | `TestInstallStreakPush` (`api/install_test.go:311-392`, T010); reminder stored and answered (`api/sync_test.go:479-510`, T011); push and reminder sent from the store (`packages/store/src/sync.ts:183-189`, `:267-294`, T006); migration `api/db/migrations/00006_streak_push.sql` (T007) |
| FR-013 | pass | `planReminders` zone change and DST (`packages/app/test/reminder.test.ts:43-54`); `pendingPush` re-sends on a zone change (`packages/store/src/sync.ts:183-189`); T026 07:30 in Cairo, then Tokyo after a foreground |
| FR-014 | pass | `TestDelete` "004 SC-007" (`api/delete_test.go:102-130`, T013); reminder columns live on `learner` (`00006_streak_push.sql:3-5`); `wipeLocal` clears `kv` but `install_id` (`packages/store/src/db.ts:505-510`) and `afterDelete` calls `cancelAllReminders` (`App.tsx:158-163`, `app.test.tsx:863`, T020) |
| SC-001 | pass | 16 histories cover every named case; `pnpm --filter core test` and `TestStreakFixture` pass (T004, T009) |
| SC-002 | pass | T025: `verdict_ms` median 41.5 ms (baseline 36.0), last answer to Done median 178 ms (006 T022 178.0); both within 50 ms |
| SC-003 | gap: T029 | T023: one notification at +50 s, +87 s, +85 s (60 s held once in three); none after a done session through 19:05. Bound needs the owner's call |
| SC-004 | pass | `TestSyncStreak`: installs A and B with different days, install-only record and a nothing-due day; both syncs and `PUT /v1/me` return 5d, 1 freeze, longest 5 (`api/sync_test.go:446-477`, T011); the device shows that value once live (`packages/app/test/streak.test.ts:25-47`). The union value is hand-computed in the test; the TS function is tied to it through the shared fixture, not run on that exact union |
| SC-005 | pass | `TestPush` against the `httptest` provider (`api/push_test.go:101-154`, T012) |
| SC-006 | pass | T024: row read "notifications are off in system settings" with `open settings`; `dumpsys alarm` 0 entries and `kv.reminder_for = none` in place of a `getAllScheduledNotificationsAsync` log line; streak moved to 3d |
| SC-007 | pass | `api/delete_test.go:102-130`: `push_token`, `push_send`, `install_day_empty` gone for A and B, kept for another learner; the reminder goes with the `learner` row (T013) |
| US1 AS1 | pass | `done.test.tsx:57-63` (T018); T022 12-08 `uptime 3d` → `4d` tick |
| US1 AS2 | pass | `useStreak` ticks once per day through `kv.streak_ticked` (`streak.ts:62-65`); T022 reopen 12-08 showed `4d` at once |
| US1 AS3 | pass | T022 with the API port black-holed; FR-011 row |
| US1 AS4 | pass | Fixture "missed day without a freeze restarts"; `done.test.tsx:65-70` restart wording (T018) |
| US2 AS1 | pass | Fixture "missed day covered by the starting freeze"; week-row freeze cell (`profile.test.tsx:45-58`); T022 12-09/12-10 `5d`, `maintenance windows: 0` |
| US2 AS2 | pass | Fixture "two missed days with one freeze" (T004, T009) |
| US2 AS3 | pass | Fixture "a freeze is earned on the 7th session"; `done.test.tsx:71-76` (T018) |
| US2 AS4 | pass | Fixture "freezes cap at 2" (T004, T009) |
| US3 AS1 | pass | T023: exactly one notification each on 12-11, 12-12, 12-13 with the session not done (timing bound is SC-003) |
| US3 AS2 | pass | T023 12-14: done at 10:00, `dumpsys notification` count 0 through 19:05:03 |
| US3 AS3 | pass | T023 12-13 tap opened `card` from Profile; FR-007 row |
| US3 AS4 | pass | `profile.test.tsx:92-131` (undetermined asks from the row, denied links to settings); T024 |
| US3 AS5 | pass | 14 days scheduled ahead (`reminder.test.ts:50-59`); T026 `dumpsys alarm` held instants for 12-28 … 12-30 set on 12-27 |
| US4 AS1 | pass | SC-004 row |
| US4 AS2 | pass | A's sync stores B's day in `kv.streak_server` (`packages/store/src/sync.ts:175`, `:295`), `onSynced` re-asserts (`App.tsx:77`) and `assertNow` leaves today out (`reminder.ts:55`, `reminder.test.ts:86`, `app.test.tsx:200`, T030) |
| US4 AS3 (silent cancel) | pending-user: T027 (009 T003, T013) | Server sends it (`TestPush`, T012); jest handler (`reminder.test.ts:156-160`); a real device pair needs the EAS project id and push credentials |
| US4 AS3 (sync fallback) | pass | Server obsoletes A's pending cancel on A's own sync (`api/push_test.go:198-206`); the same sync cancels today's reminder on A (`reminder.ts:55`, `App.tsx:77`, T030) |
| US5 AS1 | pass | `profile.test.tsx:65-78` steps by 15 min, saves as pending and re-asserts (T019); `api/sync_test.go:479-495` stores it (T011) |
| US5 AS2 | pass | T026 |
| US5 AS3 | pass | Off schedules nothing (`reminder.test.ts:107-121`); server holds off and sends no cancel (`api/push_test.go:144-153`, `sync_test.go:479-495`) |
| Edge: timezone change | pass | Fixture "a local date skipped by a zone change is a missed day", "a repeated local date counts once, done wins over empty"; T026 |
| Edge: travel across midnight mid-session | pass | Only `done_at` counts (`dayRecords`, T005; 001 `done_at` rule); a day without it is missed in the fixture |
| Edge: device clock skew | pass | Both sides count `local_day` values: `LearnerDayRecords` (`api/db/queries/streak.sql`, T008) and `dayRecords` (T005); no clock read in `computeStreak` beyond `today` |
| Edge: missed day while offline | pass | T022 12-09 skipped offline, freeze applied on 12-10 |
| Edge: missed day never observed | pass | Fixture "returning after 30 days away" |
| Edge: notification permission denied | pass | T024; `app.test.tsx:188` opens on onboarding and never calls `requestReminderPermission` |
| Edge: multiple installs per learner | pass | One streak per learner (SC-004); the cancel through a sync passes (T030), through a silent push on a real device is pending-user T027 |
| Edge: sign-in after unsigned days | pass | Server counts install-only days (`TestSignInAfterUnsignedDays`, `TestSyncStreak` install record for 12-03); T022 sign-in half: 3 unsigned `install_day_done` rows before the link, `PUT /v1/me` `days 3`, device 3d, no `streak_diff` |
| Edge: restore on a new phone | pass | `PUT /v1/me` summary carries streak and reminder (`api/sync_test.go:473-477`); `putMe` stores them (`packages/store/src/sync.ts:311-317`) |
| Edge: account switch on one install | pass | `putMe` replaces `kv.streak_server` with the signed-in learner's (`sync.ts:316`); 003 link rules unchanged |
| Edge: account deletion | pass | FR-014 row |
| Edge: app killed or phone restarted | pass | `RECEIVE_BOOT_COMPLETED` in the merged debug manifest (`apps/mobile/android/app/build/intermediates/merged_manifests/debug/processDebugManifest/AndroidManifest.xml:37`); re-assert at every open (`App.tsx:71-78`). A reboot was not exercised on the AVD; iOS not checkable on this Mac |
| Edge: reminder time in the past today | pass | `packages/app/test/reminder.test.ts:28-36` |
| Edge: nothing due today | pass | `todayEmpty` leaves today out (`reminder.ts:56`, `reminder.test.ts:28-36`); fixture "empty days inside a run are skipped", "only empty days" |
| Edge: freeze arithmetic across a restart | pass | Fixture "a restart, then an earn, then the earned freeze used" |

56 rows: 54 pass, 1 pending-user, 1 gap (T029: SC-003).

T028 stays open until T029 (SC-003 wording) is decided; T027 is
pending-user.

---

## Dependencies & execution order

- T001 first. A (T002 → T003 → T004). C1 (T005 → T006) after T004.
- B: T007 → T008 → T009 (needs T002) → T010 → T011 → T012 → T013.
- C2: T014 and T015 after T005; T016 after T015; T017 any time.
- D: T018, T019 after T014, T016, T017; T020 after T016, T006.
- T021 after D and B. E (T022–T026) after T021. T027 after 009 T003/T013.
- T028 last; it closes after T029 (owner) and T030.

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001, FR-003, FR-004 | T002–T004, T009, T022 |
| FR-002 | T006, T011, T014, T022 |
| FR-005 | T015, T016, T020, T023 |
| FR-006 | T015, T016, T020, T023, T030 |
| FR-007 | T020 (today's session is the default view), T023 |
| FR-008 | T016, T019, T024 |
| FR-009 | T006, T012, T027, T030 (sync fallback) |
| FR-010 | T014, T017, T018, T019, T022 |
| FR-011 | T014, T025 |
| FR-012 | T005, T006, T010, T011 |
| FR-013 | T006, T015, T020, T026 |
| FR-014 | T013, T020 |
| SC-001 | T004, T009 |
| SC-002 | T025 |
| SC-003 | T023, T029 |
| SC-004 | T011 |
| SC-005 | T012 |
| SC-006 | T024 |
| SC-007 | T013 |
