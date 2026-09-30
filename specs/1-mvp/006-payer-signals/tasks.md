# Tasks: Payer Signals

**Input**: `specs/1-mvp/006-payer-signals/` — [spec.md](./spec.md),
[plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/flows.ts](./contracts/flows.ts)

**Status**: Approved 2026-09-29 (pre-approved chain)

**Tests**: included. Every SC is an automated check except SC-008 (device
timing) and the two on-device story runs; CLAUDE.md requires every task to
name its verification. Tests are written before the code they cover wherever
plan.md "Verification" names a test file.

**Rules**: work on `main`, one commit per finished task. Tick a task only
after its **Verify** step passes. If a task has to diverge from the spec,
update `spec.md` in place first (CLAUDE.md). When a task turns an Assumed row
in plan.md Claims into a measurement, update that row in place. Never `cd`;
use `pnpm --filter <pkg>` and `go -C api`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an
  unfinished task)
- **[Story]**: the spec user story (US1–US4) the task serves
- **User-owned**: needs an account, payment or device only the user has.
  **There are none in 006**: every check runs against the local API, the
  Android AVD `skillstreak`, and the test suites. No outside account, key or
  store is touched.

## Path conventions

pnpm workspace: `packages/app/` (shared headless layer, from 011),
`packages/core/`, `apps/mobile/` (Expo app). Go API in `api/` (`go -C api …`).
On-device checks: the AVD `skillstreak`, debug dev build
(`pnpm --filter mobile exec expo run:android`), local API at
`http://10.0.2.2:8080`. Multi-day checks move the emulator clock (005
pattern). Device DB pulls: `adb exec-out run-as com.skillstreak.mobile cat
files/SQLite/skillstreak.db > /tmp/ss.db`, then `sqlite3 /tmp/ss.db …`. Server
checks: `psql "$DATABASE_URL"`. Network black-holing on the AVD: the 005
`iptables … --dport 8080 -j DROP` pattern (005 spec Claims, SC-009 row).

## Dependency on 011 (explicit)

006 builds on the shared layer and cannot start before these 011 tasks
(`specs/1-mvp/011-shared-layer/tasks.md`) are ticked:

| 006 needs | 011 task | Why |
| --- | --- | --- |
| the package, its lint, `pnpm install` done | T002, T003, T004 | 006 adds a dependency and two flow files to it |
| `docs/design/copy/{terminal,plain}.json`, `useCopy`, `copy.test.ts` | T007 | 006 adds 18 keys and extends the key test |
| `docs/design/states.md` | T008 | 006 adds rows |
| `packages/app/src/ports.ts`, `test/fakes.ts` | T009 | 006 adds three methods to `StoragePort` and to the fake |
| `flows/done.ts` exports | T015 | the Done screen renders 006's card next to them |
| `useAfterSignIn.run()`, `useAccount` | T018, T019 | the work-email step hangs off the after-sign-in path; the Account row |
| `src/index.ts` exports everything | T021 | 006 re-exports through it |
| `apps/mobile/src/ports.ts`, `db satisfies StoragePort` | T022 | the mobile port must compile with the three added methods |
| `components/Button.tsx` | T024 | the card's two buttons |
| `Done.tsx` on hooks | T027 | 006 edits the migrated file, not the old one |
| `Account.tsx` on `useAccount` | T028 | 006 adds a row to the migrated file |
| `App.tsx` on `useAfterSignIn`, `SkinContext.Provider` | T030 | 006 adds the `workemail` view at the path's two ends |

Phases 2 (shared flows) and 3 (copy, guide) need 011 T002–T004, T007–T009,
T015, T018, T019, T021. Phase 5 (mobile) needs 011 T022, T024, T027, T028,
T030 as well. Phase 4 (the Go test) needs nothing from 011 and can run today.
If 004 lands its Done-screen block before T015 here, the card stays the last
child; if after, 004 inserts above it (spec Assumptions).

## File ownership (for parallel agents)

| Owner | Files | Tasks |
| --- | --- | --- |
| **A. Shared flows** | `packages/app/package.json`, `pnpm-lock.yaml`, `packages/app/src/ports.ts` (3 lines), `packages/app/src/flows/{email,doors,workEmail}.ts`, `packages/app/src/index.ts` (exports), `packages/app/test/{email,doors,doors.hook,workEmail,workEmail.hook}.test.*`, `packages/app/test/{fakes,boundary,copy}.*` (extended) | T001–T010 |
| **B. Copy and guide** | `docs/design/copy/{terminal,plain}.json`, `docs/design/{states,README}.md` | T011–T012 |
| **C. Mobile** | `apps/mobile/App.tsx`, `apps/mobile/src/screens/{Done,WorkEmail,Account}.tsx`, `apps/mobile/test/{done,workemail,app,account,db}.test.*`, `apps/mobile/e2e/fake-door.yaml` | T014–T019 |
| **D. Go test** | `api/metrics_test.go` | T013 |
| **E. Device** | AVD runs; measurement rows here; plan.md Claims rows | T020–T023 |
| **Final** | this file | T024 |

B and D start at once (B after 011 T007/T008). A after 011 Phase 1 and T015,
T018, T019, T021. C after A and B, and 011 Phase 3. E after C.

---

## Phase 1: Prerequisites (no tasks)

**Checkpoint**: the 011 tasks in the dependency table are ticked; `pnpm
--filter app test`, `lint`, `typecheck` and `pnpm --filter mobile test` are
green on `main` before the first 006 commit.

---

## Phase 2: Shared flows (owner: A) — tests first, then code

**Purpose**: the schedule, the two reducers, the two hooks, the port
additions, tested with no renderer.

