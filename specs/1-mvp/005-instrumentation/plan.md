# Implementation Plan: Instrumentation

**Branch**: `main` (no feature branches) | **Date**: 2026-09-28 | **Spec**: [spec.md](./spec.md)

**Status**: Approved 2026-09-29

**Input**: Feature specification from `specs/1-mvp/005-instrumentation/spec.md` (approved 2026-09-28)

## Summary

005 extends 003 and adds no new service. The Go API in `api/` gains one
account-free route (`POST /v1/install/sync`) for install-only done records and
payer signals, one goose migration, and a longer `DELETE /v1/me` that erases
the learner's installs and asks PostHog to delete them. The same Go binary gains
two founder-run subcommands. `api exclude add|remove|list` edits the exclusion
table. `api report` reads Postgres and the beta PostHog project's query API,
measures both sources with one pure function, reconciles them, and prints the
checkpoint report. The app gains one analytics module (the only
`posthog-react-native` import), device migration 4 (two outbox columns and a
`payer_signal` table), and a step at the start of the existing `syncNow()` that
captures events and uploads install records before the 003 learner batch.

The riskiest spec assumption was checked in the SDK source before designing
around it. `posthog-react-native` defaults to `personProfiles:
'identified_only'`, so events from an install that never calls identify create
no person, and `bulk_delete` would find nothing. The client is therefore built
with `personProfiles: 'always'` (research.md section 1). This needs no identify
or alias call and sets no person property, so it contradicts nothing in the
spec.

## Technical Context

