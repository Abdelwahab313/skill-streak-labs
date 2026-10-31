# Implementation Plan: Payer Signals

**Branch**: `main` (no feature branches) | **Date**: 2026-09-29 | **Spec**: [spec.md](./spec.md)

**Status**: Approved 2026-09-29 (pre-approved chain)

**Input**: Feature specification from `specs/1-mvp/006-payer-signals/spec.md`;
findings in [research.md](./research.md); `kv` keys, flow state and copy keys
in [data-model.md](./data-model.md); port and hook signatures in
[contracts/flows.ts](./contracts/flows.ts).

## Summary

Two flows join the shared package: `flows/doors.ts` (the schedule function,
a reducer and `useDoors`) and `flows/workEmail.ts` (the domain rule, the
free-mail check, a reducer and `useWorkEmail`). `StoragePort` gains the
three 005 record functions that `apps/mobile/src/db.ts` already exports, and
both copy maps gain 18 keys. The mobile app renders one card at the bottom
of the Done screen, one new `WorkEmail` screen shown once after the first
sign-in on the install and again from a new Account row, and nothing else.
The records travel on 005's existing install sync; the report is untouched.
No migration, no server change, no new PostHog event.

## Technical Context

**Shared package** (`packages/app`, from 011): TypeScript 6.0.3 strict,
Vitest 5.0.2, `renderHook` under jsdom for hook files, `test/fakes.ts`
in-memory ports. One new dependency: `free-email-domains@1.12.13` (data
only, research.md section 1), added with
`pnpm --filter app add free-email-domains@1.12.13`. It is the only
`pnpm install` this feature runs, coordinated with whichever lane last
touched `pnpm-lock.yaml`.