- [x] T001 [US1] [US2] Add the three methods of contracts/flows.ts
  `StoragePort006` to `packages/app/src/ports.ts` `StoragePort` (with the
  comment "006 payer signals (005 FR-022 functions; the only writes 006
  makes)"), and to `packages/app/test/fakes.ts`'s in-memory storage as
  recording stubs (`calls.recordFakeDoorTap: Door[]`, `calls.recordInvite:
  [Door, string][]`, `calls.recordWorkDomain: string[]`). **Verify**: `pnpm
  --filter app typecheck` exits 0; `pnpm --filter mobile exec tsc --noEmit`
  exits 0 (`db satisfies StoragePort` still holds because `db.ts:592-603`
  already exports the three; FR-013, FR-014).
- [x] T002 [P] [US1] [US2] Create `packages/app/test/email.test.ts` before
  the code: `normalizeEmail(' A@B.Example ')` is `'a@b.example'`;
  `isValidEmail` table: `a@b.c` true, `a@b` false (no dot after `@`), `ab.c`
  false, `a@@b.c` false, 2-char false, a 255-char address false, a 254-char
  address with one `@` and a dot true; `daysBetween('2027-03-21','2027-03-28')`
  is 7, `('2026-12-27','2027-01-03')` is 7, `('2027-03-13','2027-03-15')` is 2
  (US DST night), `('2027-01-10','2027-01-03')` is −7. **Verify**: `pnpm
  --filter app test -- email` runs and fails only on the missing module.
- [x] T003 [US1] [US2] Create `packages/app/src/flows/email.ts`:
  `normalizeEmail`, `isValidEmail` (3–254 chars, exactly one `@`, at least
  one `.` after it; spec FR-006), `daysBetween` via `Date.UTC` day numbers
  (research.md section 2). If 004 has by then landed a `daysBetween` in
  `core`, import and re-export it instead of writing one, and note it here.
  **Verify**: `pnpm --filter app test -- email` passes; `lint` exits 0.
- [x] T004 [US2] Add the list: `pnpm --filter app add
  free-email-domains@1.12.13` (exact), coordinated with whichever lane last
  touched `pnpm-lock.yaml` (re-run on a clean tree if second). Confirm the
  installed `node_modules/free-email-domains/domains.json` parses to an
  array of 14,324 strings. Then measure the bundle cost once the mobile app
  imports it (after T017): `npx expo export --platform android` sizes with
  and without the import, or the Metro bundle size from
  `expo run:android` logs. **Verify**: `pnpm --filter app test` still exits
  0; `git status --porcelain` shows `packages/app/package.json` and
  `pnpm-lock.yaml` only; plan.md Claims row "The list adds about 290 KB …"
  becomes Verified with the measured number (or a decision to trim, recorded
  as a spec change first). Install half done 2026-09-30: lockfile diff is the
  one package (+9 lines); `domains.json` parses to 14,324 strings (`node -e`);
  raw file 267.8 KB on disk. Bundle half 2026-09-30: `expo export --platform
  android` 12,494,614 bytes with the import, 12,174,898 with it stubbed
  (reverted at once), delta 319,716 bytes; plan.md row Verified.
- [x] T005 [US1] Create `packages/app/test/doors.test.ts` before the code
  (node env), against contracts/flows.ts: (a) SC-001 loop: start with
  `daysDone = 0`, day `2027-01-01`; for 60 days increment `daysDone`, call
  `decideDoor`, and when it returns a door apply the same `kv` updates the
  hook would (`lastShowDay`, `lastDoor`, `shows[door]++`); assert the shows
  are exactly Pro on days 3, 17, 31 and team on 10, 24, 38 and null
  elsewhere; (b) the same loop with `retired.pro = true` set after day 3 →
  team on 10, 17, 24, then null; (c) `hidden` → null on every day; (d)
  `daysDone = 2` → null; (e) tie-break: `shows {pro: 1, team: 1}` → `pro`;
  (f) `lastShowDay` 6 days ago → null, 7 days ago → a door; (g) both
  retired, or both at 3 shows → null; (h) `lastShowDay === day` returns
  `lastDoor` unless it is retired (then null); (i) `readDoorSchedule` from
  a fake storage with the `kv` keys of data-model.md; (j) `reduceDoors`
  table: `show`, `tapped` (offer → invite), `setEmail`, `invalid` sets
  `error = 'field.errEmail'`, `sent` sets phase and `sentTo`, `hidden`
  nulls the door; a `tapped` in `invite` phase changes nothing. **Verify**:
  `pnpm --filter app test -- doors` runs and fails only on missing exports.
- [x] T006 [US1] Create `packages/app/src/flows/doors.ts`: the constants,
  `DoorSchedule`, `readDoorSchedule`, `decideDoor`, `reduceDoors` per
  data-model.md "Doors". No import of `copy/`, `skin.ts` or anything under
  the boundary lists. **Verify**: `pnpm --filter app test -- doors` passes;
  `lint`, `typecheck` exit 0; `boundary.test.ts` passes (FR-002, FR-003,
  SC-001).