**Mobile**: as [003 plan.md](../003-api-sync/plan.md#technical-context). New
dependencies, added with `npx expo install posthog-react-native
expo-file-system`: `posthog-react-native` (4.78.0, latest on 2026-09-28) and
`expo-file-system` (the SDK's persisted queue). The docs' `expo-application`,
`expo-device` and `expo-localization` are optional peers and are left out on
purpose (research.md section 6). The SDK ships no config plugin, but
`expo-file-system` is native, so the dev build is rebuilt once with
`npx expo run:android`. Expo Go is already unused since 003.

**API**: Go 1.27, as 003. No new Go module. The PostHog client is about 60
lines of `net/http`, like `api/supabase.go`. Time zones are loaded with
`time.LoadLocation`, and `time/tzdata` is imported so the report does not
depend on the host's zoneinfo.

**Storage**: Postgres 17, one new migration `api/db/migrations/00003_instrumentation.sql`.

**Testing**: tests are written before code, task by task. Go `testing` covers
the pure metric and reconcile code with no database. Go `testing` with
testcontainers Postgres covers the routes, deletion and the end-to-end report,
with PostHog faked by `httptest`. `jest-expo` covers the app, with
`node:sqlite` behind `expo-sqlite` as 003 does and a manual jest mock of
`posthog-react-native`. The AVD is used for SC-009 only.

**Scale/Scope**: 1 migration, 1 new route, 1 changed route, 2 subcommands
(`exclude`, `report`), about 17 queries; 1 device migration, 1 new mobile module (`analytics.ts`), 4 changed
mobile files (`db.ts`, `sync.ts`, `App.tsx`, `Account.tsx`), 1 fixture
generator.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. Nothing schedules. The fixture generator uses core `localDay` and `endOfLocalDay` so fixture days come from the device's own day logic. |
| II. Thin Go API | Pass with a note. The new route is payer-signal capture plus install-only done records, both named in the constitution's scope ("payer-signal capture") or required by the spec. The report and the exclusion commands are offline subcommands of the same binary, not API routes: it reuses the config, sqlc queries and migrations instead of starting a second Go module. Handlers call generated queries directly. |
| III. Content is versioned data | Pass. Untouched. |
| IV. Minimal diffs | Pass. There is one route for both record kinds instead of four. Pending PostHog deletions are two nullable columns on `install`, not a queue table. The exclusion list is one table edited by subcommands of the existing binary, not an HTTP route or a UI. Emails are resolved by one SQL read of `auth.users`, not a Supabase admin client. Two mobile dependencies are added, not five. There is no PostHog React provider, since one module-level client is enough. |
| V. Verified or assumed | Pass. Claims table below; the SDK facts come from reading its source. |

## Design

### Server schema

One migration, `00003_instrumentation.sql` (full SQL in
[data-model.md](./data-model.md)):

| Change | For |
| --- | --- |
| `install.erased_at`, `install.posthog_deleted_at` | FR-025, FR-026, FR-027 (pending = erased and not yet deleted) |
| new `install_day_done` (PK `install_id, local_day`; `time_zone` nullable for pre-003 sessions) | FR-001, FR-002 |
| new `payer_signal` (PK `id`, `kind` + CHECKs) | FR-021 |
| new `cohort_exclusion` (PK `kind, value`; `kind` `email` or `install`, `value` lower-cased, `added_at`, `note`) | FR-009 |

`cohort_exclusion` holds the only emails 005 keeps apart from invite emails.
Account deletion leaves its rows in place (data-model.md, "`cohort_exclusion`").

New queries, sqlc, in two new files so they do not collide with 003's:

- `api/db/queries/instrumentation.sql`: `EnsureInstall`, `InsertInstallDay`
  (`:batchexec`), `InsertPayerSignal` (`:batchexec`), `EraseLearnerInstalls`
  (`:many`, `RETURNING id`), `DeleteInstallDays`, `DeletePayerSignals` (both
  `install_id = ANY(@ids::uuid[])`), `PendingPosthogDeletions` (`:many`,
  `LIMIT 1000`, oldest first), `MarkPosthogDeleted`.
- `api/db/queries/report.sql`: `ServerDoneRows` (the union in data-model.md
  "Report model", with `received_at`), `InstallLinks` (id, learner_id,
  erased_at), `PayerSignalRows`, `AddExclusion` (upsert of the note),
  `RemoveExclusion` (`:execrows`, so `remove` can report "not found"),
  `ListExclusions`.

The email lookup (`SELECT id FROM auth.users WHERE lower(email) = lower($1)`)
is a plain `pool.QueryRow` in `report.go`. sqlc cannot see `auth.users`, which
is not in `db/migrations`, and it must not be added there (ADR-0006).

### API changes (`api/`)

- **`install.go` (new)**: `postInstallSync`, as in
  [contracts/api.md](./contracts/api.md). Decode with `http.MaxBytesReader`
  (1 MiB), validate everything first, then one transaction: `EnsureInstall`,
  then the batch inserts. It reuses `parseUUID`, `day`, `ms`, `maxSyncBody`,
  `maxSyncItems` and `writeError` from `handlers.go`. There is no advisory lock:
  both inserts are `DO NOTHING` on their keys, so concurrent batches for one
  install cannot conflict.
- **`auth.go`**: the `X-App-Version` check (`auth.go:19-22`) moves into
  `func (s *server) versionOK(w, r) bool`. `authed` calls it first as before,
  and the new route calls it too. Behaviour for 003 routes is unchanged, and
  `auth_test.go`'s 426 case still covers it.
- **`handlers.go`**: registers `POST /v1/install/sync` in `routes()` (no
  `authed`). `deleteMe` becomes: transaction (`LockLearner`,
  `EraseLearnerInstalls`, `DeleteInstallDays`, `DeletePayerSignals`,
  `DeleteLearner`), then `s.posthog.deletePending(ctx)` with its error only
  logged, then the unchanged Supabase call.
- **`posthog.go` (new)**: `type posthogAPI struct { host, projectID, key string; client *http.Client }`
  with two methods. `deletePending(ctx, q)` loops `PendingPosthogDeletions` →
  `bulk_delete` → `MarkPosthogDeleted` until no pending rows remain or a batch
  fails. `query(ctx, hogql)` pages as in the contract. A nil `*posthogAPI` (env
  unset) makes `deletePending` a no-op that returns an "unconfigured" error the
  caller logs. The client timeout is 5 s.
- **`main.go`**: `config` gains `PostHogHost`, `PostHogProjectID`,
  `PostHogKey` (env in the contract). `newServer` builds the client. `main`
  gains `case "report": err = report(ctx, cfg, os.Args[2:])` and
  `case "exclude": err = exclude(ctx, cfg, os.Args[2:])`, and the usage line
  lists both.

### Founder-run commands: `api exclude` and `api report`

Both are subcommands of the existing binary, run from the founder's machine
against the production database. They have no endpoint and no schedule.
`api/exclude.go` holds the exclusion commands (about 60 lines). `api/report.go`
holds the report I/O (flags, DB, PostHog, output), and `api/metrics.go` holds
the pure code (no I/O, no clock).

```bash
export DATABASE_URL=… POSTHOG_HOST=https://eu.posthog.com POSTHOG_PROJECT_ID=<beta> POSTHOG_PERSONAL_API_KEY=phx_…
go -C api run . exclude add founder@example.com --note founder
go -C api run . exclude add 6f1c0b5e-2d7a-4c1e-9b0a-3f4e5d6c7b8a --note "friend, unsigned"
go -C api run . exclude list
go -C api run . exclude remove founder@example.com
go -C api run . report --launch 2026-12-20 [--as-of 2027-02-15]
```

**`api exclude`** (FR-009) needs only `DATABASE_URL`:

| Command | Effect |
| --- | --- |
| `add <value> [--note text]` | lower-cases `value`; a UUID gives `kind = install`, one `@` gives `kind = email`, anything else exits 1; upserts the row (`AddExclusion`) |
| `remove <value>` | deletes the row; exits 1 with "not found" if there was none |
| `list` | prints `kind`, `value`, `added_at`, `note`, and for an email whether it currently matches a learner in `auth.users` |

**`api report`** flags:

| Flag | Required | Meaning |
| --- | --- | --- |
| `--launch` | yes | beta launch date, `YYYY-MM-DD`, supplied by the founder and never derived (FR-010) |
| `--as-of` | no | the date the report treats as today, default the current local date. It makes runs reproducible (FR-012) and gives tests a fixed clock |

**Steps:**

1. Retry pending PostHog deletions (`deletePending`, FR-027), and remember
   how many are still pending.
2. Load the server rows (`ServerDoneRows`), the install links and erased
   installs (`InstallLinks`), the PostHog rows (`query`), the payer signals
   (`PayerSignalRows`) and the exclusions (`ListExclusions`).
3. Resolve exclusions per source. For an email, look up `auth.users` and use
   the learner id as the key; an email with no account excludes nothing. For
   an install id, use that install's key in each source.
4. `measure()` runs once per source, the two computations:

   | Step | Rule (spec) |
   | --- | --- |
   | drop | rows of erased installs (both sources, from the server's list) |
   | done days | distinct `local_day` per key (FR-006); a record with a null zone counts like any other (FR-001) |
   | day 0, day N | earliest done day; day N = day 0 + N calendar days on civil dates (FR-007) |
   | candidates | day 0 ≥ launch, key not excluded (FR-008) |
   | checkpoint | launch + 56 days (FR-010) |
   | beta cohort | candidates with day 0 + 30 ≤ checkpoint (FR-008) |
   | metrics | cohort size; D30 active = done on day 30; week-1 completion = done on ≥ 4 of days 0–6 (FR-011) |
   | later candidates | the rest, with the same per-learner values, marked outside the verdict (FR-012) |
   | verdict | only if as-of > checkpoint: missed if D30 < 10%, W1 < 40% or cohort < 50 (FR-011) |
   | flags (server only) | clock skew: `done_at > received_at + 5 min`; inconsistent day: `local_day ≠ date(done_at in time_zone)`, skipped when the zone is null; possibly pending: a cohort learner whose latest `received_at` is before the end of their day 30 in their latest non-null `time_zone`, or UTC if none (FR-015) |

5. `reconcile(server, posthog)` (FR-013, FR-014): compare the cohort key sets,
   day 0 per key, and the done flag for days 0–6 and 30 per key. Each mismatch
   becomes `{key, what: "cohort" | "day0" | "day N", server, posthog}`, sorted
   by key and what. Agreement means an empty list; otherwise the verdict is
   printed as "unagreed".
6. Payer figures over the server cohort (FR-023, FR-024): Pro and team tap
   rates are distinct keys with at least one tap divided by cohort size. Invite
   emails per door are distinct lower-cased emails. Shared domains count the
   domains whose latest value per key is held by at least 2 keys. The output
   labels them single-sourced.
7. Print.

**Output**: plain text on stdout, one section per block in this order: header
(run time, `--as-of`, launch, checkpoint), sources (a table with a server
column and a PostHog column: candidates, cohort size, D30 count and %, W1
count and %), agreement ("sources agree" or "sources disagree" plus the
difference list), verdict, later candidates, flags, pending PostHog deletions,
payer signals. Only the run-time line changes between two runs on the same
data and flags. The exit code is 0 whenever the report is produced, and 1 on
missing flags, env or I/O errors. `report()` builds a `reportResult` struct
and a separate `render(reportResult) string` prints it, so tests assert on the
struct and one golden test covers the text.

### App (`apps/mobile/`)

- **`src/analytics.ts` (new, the only `posthog-react-native` import):**

  ```ts
  new PostHog(process.env.EXPO_PUBLIC_POSTHOG_KEY ?? 'disabled', {
    host: 'https://eu.i.posthog.com',
    disabled: !process.env.EXPO_PUBLIC_POSTHOG_KEY,     // jest: no key, nothing sent (FR-016)
    bootstrap: { distinctId: getKv('install_id')!, isIdentifiedId: false },  // distinct id = install id
    personProfiles: 'always',                            // research.md section 1 (FR-016, FR-026)
    captureAppLifecycleEvents: false,                    // FR-017
    disableGeoip: true,                                  // FR-018
    preloadFeatureFlags: false, disableRemoteFeatureFlags: true, disableSurveys: true,  // FR-017: flags off
  })
  ```

  **Two projects (FR-016).** `EXPO_PUBLIC_POSTHOG_KEY` is inlined at build
  time. Development builds (`expo run:android`) get the **dev** project's token
  from the founder's shell. The beta build gets the **beta** project's token
  from its build environment, which 009 defines; the repo has no `eas.json`
  yet. The code has no environment switch: one variable, a different value per
  build. The report, `DELETE /v1/me` in production, and the checkpoint use only
  the beta project (`POSTHOG_PROJECT_ID`), so dev installs never reach cohort
  data.

  It is created lazily on first use, after `openDb()`. There is no
  `PostHogProvider`, so there is no autocapture or screen tracking, and
  `enableSessionReplay` keeps its default `false`. It exports four functions:
  `captureDayDone(row)`, `captureInstallLinked(learnerId)`,
  `flushAnalytics()`, and `dropQueuedEvents()`
  (`setPersistedProperty(PostHogPersistedProperty.Queue, null)`). Nothing else
  from the SDK leaks out. None of them throws: each is wrapped so a PostHog
  failure is never seen (FR-019).
- **`src/db.ts`:** migration 4 (data-model.md). It adds
  `pendingInstallBatch(limit)` (done days with `install_synced = 0` plus
  unsent `payer_signal` rows), `markInstallSynced(batch)`,
  `uncapturedDoneDays()` and `markCaptured(uid)`. It adds the FR-022
  functions for 006: `recordFakeDoorTap(door)`, `recordInvite(door, email)`
  and `recordWorkDomain(domain)`, each one insert with `UUID_SQL`. It updates
  `replaceAll` to insert with `install_synced = 1, event_captured = 1`, and
  `wipeLocal` to delete `payer_signal` too.
- **`src/sync.ts`**, inside the existing single-flight `run()`, after the
  `update_required` check (an app the server has refused as too old sends
  nothing, install records included) and before the learner batch:
  1. for each `uncapturedDoneDays()` row: `captureDayDone(row)`, then
     `markCaptured(local_day)`. This is FR-017's "start of the first sync run
     after the day is done", exactly once per day. A trigger that arrives
     while a sync is in flight (for example a request hanging on a
     black-holed network) is a no-op by 003's single flight, so the capture
     waits for the next run. It is local only: the SDK queues the event and
     sends it itself (FR-019);
  2. `POST /v1/install/sync` with `pendingInstallBatch(500)`, through the
     existing `request()` with a new `auth = false` option that skips the
     token and the `Authorization` header. It uses the same 413-halving, 5xx
     back-off and 426 handling. On 200 it calls `markInstallSynced`;
  3. the unchanged 003 learner batch, which returns early when signed out as
     today.

  Every existing trigger (app open, network return, `onDone`, foreground;
  `App.tsx:103-137`, `:271-275`) therefore also sends install records, with
  no new trigger (FR-003). The `choosing` pause during KeepWhich
  (`App.tsx:104-105`) pauses these as well; they go out when the learner has
  chosen.
- **`App.tsx`**: in `afterSignIn`, right after `putMe()` succeeds
  (`App.tsx:158`), it calls `captureInstallLinked(me.learner_id)` (FR-017).
- **`src/screens/Account.tsx`** `deleteForGood` (`Account.tsx:61-67`)
  becomes: `await flushAnalytics()` (errors swallowed), then
  `deleteAccount()`, then `dropQueuedEvents()`, `signOut`, `wipeLocal`, and
  `onDeleted`. Flushing first means everything captured so far reaches
  PostHog before the deletion request, and PostHog deletes events captured
  before the request (research.md section 3). Clearing after a confirmed
  deletion drops anything the flush could not send (FR-028). If
  `deleteAccount()` throws, nothing is dropped.
- **Test mock** `apps/mobile/__mocks__/posthog-react-native.ts`: a manual mock
  next to `node_modules`, which jest applies to a node module without a
  `jest.mock` call. It exports `PostHogPersistedProperty = { Queue: 'queue' }`
  and a `default` class that records constructor options and every call in an
  exported `calls` array. Its `capture` throws on any event name other than
  the two in FR-017, or any property key outside that event's list. Its
  `identify`, `alias`, `group` and `createPersonProfile` throw. SC-005 holds
  across the whole suite because any test that would break the rule fails.

### Fixtures (`packages/core/scripts/cohort.ts`, new)

It is written in TypeScript, like `scripts/history.ts`, so every `local_day`
and `done_at` comes from core `localDay` and `endOfLocalDay` with real zones.
The same scenario table produces two files:

- `api/testdata/cohort-60.json`: 60 learners. The fixture's launch date is
  `2027-02-20`, not the real one, so that its window (to 2027-04-17) contains
  both DST starts. No northern-hemisphere DST change falls between 2026-12-20
  and 2027-02-14. The scenario list covers every spec edge case: unsigned;
  sign-in after 4 days (install records for days 0–3 plus `daily_session` rows
  for the same days); two devices; unsigned reinstall (two keys); a DST night
  (`America/New_York` 2027-03-14 and `Europe/Berlin` 2027-03-28);
  `America/Los_Angeles` → `Pacific/Auckland` across the date line on day 29, so
  a local date is skipped and day 30 is missed; day 30 on the checkpoint date;
  an account deletion (erased install); exclusion by install id and by email;
  a day with a null zone (pre-003 session) that still counts; a clock-skewed
  record; a possibly pending learner; payer signals. It writes the server
  tables (`install`, `install_day_done`, `daily_session`, `payer_signal`,
  `cohort_exclusion`, and an `auth_users` list for the email stand-in), the
  PostHog rows (the query result shape), and `expected`. `expected` is written by hand in the scenario table as
  per-learner day 0 and cohort membership, plus totals. It is never computed
  by the code under test.
- `api/testdata/cohort-55.json`: 55 candidates, 47 with day 30 on or before
  launch + 56 and 8 after (SC-007).

Run: `pnpm --filter core exec tsx scripts/cohort.ts`. Both outputs are
committed.

## Verification

Tests are written first and fail first. Go tests with Docker need
`export DOCKER_HOST=unix://$HOME/.orbstack/run/docker.sock` (003 quickstart).

| SC / FR | Test | Kind |
| --- | --- | --- |
| SC-001 | `api/report_test.go` `TestReportCohort60`: load `cohort-60.json` into Postgres, including a stand-in `auth.users` created by the test; fake PostHog serves its rows; `report(--as-of launch+60)` result equals `expected`; sources agree. Also `api/metrics_test.go` `TestMeasureCohort60` on the same rows with no DB | Docker + pure |
| SC-002 | `api/metrics_test.go` `TestReconcileSingleDifference`: for every cohort key and every day in 0–6 and 30, remove the row from one source, or add it where missing; `reconcile` returns exactly one difference naming that key and day | pure |
| SC-003, FR-001, FR-002 | `api/install_test.go`: same batch 3 times plus a dropped-confirmation re-send → one row per install and day; changed `done_at` on re-send is ignored; `time_zone: null` → 200 and a row with NULL zone; `time_zone: ""` → 400; each other invalid field in the contract table → 400 and nothing stored; 426 for an old app; no `Authorization` needed | Docker |
| SC-004 | `api/install_test.go` `TestSignInAfterUnsignedDays`: install records for days 0–3, then `PUT /v1/me` and `POST /v1/sync` with the same 4 sessions → `ServerDoneRows` gives 4 distinct days for the learner key. `apps/mobile/test/sync.test.ts`: 4 done days unsigned → 4 `captureDayDone` calls and 4 install records sent; after sign-in, one `install_linked`; no second capture of those days | Docker + jest |
| SC-005, FR-016–FR-018 | `__mocks__/posthog-react-native.ts` rules over the whole suite, plus `apps/mobile/test/analytics.test.ts`: constructor options exactly as above; `bootstrap.distinctId === kv.install_id`; `disabled` when the key env is unset | jest |
| FR-003, FR-017 | `apps/mobile/test/sync.test.ts`: install upload runs signed out, signed in and after sign-out; 413 halving; a 200 marks only sent rows; `daily_session_done` captured once per day across repeated syncs; restored sessions are neither captured nor sent; a pre-003 done session with NULL zone is sent with `time_zone: null`. `migrations.test.ts`: v3 → v4 keeps rows, marks existing done sessions captured and leaves them unsent (`install_synced = 0`), creates `payer_signal` | jest |
| SC-006, FR-025, FR-026 | `api/delete_test.go` extended: learner with 2 installs, install records and signals; `DELETE /v1/me` with a fake PostHog returning 202 → no rows in `install_day_done`/`payer_signal` for them, both installs erased and not pending, fake received one `bulk_delete` with both ids and `delete_events: true`; report excludes them | Docker |
| SC-007 | `api/metrics_test.go` `TestMeasureCohort55`: checkpoint launch+56, cohort 47, "missed: beta cohort under 50", 8 later candidates listed, metrics over 47 | pure |
| SC-008, FR-023 | `api/metrics_test.go` `TestPayerFigures` on `cohort-60.json` payer rows: 4 figures equal `expected` | pure |
| SC-009, FR-019 | AVD, dev build: 20 answers with airplane mode vs 20 online, `verdict_ms` medians within 50 ms (003 SC-003 method) | device |
| SC-010, FR-027 | `api/delete_test.go`: fake PostHog returns 500, then hangs past the timeout (the test sets a short client timeout), then answers `deletion_errors: ["x"]` → `DELETE /v1/me` still 204, rows gone, installs pending; another learner's `DELETE /v1/me` with fake 202 clears both; separately a `report` run with fake 202 clears pending and prints 0 pending | Docker |
| FR-028 | `apps/mobile/test/account.test.tsx`: delete calls `flush` before `DELETE /v1/me` and clears the queue after a 204; on a failed delete the queue is not cleared | jest |
| FR-012 | `api/report_test.go` `TestReportDeterministic`: two runs, same struct; golden text equal except the run-time line. Missing or malformed `--launch` → exit 1 | Docker |
| FR-009 | `api/exclude_test.go`: `add` lower-cases and infers `kind` (UUID → install, `@` → email, else exit 1); a second `add` updates the note, no duplicate; `remove` of a missing value exits 1; `list` shows whether an email matches `auth.users`; account deletion leaves exclusion rows in place; the report excludes an email-excluded learner and an install-excluded unsigned install | Docker |
| Migration | `api/main_test.go` `TestMigrations`: table list gains `install_day_done`, `payer_signal`, `cohort_exclusion`, all with RLS | Docker |

## Ownership (sketch for tasks.md)

Disjoint file sets that parallel build agents can own. The arrows are order
dependencies.

| Set | Files | Depends on |
| --- | --- | --- |
| **A. Go schema** | `api/db/migrations/00003_instrumentation.sql`, `api/db/queries/instrumentation.sql`, `api/db/queries/report.sql`, `api/db/sqlc/*` (generated), `api/main_test.go` (table list) | none |
| **B. Go API** | `api/install.go`, `api/posthog.go`, `api/auth.go`, `api/handlers.go`, `api/main.go` (config fields and the `report` and `exclude` cases calling `report(ctx, cfg, args)` and `exclude(ctx, cfg, args)`), `api/install_test.go`, `api/delete_test.go`, `api/posthog_fake_test.go` (fake PostHog used by B and C), `api/helpers_test.go` (config in `newTestAPI`) | A |
| **C. Go founder commands** | `api/report.go`, `api/metrics.go`, `api/exclude.go`, `api/metrics_test.go`, `api/report_test.go`, `api/exclude_test.go` | A; E for fixtures; B for `posthog.go`, the fake and the `main.go` cases |
| **D. Mobile** | `apps/mobile/package.json`, `pnpm-lock.yaml`, `apps/mobile/src/analytics.ts`, `apps/mobile/src/db.ts`, `apps/mobile/src/sync.ts`, `apps/mobile/App.tsx`, `apps/mobile/src/screens/Account.tsx`, `apps/mobile/__mocks__/posthog-react-native.ts`, `apps/mobile/test/{analytics,sync,migrations,account,db}.test.*` | none (contract only) |
| **E. Fixtures** | `packages/core/scripts/cohort.ts`, `api/testdata/cohort-60.json`, `api/testdata/cohort-55.json` | none |

The pure metric code in C (`metrics.go`) needs only E, so C can start before B
finishes and pick up `posthog.go` for `report.go` last.

## Project Structure

```text
specs/1-mvp/005-instrumentation/
├── spec.md                 # approved
├── research.md
├── plan.md
├── data-model.md
├── contracts/api.md
├── quickstart.md
└── tasks.md                # next, after this plan is approved

api/db/migrations/00003_instrumentation.sql     # new
api/db/queries/{instrumentation,report}.sql     # new
api/{install,posthog,report,metrics,exclude}.go  # new
api/{auth,handlers,main}.go                     # changed
api/{install,report,metrics,exclude,posthog_fake}_test.go  # new
api/{delete,main,helpers}_test.go               # changed
api/testdata/cohort-{60,55}.json                # generated
packages/core/scripts/cohort.ts                 # new
apps/mobile/src/analytics.ts                    # new
apps/mobile/__mocks__/posthog-react-native.ts   # new
apps/mobile/src/{db,sync}.ts, App.tsx, src/screens/Account.tsx  # changed
apps/mobile/test/analytics.test.ts              # new; sync, migrations, account, db tests extended
```

## Handoff notes to 006

- Record payer signals only through the FR-022 functions in `db.ts`:
  `recordFakeDoorTap(door)`, `recordInvite(door, email)`,
  `recordWorkDomain(domain)`. Send the domain only; the work email itself
  never leaves the device.
- **Invite emails and work domains are stored lower-cased by the API**
  (contracts/api.md), and the report counts them case-insensitively. 006 may
  lower-case on the device too, but must not depend on case being kept.
- Nothing about payer signals goes to PostHog (FR-021). 006 adds no event.

## Accounts and keys the user must create (user-owned tasks)

- One PostHog Cloud EU organisation with two projects, **beta** and **dev**.
  Beta settings: discard client IP (FR-018; whether this setting exists is
  still assumed, spec Claims) and session replay off.
- Two project tokens (`phc_…`): dev for the founder's shell when building
  development builds, and beta for the beta build environment only (009).
- A personal API key (`phx_…`) with query read and person write, for the
  production API environment and the founder's shell (beta project id). The
  dev API environment uses the dev project id.

## Claims

| Claim | Status |
| --- | --- |
| `posthog-react-native` latest is 4.78.0, depending on `@posthog/core ^1.55.2` | Verified: `npm view posthog-react-native version dependencies`, 2026-09-28 |
| SDK default `personProfiles` is `identified_only`; events before identify carry `$process_person_profile: false`; `'always'` processes persons for anonymous ids | Verified: `@posthog/core@1.55.2` `dist/posthog-core.js:50`, `:230-243`, `:830-837`; `dist/types.d.ts:196-232`, 2026-09-28 |
| `bootstrap {distinctId, isIdentifiedId:false}` sets the anonymous id once; `getDistinctId()` falls back to it | Verified: `dist/posthog-core.js:53-65`, `:166-178`, 2026-09-28 |
| The SDK queue is persisted (file storage via `expo-file-system`), capped at 1000, oldest dropped | Verified: `dist/posthog-core-stateless.js:625-645`; `posthog-react-native` `dist/native-deps.js`; `dist/posthog-rn.d.ts:8-14`, 2026-09-28 |
| `reset()` keeps the queue; `setPersistedProperty` and `flush` are public | Verified: `dist/posthog-core.js:95-106`; `dist/posthog-rn.d.ts:283-284`, `:440`, 2026-09-28 |
| `captureAppLifecycleEvents` defaults to true; `disableGeoip` defaults to false; session replay defaults to false | Verified: `dist/posthog-rn.d.ts:29-47`; `dist/types.d.ts:167-172`; `dist/posthog-core.js:40`, 2026-09-28 |
| Autocapture needs `PostHogProvider` | Verified: ctx7 `/websites/posthog_libraries_react-native`, 2026-09-28 |
| All SDK peers are optional; no config plugin ships | Verified: `package/package.json` `peerDependenciesMeta`; `ls -a package` → `dist LICENSE package.json README.md tooling`, 2026-09-28 |
| Device, locale and app-version properties come only from `expo-application`, `expo-device`, `expo-localization` | Verified: `dist/native-deps.js` `getAppProperties`, 2026-09-28 |
| `@babel/runtime`, required by the SDK dist, resolves through the hoisted root | Verified: `.npmrc` `node-linker=hoisted`; `node_modules/@babel/runtime` exists, 2026-09-28 |
| 4.78.0 builds with Expo SDK 57 / RN 0.86.3 | Assumed; first dev build (quickstart step 4) |
| EU private host `https://eu.posthog.com`, ingestion `https://eu.i.posthog.com` | Verified: ctx7 `/posthog/posthog.com` `docs/api/index.mdx`, 2026-09-28 |
| `bulk_delete` takes `distinct_ids` (≤ 1000) and `delete_events`, returns 202 with `persons_found`, `deletion_errors`; deletion is queued | Verified: ctx7 `/websites/posthog` (posthog.com/docs/api/persons), 2026-09-28 |
| `bulk_delete` accepts a JSON body | Assumed; quickstart step 5 |
| A person exists for an anonymous id captured with `personProfiles: 'always'` | Assumed (documented intent, `types.d.ts:198`); quickstart step 5 checks `persons_found: 1` |
| Events flushed before the deletion request are deleted by it | Assumed; ingestion lag not documented in what was read |
| Personal API key scopes `query:read`, `person:write` | Assumed |
| Query API returns `results` + `columns`; `LIMIT/OFFSET` paging; `properties.x` in HogQL | Assumed; quickstart step 5 |
| `auth.users` has `id` and `email`, readable by SQL | Verified: ctx7 `/supabase/supabase` (`managing-user-data.mdx`, pg-meta `get-users-paginated.ts`), 2026-09-28 |
| `DELETE /v1/me` today deletes the learner row outside a transaction, then calls Supabase | Verified: `api/handlers.go:495-510`, 2026-09-28 |
| `ON DELETE SET NULL` clears `install.learner_id`, so installs must be erased first | Verified: `api/db/migrations/00001_init.sql:13`, 2026-09-28 |
| The 426 check sits inside `authed`, before the token check | Verified: `api/auth.go:17-22`, 2026-09-28 |
| One `session` row per local day on the device | Verified: `session.local_day TEXT PRIMARY KEY`, `apps/mobile/src/db.ts:34-39`, 2026-09-28 |
| `syncNow` is single-flight; `request()` throws `signed_out` without a token | Verified: `apps/mobile/src/sync.ts:38-41`, `:76-82`, 2026-09-28 |
| Sync triggers: app open, network return, foreground, `onDone`; paused while KeepWhich is open | Verified: `apps/mobile/App.tsx:103-137`, `:271-275`, 2026-09-28 |
| Account deletion flow: `deleteAccount`, `signOut`, `wipeLocal` | Verified: `apps/mobile/src/screens/Account.tsx:61-67`, 2026-09-28 |
| `wipeLocal` keeps only `install_id` in `kv` | Verified: `apps/mobile/src/db.ts:483-487`, 2026-09-28 |
| App tests run `expo-sqlite` on `node:sqlite` with fetch mocked | Verified: `apps/mobile/test/sync.test.ts:1-28`, 2026-09-28 |
| A `__mocks__` directory under jest's `roots` mocks a node module without `jest.mock` under `jest-expo` | Verified: `jest --showConfig` gives `rootDir` and `roots` = `apps/mobile`; a throwaway test importing `posthog-react-native` received the mock class with no `jest.mock` call, 2026-09-29. The rule is "within `roots`", not adjacency to the hoisted root `node_modules` |
| Go API tests use testcontainers `postgres:17-alpine` and an `httptest` fake for Supabase | Verified: `api/main_test.go:27-32`, `api/helpers_test.go:25-63`, 2026-09-28 |
| Core exports `localDay`, `endOfLocalDay` used by the 003 fixture generator | Verified: `packages/core/scripts/history.ts:10`, 2026-09-28 |
| Europe/Berlin starts DST on 2027-03-28 and America/New_York on 2027-03-14; neither zone changes offset between 2026-12-20 and 2027-02-14 | Verified: `Intl.DateTimeFormat` offsets in Node (Berlin GMT+1 → GMT+2 across 03-28, New York GMT-5 → GMT-4 across 03-14, 0 hourly changes in the window), 2026-09-28 |
| Los Angeles (GMT-8) and Auckland (GMT+13) are 21 h apart in March 2027, so an overnight flight skips a local date | Verified offsets: same `Intl` check, 2026-09-28. The generator asserts the skipped date with core `localDay` |
| PostHog free tier allows a second project | Assumed |