**Mobile**: unchanged stack (Expo SDK 57, RN 0.86.3, `jest-expo`, Maestro on
the AVD `skillstreak`). No new mobile dependency. Screens already render 011
hooks through `SkinContext` and the `Button` component (011 plan.md "Mobile
migration").

**API**: no change to code, schema or queries. One new pure test in
`api/metrics_test.go` (SC-005).

**Design data**: 18 copy keys in `docs/design/copy/{terminal,plain}.json`;
rows in `docs/design/states.md`. No token change.

**Scale/Scope**: 2 flow modules, 3 port lines, 1 shared helper set, about 6
test files in the package; 1 new screen, 3 edited screens, 1 edited root, 4
mobile test files, 1 Maestro flow; 1 Go test function; 2 copy files, 1 guide
file.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. Nothing schedules; the doors schedule is a calendar rule in the shared package, not FSRS. |
| II. Thin Go API | Pass. No API change. Payer-signal capture is already in scope and built (005). |
| III. Content is versioned data | Pass. Untouched. |
| IV. Minimal diffs | Pass with notes. State is `kv` keys, not a table or migration. The schedule is one pure function with three constants. The free-mail check imports a maintained list instead of hand-curating one. The work-email step is one screen reused from two entry points. The card is rendered inside `Done.tsx`, not a new screen. No 011 hook is modified: the client composes `workEmailDue` at the two places the after-sign-in path already ends. No report change: 005's `payerFigures` is tested with 006 scenarios, not re-implemented. |
| V. Verified or assumed | Pass. Claims table below; research.md tags every finding. |

## Design

### Shared package (`packages/app`)

```text
packages/app/
├── package.json            + "free-email-domains": "1.12.13"
├── src/
│   ├── ports.ts            StoragePort + recordFakeDoorTap, recordInvite, recordWorkDomain
│   ├── flows/
│   │   ├── email.ts        normalizeEmail, isValidEmail, daysBetween (shared by the two flows)
│   │   ├── doors.ts        constants, DoorSchedule, readDoorSchedule, decideDoor, reduceDoors, useDoors
│   │   └── workEmail.ts    domainOf, isFreeMail, workEmailDue, reduceWorkEmail, useWorkEmail
│   └── index.ts            re-exports the above
└── test/
    ├── email.test.ts       normalize, valid/invalid table, daysBetween across DST and year end
    ├── doors.test.ts       decideDoor over 60 days (SC-001), tie-break, retired, hidden, cap; reducer table
    ├── doors.hook.test.tsx @vitest-environment jsdom: one tap record over 5 taps + 2 remounts (SC-002); invite writes once, retires; hide writes nothing; prefill from auth
    ├── workEmail.test.ts   domainOf, isFreeMail over the whole list (SC-004), workEmailDue
    ├── workEmail.hook.test.tsx  save records domain only; free-mail refused; skip records nothing; prefill rule; second mount not due
    ├── copy.test.ts        (011's) gains: every 006 key present in both maps, Plain values free of the banned words (SC-010)
    └── boundary.test.ts    (011's) gains: `flows/doors.ts` and `flows/workEmail.ts` call no storage write except the three record methods and setKv (SC-003)
```

**Schedule (`decideDoor`)** is exactly data-model.md's rule. It takes a
`DoorSchedule` value and a day string and returns a door or null; it reads
no clock and no storage, so SC-001 is a 60-iteration loop over a value.
`readDoorSchedule(storage)` builds the value from `kv` and
`storage.localSummary().daysDone` (the distinct done days on the device,
`db.ts:606-609`).

**`useDoors`** (data-model.md) owns the `kv` writes. The show starts inside a
`useEffect` keyed on `day`, so a foreground on a new day (011 `useAppView`
rebuilds `today`) re-decides once. `tap()` guards on `phase === 'offer'`,
so five taps, or a tap after a remount on the same day with `door_tapped =
1`, record once (SC-002). `sendInvite()` writes the record, retires the door
in `kv` and dispatches `sent`; the card shows the sent line until the screen
unmounts, and the next mount that day gets `decideDoor → null` because the
current door is retired (FR-007). `hide()` writes only `doors_hidden`.

**`useWorkEmail`** (data-model.md). The email string never leaves the hook:
`save()` derives the domain and passes only that to the port. `skip()` and
`save()` both set `work_email_asked`.

**Free-mail list**: `const FREE = new Set<string>(domains)` at module load
in `workEmail.ts` (14,324 entries; research.md section 1). `isFreeMail`
is a `Set.has` on the lower-cased domain.

**Copy**: the 18 keys of data-model.md in both JSON files. `plain.json` is
typed as `Record<keyof typeof terminal, string>` (011), so a missing key
fails `tsc`.

### Mobile (`apps/mobile`)

| File | Change |
| --- | --- |
| `src/ports.ts` (011) | unchanged: `db` already has the three functions, so `db satisfies StoragePort` keeps compiling once the port gains them |
| `src/screens/Done.tsx` | the column becomes a `ScrollView` (research.md section 3); after the last existing line (and 004's streak block when it exists) it renders `<DoorCard>` when `useDoors({ ports, day: localDay }).door` is set. `DoorCard` is a component inside `Done.tsx`: title, body, one `Button` (primary, `testID="door-more"`), and a `Pressable` hide link (`testID="door-hide"`, `textMuted`); in `invite` phase the line `door.soon`, a `TextInput` (`testID="door-email"`, `keyboardType="email-address"`, `autoCapitalize="none"`), the primary `Button` `door.invite` (`testID="door-invite"`), the error line when set; in `sent` phase the `door.sent` line with `sentTo`. Card `testID="door-<door>"`. Styles: `ring`, `surface`, `space[6]` padding, `type.body` and `type.caption` roles, no animation |
| `src/screens/WorkEmail.tsx` (new) | header with back (`profile-back` pattern), `work.title`, `work.reason` (`textMuted`), `TextInput` (`testID="work-email"`), primary `Button` `work.save` (`testID="work-save"`), secondary `Button` `work.skip` or `action.back` when opened from Account (`testID="work-skip"`), error line. Uses `useWorkEmail({ ports, onDone })` |
| `src/screens/Account.tsx` | a `work email` row (`testID="account-work"`) between the email line and sign-out, showing `stored ?? t('account.workNone')`, `onPress` → `onWorkEmail()` |
| `App.tsx` | `view` union gains `'workemail'`; state `workFrom: 'signin' \| 'account'`. After `useAfterSignIn().run()` returns `'done'`, and in the keep-which `onDone`: `if (workEmailDue(db)) { setWorkFrom('signin'); setView('workemail'); } else setView(signinFrom)`. `WorkEmail.onDone` → `setView(workFrom === 'account' ? 'account' : signinFrom)`. Account's `onWorkEmail` → `setWorkFrom('account'); setView('workemail')` |
| `test/done.test.tsx` (new) | with `db` mocked: no card under 2 done days; Pro card at 3; tap calls `recordFakeDoorTap('pro')` once across 5 presses; invite with `A@B.Example ` calls `recordInvite('pro', 'a@b.example')` once and shows the sent line; invalid email shows `field.errEmail` and records nothing; hide calls nothing and removes the card; Plain skin shows Plain strings and keeps the typed email (US3 AS2) |
| `test/workemail.test.tsx` (new) | prefill when the auth email is a work domain, empty when free; save → `recordWorkDomain('acme.example')` once and `setKv('work_domain', …)`, never an email string in any `setKv` or `console` call (spy); free → `work.errFree`, nothing recorded; skip → asked, nothing recorded |
| `test/app.test.tsx` | after the first sign-in the WorkEmail view shows, then `signinFrom`; after keep-which; not on a second sign-in; never during onboarding or after a session without sign-in (SC-007 automated half); Account row opens it and returns to Account |
| `test/account.test.tsx` | the row shows `none` then the stored domain |
| `test/db.test.ts` | (005's) gains: `recordWorkDomain` case if absent; the three rows read back from `pendingInstallBatch` match the contract shapes (SC-006 jest half); `wipeLocal` clears the 006 `kv` keys, sign-out path leaves them (SC-009) |
| `e2e/fake-door.yaml` (new) | dev build, emulator clock: three done days, Pro card visible on day 3, tap `door-more`, type, tap `door-invite`, assert the sent text; move to day 10, assert `door-team` |

The `verdict_ms` and `first_card_ms` logs are untouched. The Done screen
renders the card after the summary, so the payoff is not delayed (SC-008 is
measured, not assumed).

### Go (`api/`)

`api/metrics_test.go` gains `TestPayerFiguresDoorScenarios`: a literal
`[]payerRow` for 8 learners and a cohort set, expected values written by
hand in the test (SC-005). It calls the existing `payerFigures`
(`api/metrics.go:299-338`). No fixture file changes; `TestPayerFigures`
stays as it is.

### Design guide (`docs/design/`)

`copy/terminal.json` and `copy/plain.json` gain the 18 keys; `states.md`
gains the Done door block and the WorkEmail screen rows (data-model.md
"Design guide rows"). `README.md` there lists WorkEmail among the screens.

## Verification

Tests are written first and fail first. Package tests run with
`pnpm --filter app test`; mobile with `pnpm --filter mobile test`; Go with
`go -C api test -run TestPayerFigures ./...`.

| SC / FR | Test | Kind |
| --- | --- | --- |
| SC-001, FR-002, FR-003 | `packages/app/test/doors.test.ts`: 60-day loop with a session done every day, no tap → Pro on 3, 17, 31; team on 10, 24, 38; nothing else. Variant: invite through Pro on day 3 → team on 10, 17, 24, then nothing. Variants: hidden → never; 2 done days → never; tie-break Pro; a 6-day gap → null, a 7-day gap → a door; retired both → null | pure |
| SC-002, FR-005 | `doors.hook.test.tsx`: 5 `tap()` calls, unmount and remount twice with the fake storage keeping `kv`, `setSkin` between → `recordFakeDoorTap` called once | hook |
| FR-006, FR-007 | `doors.hook.test.tsx`: `sendInvite` with `' A@B.Example '` → `recordInvite('pro','a@b.example')` once, `door_pro_retired = 1`, phase `sent`, `sentTo` set; remount same day → `door === null`; invalid → `error = field.errEmail`, nothing recorded; empty field → nothing; prefill from `auth.currentEmail` only when signed in | hook |
| FR-008 | `doors.hook.test.tsx`: `hide()` → `doors_hidden = 1`, `door === null`, no record call; `decideDoor` with hidden → null | hook + pure |
| SC-003, FR-013 | `boundary.test.ts`: read `flows/doors.ts` and `flows/workEmail.ts`; the only `storage.` member calls are `getKv`, `setKv`, `localSummary`, `recordFakeDoorTap`, `recordInvite`, `recordWorkDomain`; no `analytics` reference. Mobile suite: the 005 PostHog mock throws on any other event | source + jest |
| SC-004, FR-010 | `workEmail.test.ts`: every list entry `e@<domain>` → `domainOf` non-null and `isFreeMail` true; `me@acme.example`, `Me@Acme.Example `, `me@sub.acme.example` → `acme.example`, `acme.example`, `sub.acme.example` and `isFreeMail` false; `workEmail.hook.test.tsx`: free → no record | pure + hook |
| FR-009 | `apps/mobile/test/app.test.tsx`: first sign-in → WorkEmail view then `signinFrom`; keep-which path; second sign-in → no WorkEmail; onboarding → never; `skip` marks asked | jest |
| FR-011 | `workEmail.hook.test.tsx`: `save()` with `Me@Acme.Example ` → `recordWorkDomain('acme.example')` once, `setKv('work_domain','acme.example')`; a spy over every `setKv` value and `console.*` argument finds no `@` | hook |
| FR-012 | `account.test.tsx`, `app.test.tsx`: row text, opens WorkEmail with `action.back`, a second save writes a second record | jest |
| SC-005 | `api/metrics_test.go` `TestPayerFiguresDoorScenarios`: 8 learners (7 in the cohort), hand-computed Pro taps 3, team taps 1, invites Pro 2 / team 2, shared domains 1 (exact rows in tasks.md T013) | pure Go |
| SC-006 | `db.test.ts`: rows from the three functions read back through `pendingInstallBatch` with only the fields the contract allows; 005 `TestInstall` already accepts each shape with 200 | jest + Go (existing) |
| SC-007 | `maestro test apps/mobile/e2e/onboarding.yaml` unchanged; `app.test.tsx` case: onboarding, 3 sessions, restart, no sign-in → WorkEmail never mounted | device + jest |
| SC-008 | AVD dev build: 20 sessions ending with a door on screen vs 20 with `doors_hidden = 1`, last-answer-to-Done medians (004 SC-002 method, else `verdict_ms` of the last card + a `done_ms` log added for the measurement and removed after) within 20 ms | device |
| SC-009, FR-015 | `db.test.ts`: set every 006 key, `wipeLocal()` → all gone, `payer_signal` empty; sign-out path (`Account` test) → all kept | jest |
| SC-010, FR-014, FR-016 | `copy.test.ts`: 18 keys in both maps, non-empty; Plain values contain none of `✔`, `exit`, `pts`, `uptime`, `queued`; no 006 value in either map contains `!`, `Unlock`, `Upgrade`, `Premium` | pure |
| FR-001, FR-004 | `done.test.tsx`: card only in `Done`, never in `NothingDue`; `render-all` untouched; card text has no digit other than the `3` in the Pro body and no currency symbol | jest |
| US3 AS2 | `done.test.tsx`: switch skin with the invite panel open → strings change, `email` state and record counts unchanged | jest |
| US1 on device | `e2e/fake-door.yaml` on the AVD; device DB pulled for the two rows; server rows after network return | device |
| US2 on device | AVD with local API: sign in by email code, WorkEmail prefilled, save, `psql` row with the domain and no email; Account row; change | device |

## Ownership (sketch for tasks.md)

| Set | Files | Depends on |
| --- | --- | --- |
| **A. Shared flows** | `packages/app/package.json`, `pnpm-lock.yaml`, `packages/app/src/ports.ts` (3 lines), `packages/app/src/flows/{email,doors,workEmail}.ts`, `packages/app/src/index.ts`, `packages/app/test/{email,doors,doors.hook,workEmail,workEmail.hook}.test.*`, `packages/app/test/{copy,boundary,fakes}.*` (extended) | 011 sets A and B built |
| **B. Copy and guide** | `docs/design/copy/{terminal,plain}.json`, `docs/design/states.md`, `docs/design/README.md` | 011 set A built |
| **C. Mobile** | `apps/mobile/App.tsx`, `apps/mobile/src/screens/{Done,WorkEmail,Account}.tsx`, `apps/mobile/test/{done,workemail,app,account,db}.test.*`, `apps/mobile/e2e/fake-door.yaml` | A, B, 011 set C built (Done, Account, App on hooks; `Button`; `SkinContext`) |
| **D. Go test** | `api/metrics_test.go` | none |
| **E. Device** | AVD runs, measurements, Claims rows | C |

B and D start at once. A starts when 011's package, fakes and `useCopy`
exist. C starts when A's contracts compile and 011's mobile migration has
landed for `Done.tsx`, `Account.tsx` and `App.tsx`. If 004 lands its Done
block before or during C, the card stays the last child; if after, 004
inserts above it (spec Assumptions).

## Project Structure

```text
specs/1-mvp/006-payer-signals/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/flows.ts
└── tasks.md                      # next, after this plan is approved

packages/app/src/ports.ts                         # +3 methods
packages/app/src/flows/{email,doors,workEmail}.ts # new
packages/app/test/{email,doors,doors.hook,workEmail,workEmail.hook}.test.*  # new; copy, boundary, fakes extended
docs/design/copy/{terminal,plain}.json            # +18 keys
docs/design/{states,README}.md                    # rows
apps/mobile/src/screens/WorkEmail.tsx             # new
apps/mobile/src/screens/{Done,Account}.tsx, App.tsx   # changed
apps/mobile/test/{done,workemail}.test.tsx        # new; app, account, db extended
apps/mobile/e2e/fake-door.yaml                    # new
api/metrics_test.go                               # +1 test
```

## Conflicts found

Beyond spec.md "Decisions" (which lists the options and final values), these
came up while planning:

1. **011 `StoragePort` has no payer-signal methods**
   (`specs/1-mvp/011-shared-layer/contracts/ports.ts:55-78`). Final: 006 adds
   `recordFakeDoorTap`, `recordInvite`, `recordWorkDomain` to the port in
   `packages/app/src/ports.ts`; `apps/mobile/src/db.ts` already exports them
   (`:592-603`), so the mobile `satisfies` holds without a mobile change.
2. **011 spec Non-goals list "payer signals (006)"** and its `states.md`
   has 9 screens. Final: 006 adds the WorkEmail screen and the Done door
   block to `states.md`; 011's SC-009 count (63 cells) is superseded by the
   file after 006 and is not rewritten in 011's doc.
3. **`Done.tsx` is a centred fixed column** (`:156`). Final: a `ScrollView`
   with the same centred look when the content fits (research.md section
   3); the seal, `summary`, `next-session` and `seal` test ids are unchanged.
4. **004 FR-010 (draft) adds a streak block to the Done screen.** Final:
   the door card is the last child, below 004's block, whichever lands
   first (spec Assumptions).
5. **The sent state was to persist across re-opens** in the first draft of
   spec FR-007, which would have needed the invite email in `kv` or a read
   of `payer_signal` (FR-013 forbids reading it). Final: a sent show is over
   on unmount; the spec was corrected in place before this plan.
6. **`stage.md` says "optional work email at signup"**; there is no signup
   screen (003 FR-002: sign-in after the first done, never in onboarding).
   Final: "signup" is the first successful sign-in on the install (spec
   Decision 7). On the web the step is offered on the first Done after it
   (014 FR-052): sign-in returns to its route, and `Done.tsx` shows a row to
   `/work-email` that day only. The mobile `App.tsx` routing below is the
   frozen client's (ADR-0021).
7. **007's landing "Bring your team? Tell us."** (`/beta?src=team`) is a
   second team signal, counted from `beta_signup.source` next to the payer
   figures (007 spec FR-010). Final: the two are reported side by side and
   not merged; 006 changes nothing there.
8. **`free-email-domains` adds about 290 KB of JSON to the mobile bundle.**
   Final: accepted (research.md section 1); measured in the build task and
   recorded in Claims. Reversible: swap the import for a trimmed copy.
9. **`daysBetween` may also be wanted by 004 in `core`.** Final: 006 keeps
   its own six-line helper in `flows/email.ts`; if 004 lands one in `core`
   first, 006's task imports it instead (tasks.md T003 note).
10. **`README.md:103` "capture employer and role at signup"** is stale (002
    and 003 already flag it). Final: only the work-email domain, after
    sign-in (stage.md).

No decision here needs an ADR: every one is a constant, a placement or a
copy string that reverses without a migration.

## Claims

| Claim | Status |
| --- | --- |
| `free-email-domains@1.12.13`: `main` = `domains.js` → `require('./domains.json')`; JSON array of 14,324 strings; no dependencies; MIT | Verified: `npm view`, unpkg files parsed with `python3`, 2026-09-29 |
| The list contains `gmail.com`, `googlemail.com`, `outlook.com`, `icloud.com`, `proton.me`, `protonmail.com` and not `acme.example` | Verified: same parse, 2026-09-29 |
| The list adds about 320 KB to the bundle and Metro resolves it from the hoisted `node_modules` | Verified: `expo export --platform android` Hermes bundle 12,494,614 bytes with the import, 12,174,898 with it stubbed out, delta 319,716 bytes (2.6%); Metro resolved it (the export and the AVD dev build run), 2026-09-30 (tasks.md T004). Not trimmed: the cost is small against the bundled content |
| `Date.UTC` day arithmetic is exact for civil dates | Verified: Node `Date.UTC(2027,2,28)-Date.UTC(2027,2,21) === 604800000`, 2026-09-29 |
| `db.ts` exports the three record functions and `localSummary().daysDone` counts distinct done days | Verified: `apps/mobile/src/db.ts:592-603`, `:606-609`, 2026-09-29 |
| `wipeLocal` clears `payer_signal` and every `kv` key but `install_id`; sign-out touches neither | Verified: `apps/mobile/src/db.ts:500-505`; 003 FR-006; `Account.tsx` sign-out path per 005 plan Claims, 2026-09-29 |
| Unsent signals are sent on every sync run through `POST /v1/install/sync` without a token | Verified: `apps/mobile/src/sync.ts:119-142`, 2026-09-29 |
| API accepts email 3–254 with one `@`, domain 1–253 without `@`, lower-cases both, rejects the whole batch on one bad item | Verified: `api/install.go:44-57`, `:86-107`, 2026-09-29 |
| `payerFigures` signature and rules | Verified: `api/metrics.go:299-338`, 2026-09-29 |
| `TestPayerFigures` builds rows from the fixture; a literal `[]payerRow` test needs no fixture | Verified: `api/metrics_test.go:197-206`, `:399-412`, 2026-09-29 |
| The PostHog mock throws on any event outside 005's two | Verified: `apps/mobile/__mocks__/posthog-react-native.ts:41-43`, 2026-09-29 |
| `db.test.ts` already exercises `recordFakeDoorTap` and `recordInvite`; `account`/`app` tests mock all three | Verified: `apps/mobile/test/db.test.ts:57-58`, `account.test.tsx:12-14`, `app.test.tsx:45-47`, 2026-09-29 |
| After-sign-in path ends with `setView(signinFrom)` in two places; 011 moves it to `useAfterSignIn.run()` returning `'done' \| 'keep_which'` and keeps the view machine in `App.tsx` | Verified: `apps/mobile/App.tsx:156-191`; 011 contracts/flows.ts:187-189; 011 FR-018, 2026-09-29 |
| 011 provides `useCopy().t`, `labelFont`, `SkinContext`, `Button`, `test/fakes.ts`, `boundary.test.ts`, `copy.test.ts` | Verified: 011 plan.md "Package layout", "Skin and copy", "Mobile migration", 2026-09-29; present at build time (011 T043 ticked; 006 T010–T019 import them) |
| Done screen structure and centred layout | Verified: `apps/mobile/src/screens/Done.tsx:123-139`, `:156`, 2026-09-29 |
| 004 (draft) shows the streak on Done and Profile, never on a card | Verified: `specs/1-mvp/004-streak-push/spec.md:88-91`, FR-010, 2026-09-29 |
| 007 FR-006 privacy policy covers 006's invite emails and work domains; 007 FR-010 reports `source = team` next to the payer figures | Verified: `specs/1-mvp/007-static-site/spec.md:280-287`, `:351-353`, 2026-09-29 |
| The 3 / 7 / 3 schedule constants | Assumed (spec Assumptions) |
| A `ScrollView` on Done keeps the seal test ids and the Maestro flows green | Verified: AVD dev build 2026-09-30, `onboarding.yaml` and `kill-mid-session.yaml` (run `2026-09-30_161624`, 20/20) pass with the Done `ScrollView` (tasks.md T023) |
| SC-008: the card adds at most 20 ms to last-answer-to-Done | Verified: AVD dev build 2026-09-30, medians 166.5 ms with the team door vs 178.0 ms hidden, n = 20 each (tasks.md T022) |

## Complexity Tracking

No constitution violations.