- [x] T007 [US1] Create `packages/app/test/doors.hook.test.tsx`
  (`// @vitest-environment jsdom`, `renderHook`, `fakes.ts`) before the hook,
  then add `useDoors` to `flows/doors.ts`: mount with `daysDone = 3` and
  `day = '2027-01-03'` → `door === 'pro'`, `phase === 'offer'`, `kv` holds
  `door_day`, `door_current = pro`, `door_pro_shows = 1`, `door_tapped = 0`;
  remount the same day → `door_pro_shows` still 1 (a show counts once);
  `tap()` × 5, unmount, remount twice, `setKv('skin','plain')` in between →
  `calls.recordFakeDoorTap` has exactly one entry and `phase === 'invite'`
  after each remount (SC-002); `setEmail(' A@B.Example ')`, `sendInvite()` →
  `calls.recordInvite` is `[['pro','a@b.example']]`, `door_pro_retired = 1`,
  `phase === 'sent'`, `sentTo === 'a@b.example'`; remount same day → `door
  === null` (FR-007); `sendInvite()` with `'nope'` → `error ===
  'field.errEmail'`, no record; with `''` → no record, no error change;
  `hide()` → `doors_hidden = 1`, `door === null`, no record call; signed-in
  fake auth (`currentEmail` resolves `'me@x.example'`) → after `tap()` the
  `email` is prefilled once and a `setEmail` afterwards is kept across a
  rerender; signed-out → empty; `day` prop change to a day 7 later →
  re-decides and starts the team show. **Verify**: `pnpm --filter app test
  -- doors.hook` passes (FR-005–FR-008, SC-002).
- [x] T008 [P] [US2] Create `packages/app/test/workEmail.test.ts` and
  `test/workEmail.hook.test.tsx` before the code: `domainOf('Me@Acme.Example
  ')` is `'acme.example'`, `('me@sub.acme.example')` is `'sub.acme.example'`,
  `('nope')` is null; SC-004: for every entry `d` of the installed list,
  `isFreeMail(d)` is true and `domainOf('e@' + d)` is `d` (one loop, no
  sampling); `isFreeMail('acme.example')` false; `workEmailDue` true with no
  key and false with `work_email_asked = 1`; `reduceWorkEmail` table. Hook
  (jsdom): auth `currentEmail` `'me@acme.example'` → `email` prefilled; auth
  `'me@gmail.com'` → empty; `setEmail('Me@Acme.Example ')`, `save()` →
  `calls.recordWorkDomain === ['acme.example']`, `kv.work_domain ===
  'acme.example'`, `kv.work_email_asked === '1'`, `onDone` called once; a
  spy over every `setKv` value and every `console.*` argument during the
  test finds no string containing `@` (FR-011); `save()` with
  `'me@gmail.com'` → `error === 'work.errFree'`, no record, `onDone` not
  called; `save()` with `'nope'` → `error === 'field.errEmail'`; `skip()` →
  `kv.work_email_asked === '1'`, no record, `onDone` once; second mount
  after `save` → `stored === 'acme.example'` and `workEmailDue` false.
  **Verify**: `pnpm --filter app test -- workEmail` runs and fails only on
  the missing module.
- [x] T009 [US2] Create `packages/app/src/flows/workEmail.ts`: `domainOf`,
  `isFreeMail` (a module-level `Set` from `free-email-domains`),
  `workEmailDue`, `reduceWorkEmail`, `useWorkEmail` per data-model.md "Work
  email". **Verify**: `pnpm --filter app test -- workEmail` passes; `lint`,
  `typecheck` exit 0 (FR-009–FR-012 shared half, SC-004).
- [x] T010 [US1] [US2] [US4] Export the 006 surface from
  `packages/app/src/index.ts` (everything in contracts/flows.ts). Extend
  `packages/app/test/boundary.test.ts` (011 T004) with the SC-003 rule: read
  `src/flows/doors.ts` and `src/flows/workEmail.ts`; every `storage.<name>(`
  occurrence has `name` in `{getKv, setKv, localSummary, recordFakeDoorTap,
  recordInvite, recordWorkDomain}`; no `analytics` or `network` reference;
  no `Skin` (011 rule). Extend `packages/app/test/copy.test.ts` (011 T007)
  with SC-010: the 18 keys of data-model.md exist in both maps with
  non-empty values; no Plain value among them contains `✔`, `exit`, `pts`,
  `uptime`, `queued`; no value in either map among them contains `!`,
  `Unlock`, `Upgrade`, `Premium`. These two cases fail until T011 lands the
  keys. **Verify**: `pnpm --filter app test` passes in full once T011 is
  done; `time pnpm --filter app test` still under 10 s (011 SC-002; record
  the time here). Done 2026-09-30: 19 files, 128 tests, `real 1.56` s
  (`/usr/bin/time -p`); T011 had already landed, so the two new cases passed
  on their first run.

**Checkpoint**: the two flows are complete and tested without a renderer.

---

## Phase 3: Copy and guide (owner: B; parallel with Phase 2)

- [x] T011 [P] [US3] Add the 18 keys and values of data-model.md "Copy keys"
  to `docs/design/copy/terminal.json` and `docs/design/copy/plain.json`, in
  the same order in both. **Verify**: `pnpm --filter app test -- copy`
  passes (identical key sets, placeholders balanced, the T010 SC-010 case);
  `pnpm --filter app typecheck` exits 0 (US3 AS1, FR-014, FR-016). Landed
  before T006 because `CopyKey` must hold `field.errEmail` for `doors.ts` to
  typecheck; 113 keys in both files, same order (2026-09-30). The SC-010 case
  is re-run under T010.
- [x] T012 [P] [US1] [US2] Add to `docs/design/states.md` the Done "door"
  block (none, offer, invite empty / prefilled / error, sent, hidden) and
  the WorkEmail screen table (loading n/a, empty, prefilled, error ×2, busy
  n/a, offline identical, done, disabled n/a) per data-model.md "Design
  guide rows", each cell with what shows, what the learner can do and the
  source FR; list WorkEmail in `docs/design/README.md`. **Verify**: a scan
  for `| |` in `states.md` returns nothing; the new rows name every state in
  data-model.md; note here that 011's SC-009 count (63) is superseded by
  the file. Done 2026-09-30: `grep -c '| |'` is 0; 7 door rows and 9
  WorkEmail rows added, plus the Account rows line; 011's SC-009 count of
  63 cells is superseded by the file (10 screens and the door block).

---

## Phase 4: The report scenarios (owner: D; parallel with everything)

- [x] T013 [P] [US4] Add `TestPayerFiguresDoorScenarios` to
  `api/metrics_test.go`, a literal `[]payerRow` with `msTime` stamps and
  the cohort set `{L1…L7}` (L8 outside), rows: L1 `fake_door_tap pro` ×3,
  `fake_door_invite pro a@acme.example` ×2, `fake_door_invite team
  a@acme.example`, `work_domain acme.example` then `work_domain
  newco.example` (later `At`); L2 `work_domain newco.example`; L3
  `fake_door_tap team`, `fake_door_invite team B@Beta.Example`,
  `work_domain acme.example`; L4 `fake_door_tap pro`, `fake_door_invite pro
  c@c.example`; L5 `fake_door_tap pro`, `fake_door_invite pro
  A@ACME.EXAMPLE`; L6 nothing; L7 `work_domain solo.example`; L8
  `fake_door_tap pro`, `fake_door_tap team`, `fake_door_invite team
  z@z.example`, `work_domain solo.example`. Hand-computed expectation:
  `ProTaps 3` (L1, L4, L5), `TeamTaps 1` (L3), `InvitesPro 2`
  (`a@acme.example`, `c@c.example`), `InvitesTeam 2` (`a@acme.example`,
  `b@beta.example`), `SharedDomains 1` (`newco.example`: L1's latest and
  L2; `acme.example` is held by L3 alone once L1 moved; `solo.example` is
  L7 plus the excluded L8). **Verify**: `go -C api test -run
  'TestPayerFigures' ./...` passes both the new test and 005's unchanged
  `TestPayerFigures` (SC-005, US4 AS2). Done 2026-09-30: both pass
  (`ok skillstreak/api 2.340s`). Environment note: the package's `TestMain`
  hung on this Mac while testcontainers fetched its Ryuk reaper image; one
  `docker pull testcontainers/ryuk:0.14.0` fixed it, and the command above
  passes unchanged since. Nothing in the test depends on the container.

---

## Phase 5: Mobile renderer (owner: C; after Phases 2–3 and 011 Phase 3)

**Independent Test**: spec US1 and US2 independent tests on the AVD
(Phase 6).

- [x] T014 [US1] [US3] Create `apps/mobile/test/done.test.tsx` before the
  code (`db` and `auth` mocked as `account.test.tsx:12-14` does; `kv`
  backed by a map): render `Done` with `localSummary().daysDone = 2` → no
  `door-pro`/`door-team`; with 3 → `door-pro` visible with the Terminal
  strings, `door-more`, `door-hide`, and no `$`, `€`, `%` or digit other
  than `3` in the card text (FR-004); press `door-more` five times →
  `recordFakeDoorTap` called once with `'pro'` and `door-email`,
  `door-invite` visible; `changeText` `' A@B.Example '`, press `door-invite`
  → `recordInvite('pro','a@b.example')` once and the `door.sent` line with
  `a@b.example`; a fresh render the same day → no card; `nope` →
  `field.errEmail` text, no record; press `door-hide` → card gone, no
  record; `NothingDue` never renders a card (FR-001); with `kv.skin =
  plain` the Plain strings render, and switching skin with text typed keeps
  the text and the record counts (US3 AS2). **Verify**: `pnpm --filter
  mobile test -- done` runs and fails only on the missing card.
- [x] T015 [US1] Edit `apps/mobile/src/screens/Done.tsx` per plan.md
  "Mobile": wrap the column in a `ScrollView` keeping the centred look;
  add `DoorCard` (title, body, `Button` primary `door.more`
  `testID="door-more"`; hide link `testID="door-hide"` in `textMuted`;
  invite phase: `door.soon`, `TextInput` `testID="door-email"`
  (`keyboardType="email-address"`, `autoCapitalize="none"`,
  `autoCorrect={false}`), `Button` primary `door.invite`
  `testID="door-invite"`, error line; sent phase: `door.sent` with
  `sentTo`) rendered last when `useDoors({ ports, day: localDay }).door` is
  set; card `testID="door-<door>"`; styles from `ring`, `colors.surface`,
  `space`, `type` roles; no animation. **Verify**: `pnpm --filter mobile
  test -- done session render-all` passes; the `seal`, `summary`,
  `next-session`, `nothing-due` test ids are unchanged (FR-001, FR-004–FR-008,
  FR-016). Done 2026-09-30: 3 suites, 31 tests; `session.test.tsx`'s db mock
  gained `getKv`, `setKv`, `localSummary` and an auth mock because its Done
  render now reads the schedule (one done day, so no card there). The avatar
  is rendered after the `ScrollView` so it stays on top and tappable.
- [x] T016 [US2] Add to `apps/mobile/test/app.test.tsx` and create
  `apps/mobile/test/workemail.test.tsx` before the code: after the first
  sign-in (mocked `putMe`, `upload` path) the `work-email` screen shows,
  `work-skip` returns to `signinFrom` and sets `work_email_asked`; the
  keep-which path shows it after `choose`; a second sign-in shows nothing;
  onboarding, three sessions and a remount with no sign-in never mount it
  (SC-007 automated half); `WorkEmail` with auth email `me@acme.example` is
  prefilled, with `me@gmail.com` empty; `work-save` with `Me@Acme.Example `
  calls `recordWorkDomain('acme.example')` once, `setKv('work_domain',
  'acme.example')`, and a spy on `setKv` and `console.*` sees no string
  containing `@`; free-mail → `work.errFree` text and no record; opened
  from Account the second button reads `action.back` and returns to
  Account. **Verify**: `pnpm --filter mobile test -- app workemail` runs and
  fails only on the missing screen and wiring.
- [x] T017 [US2] Create `apps/mobile/src/screens/WorkEmail.tsx` on
  `useWorkEmail` per plan.md (header, `work.title`, `work.reason`,
  `TextInput` `testID="work-email"`, `Button` primary `work.save`
  `testID="work-save"`, secondary `work.skip` or `action.back`
  `testID="work-skip"`, error line). Wire `App.tsx`: `view` gains
  `'workemail'`, `workFrom` state; after `useAfterSignIn().run()` returns
  `'done'` and in the keep-which `onDone`, `workEmailDue(db) ?
  setView('workemail') : setView(signinFrom)`; `WorkEmail.onDone` →
  `workFrom === 'account' ? 'account' : signinFrom`. **Verify**: `pnpm
  --filter mobile test -- app workemail` passes; `pnpm --filter mobile exec
  tsc --noEmit` exits 0 (FR-009–FR-011, SC-007 automated half). Done
  2026-09-30: app 42 + workemail 5 tests, tsc 0. The decision is
  `workEmailDue(db) && db.hasLocalData()`: the second half keeps the step out
  of onboarding when a sign-in from there lands on an empty account (FR-009
  "never in onboarding"); covered by an app.test case. Three existing
  app.test cases gained a `work-skip` press where the first sign-in now ends.
- [x] T018 [US2] Add the `work email` row to
  `apps/mobile/src/screens/Account.tsx` (`testID="account-work"`, value
  `getKv('work_domain') ?? t('account.workNone')`, `onWorkEmail` prop →
  `App.tsx` sets `workFrom = 'account'`, view `workemail`). Cases in
  `apps/mobile/test/account.test.tsx`: `none` then the stored domain; press
  → `onWorkEmail` called; and in `app.test.tsx`: a second save from Account
  calls `recordWorkDomain` again. **Verify**: `pnpm --filter mobile test --
  account app` passes (FR-012, US2 AS8).
- [x] T019 [US4] Extend `apps/mobile/test/db.test.ts` (005's): add a
  `recordWorkDomain` case if absent; SC-006: after one call of each of the
  three functions, `pendingInstallBatch(10).signals` holds three objects
  whose keys are exactly `{id, kind, door, at}`, `{id, kind, door, email,
  at}`, `{id, kind, domain, at}` with `door ∈ {pro, team}`, `email` 3–254
  chars with one `@`, `domain` without `@`; SC-009: set every 006 `kv` key
  (data-model.md table), call `wipeLocal()` → `getKv` returns null for
  each and `payer_signal` is empty; the sign-out path (`Account` test with
  `signOut` mocked) leaves every key and row in place. **Verify**: `pnpm
  --filter mobile test -- db account` passes; `go -C api test -run
  TestInstall ./...` still passes (each shape accepted with 200, 005
  T-series) (FR-013, FR-015, SC-006, SC-009). Done 2026-09-30: db 34 +
  account 8 tests; `ok skillstreak/api 2.261s`. The `recordWorkDomain` case
  already existed (005); SC-006 got an exact-keys case, SC-009 a
  ten-key wipe case and a `setKv` never-called assertion on the Account
  sign-out path (that assertion landed in the T018 commit).

**Checkpoint**: the card and the screen render on the migrated app; every
mobile suite is green.

---

## Phase 6: Device and measurements (owner: E; after Phase 5)

- [x] T020 [US1] Create `apps/mobile/e2e/fake-door.yaml` and run the spec
  US1 independent test on the dev build with the API port black-holed:
  fresh install, onboarding, finish sessions on 3 scripted days (emulator
  clock, 005 pattern); assert no `door-*` on days 1–2; day 3: `door-pro`
  visible, tap `door-more`, type `a@acme.example`, tap `door-invite`, assert
  the sent text; pull the DB: one `fake_door_tap` row `door = pro` and one
  `fake_door_invite` row with the email, both `synced = 0`; remove the
  black hole, reopen; within 60 s `psql` shows both rows for the install
  and the device rows are `synced = 1`; clock to day 10: `door-team`; days
  11–16: none; day 17: `door-team` again. **Verify**: every step observed;
  record the dates and the `psql` counts here (US1 AS1–AS9, edge cases
  "Offline tap", "Door retires"). Done 2026-09-30 on the AVD dev build (rebuilt with 004's
  and 009's native modules), local API built from `HEAD` in a detached
  worktree against a separate `lane_e` database in `ss-pg`, Metro with
  `EXPO_PUBLIC_API_URL=http://10.0.2.2:8080`, emulator clock set with
  `adb shell date` (auto time off), one `fake-door.yaml` run per day
  (`-e FRESH -e EXPECT -e INVITE`). Install `49e9c422`. Days 2026-10-01 and
  10-02: no door (runs `2026-09-30_124832`, `_125233`). Day 10-03 with
  `iptables -A OUTPUT -p tcp --dport 8080 -j DROP`: `door-pro` shown,
  `door-more`, `a@acme.example`, `door-invite`, `door-sent` names the email
  (run `_125629`); device DB: `fake_door_tap|pro||0`,
  `fake_door_invite|pro|a@acme.example|0`. Black hole removed, app relaunched:
  `psql` shows both rows for the install 10 s after launch (`fake_door_tap
  pro`, `fake_door_invite pro a@acme.example`), device rows `synced = 1`.
  Day 10-10: `door-team` (run `_130228`); days 10-11 to 10-16: no door (runs
  `_130615`, `_130945`, `_131348`, `_131726`, `_132111`, `_132500`); day
  10-17: `door-team` again (run `_132845`). Device `kv`: `door_pro_retired 1`,
  `door_pro_shows 1`, `door_team_shows 2`. Every session done (11 days).
- [x] T021 [US2] Spec US2 independent test on the AVD with the local API
  and the Supabase dev project (003 T001; if it is still pending, use the
  003 `httptest`-style fake provider the mobile tests use and mark this
  pending-user): sign in by email code with `me@acme.example` after one
  unsigned session; `work-email` prefilled; `work-save`; `psql`: one
  `work_domain` row `domain = acme.example` for the install and `SELECT
  count(*) FROM payer_signal WHERE email LIKE '%acme%'` is 0; device DB:
  `kv.work_domain = acme.example`, `kv.work_email_asked = 1`, and `grep -c
  'me@acme' /tmp/ss.db` is 0 (no email anywhere in the device DB); sign out
  and in: no screen; Account row reads `acme.example`; change to
  `x@newco.example`: a second server row. **Verify**: every step observed;
  record here (US2 AS1–AS9, edge cases "Tap before sign-in", "Keep-which",
  "Sign-out"). Done 2026-09-30 on the fake provider; the live Supabase run
  is pending-user: 003 T001. The 003 fake (`api/helpers_test.go`
  `fakeSupabase`) is test-only and the mobile tests mock `src/auth.ts`, so
  a local-only stand-in outside the tree served supabase-js's email-code
  endpoints (`/auth/v1/otp`, `/verify`, `/token`, `/logout`, `/user`) and
  the JWKS on host port 9998 (any email, code `123456`, ES256 tokens with
  `iss http://localhost:9998/auth/v1`), no product code changed. AVD dev
  build; API built from `HEAD` in a detached worktree against a separate
  `lane_f` database in `ss-pg` (`SUPABASE_URL=http://localhost:9998`);
  Metro with `EXPO_PUBLIC_API_URL=http://10.0.2.2:8080`,
  `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:9998`. Scratch Maestro flows
  run in order. Install `49fa2c7e`, learner `a84c180e`. Run
  `2026-09-30_213018`: fresh install, onboarding with no `signin-email`,
  `work-email` or `door-email` on either step (AS9). Pro door seeded for
  the day in device `kv` (`door_day`, `door_current pro`), then run
  `_213058`: the unsigned session, the 003 prompt, `not now`, `door-pro`,
  `door-more` (device `fake_door_tap|pro|0`). Run `_213451`: the tap
  reached the server on launch, unlinked; sign-in from Profile →
  `work-email` shown once with `work-save` and `work-skip`, text
  `me@acme.example` (AS1, AS2); `work-save` → Profile (AS4). Server: the
  install linked to the learner, and the pre-sign-in `fake_door_tap` row
  still keyed by the install, not re-sent ("Tap before sign-in"); after
  the next foreground, one `work_domain` row `acme.example` for the
  install; `SELECT count(*) FROM payer_signal WHERE email LIKE '%acme%'`
  = 0. Device: `kv.work_domain = acme.example`, `kv.work_email_asked = 1`,
  `payer_signal` rows `fake_door_tap|pro` and `work_domain|acme.example`,
  both `synced = 1`; `grep -c 'me@acme' /tmp/ss.db` = 0 (no WAL file on the
  device; `.dump` holds `acme.example` twice and no email). Run `_213722`:
  sign out (Account read `acme.example`), sign in again: back on Profile,
  no `work-email` (AS7; `kv` kept through sign-out, "Sign-out"); Account
  row `acme.example`; `account-work` → `me@gmail.com` → `work-error`,
  nothing recorded (AS5); `x@newco.example` → row reads `newco.example`
  (AS8); server: `acme.example`, `newco.example` for the install; device
  `grep -c` for `me@acme`, `x@newco`, `gmail` = 0 each. Run `_213909`
  (second install `94a152c0`, other track, same account): sign-in from the
  prompt → `keep-phone`/`keep-account` with no `work-email`; `keep-phone` →
  `work-email` prefilled `me@acme.example`, save → today ("Keep-which",
  asked once per install); server row `acme.example` for `94a152c0`,
  `email LIKE '%acme%'` still 0. Run `_215327` (fresh install,
  `t021b@gmail.com`): the field empty, hint only (AS3); `work-skip` →
  today, `kv.work_email_asked = 1`, no device or server row; relaunch: no
  screen (AS6). AS4's case and whitespace normalisation rests on T016/T017.
- [x] T022 [US1] SC-008 timing on the AVD dev build: 20 sessions whose Done
  screen shows a door (seed `kv` so a show is due) and 20 with `doors_hidden
  = 1`; measure last-answer-to-Done with 004 SC-002's method if 004 is
  built, otherwise add a temporary `console.log('done_ms', …)` at the Done
  mount (removed in the same task) and read `adb logcat -s ReactNativeJS`.
  **Verify**: medians differ by at most 20 ms; both numbers recorded here
  and in plan.md Claims row "SC-008 …" as Verified. Done 2026-09-30: 004 has no
  last-answer-to-Done log, so a temporary `done_ms` (App.tsx `onDone` stamp →
  Done mount effect) was added and removed in this task. 40 scripted days on
  one install (2026-10-18 … 2026-11-26), one full session each; before each
  day the device `kv` was seeded (door days: `door_day` = the day,
  `door_current team`, `door_tapped 0`; hidden days: `doors_hidden 1`; both:
  `signin_prompt_day` = the day so no prompt sits between the last answer and
  Done). With the team door: median 166.5 ms (n = 20); hidden: median 178.0 ms
  (n = 20); 11.5 ms apart. One run (2026-10-25) ended with a Maestro race
  after Done had rendered (the `while card` check caught the last card
  mid-transition); its sample stands.
- [x] T023 [US1] [US2] Regression net and full suites: `maestro test
  apps/mobile/e2e/onboarding.yaml` (unchanged file, SC-007 device half),
  `maestro test apps/mobile/e2e/kill-mid-session.yaml` (001 SC-004 regression
  with the `ScrollView` on Done), `pnpm -r test`, `pnpm --filter app lint`,
  `pnpm --filter app typecheck`, `pnpm --filter mobile exec tsc --noEmit`,
  `pnpm --filter core exec tsc --noEmit`, `go -C api vet ./...`, `go -C api
  test ./...`. **Verify**: all exit 0; kill-mid-session 20 of 20; suite
  counts recorded here; plan.md Claims row "A `ScrollView` on Done keeps …"
  becomes Verified. Done 2026-09-30 on the AVD dev build: `onboarding.yaml` passed
  (run `2026-09-30_161553`); `kill-mid-session.yaml` 20 of 20 (run
  `2026-09-30_161624`, 289 commands completed, 0 failed, 20 ActivityManager
  `kill background` lines). `corepack pnpm -r test` exit 0: core 67, store 84,
  app 159, web 183, mobile 216 tests (20 suites); `app lint`, `app
  typecheck`, mobile and core `tsc --noEmit` exit 0; `go -C api vet ./...`
  and `go -C api test -count=1 ./...` ok (4.9 s).

---

## Phase 7: Final check

- [x] T024 Final check: walk every FR-001…FR-016, SC-001…SC-010, each user
  story's acceptance scenarios and each edge case in spec.md against the
  build and the task verifications above, using the coverage table below;
  write a "Final check" table in this file with one row per item (pass,
  pending-user with the blocking task, or gap); include the SC-008 numbers,
  the T004 bundle size, the T010 wall time and the T023 kill-mid-session
  run id. Confirm plan.md Claims has no Assumed row a task was meant to
  close (bundle size, `ScrollView`, SC-008). **Verify**: every item traced
  to a passing task or marked pending-user with its blocking task; any gap
  becomes a new task here before 006 is called done.

---

## Dependencies & execution order

### Phases

- **Prerequisites**: 011 T002–T004, T007–T009, T015, T018, T019, T021 before
  Phase 2; 011 T022, T024, T027, T028, T030 before Phase 5.
- **Shared (T001–T010)**: T001 first; T002 → T003; T004 any time after T001
  (its measurement half after T017); T005 → T006 → T007 (T007 needs T003);
  T008 → T009 (need T003, T004); T010 last (needs T011 for the copy case).
- **Copy and guide (T011–T012)**: parallel with Phase 2, after 011 T007/T008.
- **Go (T013)**: any time.
- **Mobile (T014–T019)**: T014 → T015; T016 → T017 → T018; T019 any time
  after T001; all need T010 and T011.
- **Device (T020–T023)**: after T019; T021 prefers 003 T001 (Supabase dev
  project) and is pending-user without it; T022 and T023 after T020.
- **Final (T024)**: last.

### Blocked by user-owned tasks

None in 006. T021's live sign-in prefers 003 T001 (Supabase dev project,
user-owned there); with it still pending, T021 ran against a local
stand-in for the 003 fake provider and its live half is pending-user.

## Parallel examples

```text
# Day 1 (after 011 Phase 1 and T015/T018/T019/T021):
A: T001 → T002/T003 → T004 → T005/T006 → T007     B: T011, T012     D: T013
A: T008 → T009 → T010

# After A, B and 011 Phase 3:
C: T014 → T015     C: T016 → T017 → T018     C: T019

# After C:
E: T020 → T022 → T023     E: T021
Final: T024
```

## Implementation strategy

1. Shared flows and copy first (Phases 2–3); the Go scenarios test in
   parallel. Nothing here touches a screen.
2. Mobile renderer (Phase 5) on the migrated screens only.
3. On-device runs and the timing measurement (Phase 6). **Stop and
   validate** US1 on the AVD (T020) before US2's live run.
4. Final walk (T024).

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T014, T015, T020 |
| FR-002 | T005, T006, T020 |
| FR-003 | T005, T006, T007, T020 |
| FR-004 | T011, T014, T015 |
| FR-005 | T007, T014, T020 |
| FR-006 | T002, T003, T007, T014, T015, T020 |
| FR-007 | T007, T014, T015, T020 |
| FR-008 | T005, T007, T014, T015 |
| FR-009 | T008, T009, T016, T017, T021 |
| FR-010 | T004, T008, T009, T016, T017, T021 |
| FR-011 | T008, T009, T016, T017, T021 |
| FR-012 | T009, T018, T021 |
| FR-013 | T001, T010, T013, T019 |
| FR-014 | T001, T006, T009, T010, T011 |
| FR-015 | T019, T021 |
| FR-016 | T010, T011, T015, T017 |
| SC-001 | T005, T006 |
| SC-002 | T007, T014 |
| SC-003 | T010 (source rule; the 005 PostHog mock rule runs in every mobile suite, T023) |
| SC-004 | T008, T009 |
| SC-005 | T013 |
| SC-006 | T019 |
| SC-007 | T016, T017, T023 |
| SC-008 | T022 |
| SC-009 | T019 |
| SC-010 | T010, T011 |
| US1 AS1–AS9 | T007, T014, T015, T020 |
| US2 AS1–AS9 | T008, T009, T016, T017, T018, T021 |
| US3 AS1–AS3 | T010, T011, T014 |
| US4 AS1–AS3 | T013, T019, T023 |
| Edge: offline tap | T020 |
| Edge: tap before sign-in, then sign-in | T021 (005 FR-005 resolves the key; nothing in 006 code) |
| Edge: same email twice through one door | T007 (door retires), T013 (distinct count) |
| Edge: same email through both doors | T013 |
| Edge: free-mail domain | T008, T009, T016, T021 |
| Edge: account deletion | T019 (`wipeLocal`); server half is 005 SC-006 |
| Edge: sign-out | T019, T021 |
| Edge: skin switch mid-card | T007, T014 |
| Edge: app killed with the invite panel open | T007 (remount keeps `invite`; after `sent` no card) |
| Edge: two installs, one account | T013 (learner counted once per door), T021 (asked per install) |
| Edge: day change while Done is open | T007 (`day` prop change) |
| Edge: sign-in prompt and door on the same day | T016 (`app.test.tsx` order of views), T020 |
| Edge: keep-which after sign-in | T016, T017, T021 |
| Edge: restore on a fresh install | T016 (`restore` path then WorkEmail) |
| Edge: invite email differs from the account email | T007 (`setEmail` after prefill) |
| Edge: very long or malformed email | T002, T003, T019 |
| Edge: update required | none needed (005 sync behaviour; noted in T019's `pendingInstallBatch` case) |
| Edge: reduced motion | T015 (no animation; `Seal`/`StaticSeal` untouched), T023 |
| Edge: a door retires before it was tapped | T005 (cap of 3), T020 |
| Edge: learner outside the beta cohort | T013 (L8) |
| Edge: web client | none in 006 (flows exported by T010; 012 renders) |

## Final check

Walked 2026-09-30 against the build and the task verifications above.
Numbers: SC-008 last-answer-to-Done 166.5 ms with a door vs 178.0 ms hidden
(n = 20 each, T022); T004 bundle delta 319,716 bytes; T010 wall time
`real 1.56` s; T023 kill-mid-session run `2026-09-30_161624`, 20 of 20.
plan.md Claims: the bundle size, `ScrollView` and SC-008 rows are Verified;
the remaining Assumed row is the 3 / 7 / 3 schedule constants, a spec
assumption no task was meant to close. No gap needs a new task.

| Item | Status |
| --- | --- |
| FR-001 | pass: T014, T015, T020 |
| FR-002 | pass: T005, T006, T020 |
| FR-003 | pass: T005, T006, T007, T020 |
| FR-004 | pass: T011, T014, T015 |
| FR-005 | pass: T007, T014, T020 |
| FR-006 | pass: T002, T003, T007, T014, T015, T020 |
| FR-007 | pass: T007, T014, T015, T020 |
| FR-008 | pass: T005, T007, T014, T015 |
| FR-009 | pass for the automated half (T008, T009, T016, T017); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| FR-010 | pass for the automated half (T004, T008, T009, T016, T017); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| FR-011 | pass for the automated half (T008, T009, T016, T017); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| FR-012 | pass for the automated half (T009, T018); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| FR-013 | pass: T001, T010, T013, T019 |
| FR-014 | pass: T001, T006, T009, T010, T011 |
| FR-015 | pass for the automated half (T019); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| FR-016 | pass: T010, T011, T015, T017 |
| SC-001 | pass: T005, T006 |
| SC-002 | pass: T007, T014 |
| SC-003 | pass: T010 (source rule; the 005 PostHog mock rule runs in every mobile suite, T023) |
| SC-004 | pass: T008, T009 |
| SC-005 | pass: T013 |
| SC-006 | pass: T019 |
| SC-007 | pass: T016, T017, T023 |
| SC-008 | pass: T022 |
| SC-009 | pass: T019 |
| SC-010 | pass: T010, T011 |
| US1 AS1–AS9 | pass: T007, T014, T015, T020 |
| US2 AS1–AS9 | pass for the automated half (T008, T009, T016, T017, T018); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| US3 AS1–AS3 | pass: T010, T011, T014 |
| US4 AS1–AS3 | pass: T013, T019, T023 |
| Edge: offline tap | pass: T020 |
| Edge: tap before sign-in, then sign-in | pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| Edge: same email twice through one door | pass: T007 (door retires), T013 (distinct count) |
| Edge: same email through both doors | pass: T013 |
| Edge: free-mail domain | pass for the automated half (T008, T009, T016); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| Edge: account deletion | pass: T019 (`wipeLocal`); server half is 005 SC-006 |
| Edge: sign-out | pass for the automated half (T019); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| Edge: skin switch mid-card | pass: T007, T014 |
| Edge: app killed with the invite panel open | pass: T007 (remount keeps `invite`; after `sent` no card) |
| Edge: two installs, one account | pass for the automated half (T013); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| Edge: day change while Done is open | pass: T007 (`day` prop change) |
| Edge: sign-in prompt and door on the same day | pass: T016 (`app.test.tsx` order of views), T020 |
| Edge: keep-which after sign-in | pass for the automated half (T016, T017); device half pass on the fake provider (T021); live Supabase run pending-user: 003 T001 |
| Edge: restore on a fresh install | pass: T016 (`restore` path then WorkEmail) |
| Edge: invite email differs from the account email | pass: T007 (`setEmail` after prefill) |
| Edge: very long or malformed email | pass: T002, T003, T019 |
| Edge: update required | pass: nothing to build (005 sync behaviour; noted in T019's `pendingInstallBatch` case) |
| Edge: reduced motion | pass: T015 (no animation; `Seal`/`StaticSeal` untouched), T023 |
| Edge: a door retires before it was tapped | pass: T005 (cap of 3), T020 |
| Edge: learner outside the beta cohort | pass: T013 (L8) |
| Edge: web client | pass: nothing in 006 (flows exported by T010; 012 renders) |
