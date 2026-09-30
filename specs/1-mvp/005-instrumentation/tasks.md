# Tasks: Instrumentation

**Input**: `specs/1-mvp/005-instrumentation/` — [spec.md](./spec.md), [plan.md](./plan.md),
[data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md),
[research.md](./research.md), [quickstart.md](./quickstart.md)

**Status**: Approved 2026-09-29

**Tests**: included. SC-001 to SC-008 and SC-010 are automated checks and
CLAUDE.md requires every task to name its verification. Tests are written
before the code they cover wherever plan.md "Verification" names a test file.
SC-009 is on-device.

**Rules**: work on `main`, one commit per finished task. Tick a task only after
its **Verify** step passes. If a task has to diverge from the spec, update
`spec.md` in place first (CLAUDE.md). When a task turns an Assumed row in
plan.md or spec.md Claims into a measurement, update that row in place.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the spec user story (US1–US5) the task serves
- **User-owned**: needs an account, key or device only the user has; the tasks
  it blocks are named in the task

## Path conventions

pnpm workspace: `packages/core/` (pure TS), `apps/mobile/` (Expo app). Go
service in `api/`, run with `go -C api …`, so no `cd` is needed. Go tests need
Docker: `export DOCKER_HOST=unix://$HOME/.orbstack/run/docker.sock`. Never run
`go run . migrate` against the shared `ss-pg` container while another feature's
migration is in flight; the Go tests migrate their own testcontainers database.

On-device checks run on the Android AVD `skillstreak` with the debug dev build
(`pnpm --filter mobile exec expo run:android`), Metro on 8081 and the local API
at `http://10.0.2.2:8080`, as 003. Device DB pulls use the 003 pattern
(`adb exec-out run-as com.skillstreak.mobile cat files/SQLite/skillstreak.db > /tmp/ss.db`).
`verdict_ms` comes from `adb logcat` as in 003 SC-003.

Another feature (010, question bank) builds in the same tree at the same time
and owns `api/db/migrations/00002_content.sql` and `api/migrations_test.go`.
Nothing here edits those; `TestMigrations` in `api/main_test.go` asserts that
005's tables exist with RLS and that every public table has RLS, and no longer
fails on tables it does not list, so 010's tables do not break it.

## File ownership (for parallel agents)

Sets A–E from plan.md "Ownership". Never two agents on one file.

| Set | Files | Tasks |
| --- | --- | --- |
| **A. Go schema** | `api/db/migrations/00003_instrumentation.sql`, `api/db/queries/{instrumentation,report}.sql`, `api/db/sqlc/*` (generated), `api/main_test.go` (table list) | T004, T005 |
| **B. Go API** | `api/install.go`, `api/posthog.go`, `api/auth.go`, `api/handlers.go`, `api/main.go`, `api/install_test.go`, `api/delete_test.go`, `api/posthog_fake_test.go`, `api/helpers_test.go` | T007–T010 |
| **C. Go founder commands** | `api/report.go`, `api/metrics.go`, `api/exclude.go`, `api/metrics_test.go`, `api/report_test.go`, `api/exclude_test.go` | T011–T014 |
| **D. Mobile** | `apps/mobile/package.json`, `pnpm-lock.yaml`, `apps/mobile/src/analytics.ts`, `apps/mobile/src/db.ts`, `apps/mobile/src/sync.ts`, `apps/mobile/App.tsx`, `apps/mobile/src/screens/Account.tsx`, `apps/mobile/__mocks__/posthog-react-native.ts`, `apps/mobile/test/{analytics,sync,migrations,account,db,app}.test.*` | T015–T024 |
| **E. Fixtures** | `packages/core/scripts/cohort.ts`, `api/testdata/cohort-60.json`, `api/testdata/cohort-55.json` | T006 |

A, D and E start at once. B starts after A. C's pure half (T011, T012) starts
after E; its report half (T013, T014) after B. User-owned tasks T001–T003 start
now because they have lead time.

---

## Phase 1: User-owned setup (start now, in parallel with everything)

**Purpose**: the PostHog accounts and keys. Nothing in Phases 2–6 waits on
these; they block only the live checks in Phase 7 and the beta build (009).

- [ ] T001 **User-owned.** Create one PostHog Cloud EU organisation with two projects, **beta** and **dev** (plan.md "Accounts and keys"). On the beta project: discard client IP (FR-018; whether the setting exists is an Assumed row in spec.md Claims) and session replay off. **Blocks**: T025, T026 (dev token), T027, beta launch. **Verify**: both projects show in the EU app host `https://eu.posthog.com`; the spec.md Claims rows "A PostHog project can be set to discard client IP addresses" and "PostHog free tier allows a second project" (plan.md Claims) become Verified with the date, or state the alternative.
- [ ] T002 **User-owned.** Take the two project tokens (`phc_…`). The **dev** token goes in the founder's shell as `EXPO_PUBLIC_POSTHOG_KEY` for development builds only. The **beta** token goes only in the beta build's environment, defined by 009; it never enters the founder's shell or the repo. **Blocks**: T025, T027. **Verify**: `echo $EXPO_PUBLIC_POSTHOG_KEY` in the founder's shell prints the dev token; the beta token is recorded where 009 will read it, outside the repo.
- [ ] T003 **User-owned.** Create a personal API key (`phx_…`) with query read and person write (plan.md Claims "Personal API key scopes" is Assumed: record the scope names the UI offers). Set `POSTHOG_HOST=https://eu.posthog.com`, `POSTHOG_PROJECT_ID=<beta id>`, `POSTHOG_PERSONAL_API_KEY` in the production API environment and the founder's shell; the dev API environment gets the dev project id. **Blocks**: T027. **Verify**: `curl -s -H "Authorization: Bearer $POSTHOG_PERSONAL_API_KEY" $POSTHOG_HOST/api/projects/$POSTHOG_PROJECT_ID/` returns the project; plan.md Claims row "Personal API key scopes" becomes Verified with the scope names.

**Checkpoint**: none of Phases 2–6 depend on this phase.

---

## Phase 2: Foundational — server schema and fixtures (owners: A, E; parallel)

**Purpose**: the migration, the queries, and the scripted cohort every metric
test uses.

**⚠️ No user story work starts before A is done (B, C) or E is done (C).**

### Schema (owner: A)

- [x] T004 [P] Write `api/db/migrations/00003_instrumentation.sql` exactly as data-model.md "Server database" (`install.erased_at`, `install.posthog_deleted_at`, `install_day_done`, `payer_signal` with its kind CHECK and index, `cohort_exclusion` with the lower-case CHECK, RLS on the three new tables, the Down block). Extend `TestMigrations` in `api/main_test.go`: the wanted set gains `install_day_done`, `payer_signal`, `cohort_exclusion`; every wanted table exists with RLS; every other public table also has RLS (no "unexpected table" failure, see Path conventions); `install` has `erased_at` and `posthog_deleted_at` in `information_schema.columns`. **Verify**: `go -C api test -run TestMigrations ./...` passes (goose applies 00001, 00002 if present, 00003 in order).
- [x] T005 Write `api/db/queries/instrumentation.sql` (`EnsureInstall`, `InsertInstallDay` `:batchexec` `ON CONFLICT (install_id, local_day) DO NOTHING`, `InsertPayerSignal` `:batchexec` `ON CONFLICT (id) DO NOTHING`, `EraseLearnerInstalls` `:many` `RETURNING id`, `DeleteInstallDays`, `DeletePayerSignals` with `install_id = ANY(@ids::uuid[])`, `PendingPosthogDeletions` `:many` `LIMIT 1000` oldest `erased_at` first, `MarkPosthogDeleted`) and `api/db/queries/report.sql` (`ServerDoneRows`: the union in data-model.md "Report model" with `install_id`, `key`, `local_day`, `done_at`, `time_zone`, `received_at`; `InstallLinks`: `id`, `learner_id`, `erased_at`; `PayerSignalRows`; `AddExclusion` upsert of `note`; `RemoveExclusion` `:execrows`; `ListExclusions`). Regenerate and commit `api/db/sqlc/`. **Verify**: `sqlc generate -f api/sqlc.yaml` twice leaves `git status --porcelain api/db/sqlc` empty on the second run; `go -C api build ./...` and `go -C api vet ./...` exit 0; the generated `Queries` has every method named above.

### Fixtures (owner: E)

- [x] T006 [P] Create `packages/core/scripts/cohort.ts` per plan.md "Fixtures", run with `pnpm --filter core exec tsx scripts/cohort.ts`, writing `api/testdata/cohort-60.json` and `api/testdata/cohort-55.json`. Deterministic (seeded PRNG for ids, as `scripts/history.ts`), so two runs give identical bytes. Every `local_day`/`done_at` pair comes from core `localDay` and `endOfLocalDay` with the learner's zone: `done_at` is a clock time inside that local day, so the day is never derived from a timestamp. Launch `2027-02-20`, checkpoint `2027-04-17`, `as_of` `2027-04-21`.

  **`cohort-60.json` shape** (all times epoch ms; dates `YYYY-MM-DD`):

  ```text
  generator, launch, checkpoint, as_of
  installs[]          {id, learner_id|null, erased_at|null}
  install_day_done[]  {install_id, local_day, done_at, time_zone|null, received_at}
  daily_session[]     {id, learner_id, install_id, local_day, done_at, time_zone|null, received_at}   // done rows only
  payer_signal[]      {id, install_id, kind, door|null, email|null, domain|null, at}
  cohort_exclusion[]  {kind, value, note}
  auth_users[]        {id, email}                       // stand-in for auth.users
  posthog[]           {distinct_id, event, local_day|null, done_at|null, time_zone|null, learner_id|null, timestamp}
  expected            {candidates, cohort, later, d30_active, week1, verdict,
                       learners[] {label, key, day0, cohort: bool, later: bool, d30: bool, w1: bool, done_days[]},
                       flags {clock_skew[], inconsistent_day[], possibly_pending[]}   // learner keys
                       payer {pro_taps, team_taps, invites {pro, team}, shared_domains}}
  ```

  The scenario table in the script declares by hand, per learner: `label`, zone(s), `day0`, `days` (offsets from day 0 that are done), signed-in or not, and any special case. `expected.learners[].day0` and `cohort` are copied from that table, never computed from rows; `d30`/`w1` follow from `days` by the CONTEXT.md definitions and the totals are asserted against hand-written totals in the script header (a self-check that throws on mismatch). Scenarios, each labelled: at least 40 plain unsigned learners with varied `days` (some with day 30, some without, some with < 4 of days 0–6, a few with day 0 late enough to be a later candidate, one with day 0 before launch and therefore not a candidate); sign-in after 4 days (install records days 0–3 and `daily_session` rows for days 0–3 and later, `install_linked` in PostHog); two devices signed in to one learner with one day done on both; unsigned reinstall (two unlinked installs, two keys); a DST night at 23:30 local (`America/New_York` 2027-03-14 and `Europe/Berlin` 2027-03-28); `America/Los_Angeles` → `Pacific/Auckland` on day 29 with the skipped local date asserted by core `localDay`, so day 30 is missed; day 30 exactly on the checkpoint (day 0 = `2027-03-18`); an erased install (server rows absent, PostHog rows present, `erased_at` set); excluded by install id (unsigned) and by email (linked, in `auth_users`); a pre-003 day with null zone that counts; a clock-skewed record (`done_at` 10 min after `received_at`); an inconsistent-day record (`local_day` one day before the date of `done_at` in its zone); a possibly-pending learner (last record received before the end of their day 30); account switch on one install (latest `install_linked` names the second learner; server `learner_id` is the second learner); payer signals over cohort learners (one learner taps Pro 3 times, two learners share `acme.example`, invites through both doors, one repeated invite email in different case). Both sources agree by construction. `received_at` is `done_at + 60 s` unless the scenario says otherwise.

  **`cohort-55.json`**: same shape, 55 unsigned candidates, 47 with day 0 ≤ launch + 26 and 8 with day 0 in launch + 27 … launch + 56; `expected` gives cohort 47, later 8, `verdict: "missed: beta cohort under 50"`, and metrics over the 47 only.

  **Verify**: running the script twice gives files with the same `shasum`; `cohort-60.json` has 60 entries in `expected.learners` and `expected.candidates` = 60 minus the excluded, erased and pre-launch ones; `cohort-55.json` has `expected.cohort` 47 and `expected.later` 8; the script's self-checks pass.

**Checkpoint**: the schema is applied by the Go test database; the fixtures are committed.

---

## Phase 3: User Story 1 (server half) and User Story 4 — install-only records and account deletion (owner: B) 🎯 MVP

**Goal**: `POST /v1/install/sync` (FR-001, FR-002, FR-021) and the longer
`DELETE /v1/me` (FR-025–FR-027) with PostHog faked.

**Independent Test**: spec US1 independent test (server side) and US4 independent test.

- [x] T007 [US1] Create `api/install_test.go` before the code, using `call` from `helpers_test.go` with no token: (a) SC-003: one batch of 3 days sent 3 times, plus a re-send of the same batch after a dropped confirmation, leaves 3 rows in `install_day_done` for the install; a re-send with a changed `done_at` changes nothing; (b) `time_zone: null` → 200 and a row with NULL zone; `time_zone: ""` → 400; (c) each invalid field in the contracts/api.md table (bad `install_id`, bad `local_day`, `done_at` 0, repeated `local_day` in a batch, bad signal `id`, unknown `kind`, `door` missing on a tap, `door` present on `work_domain`, invite without email, email without `@`, domain with `@`, `at` 0, 501 items) → 400 and nothing stored for that install; (d) payer signals: the three kinds stored with lower-cased `email` and `domain`, a re-send of the same `id` is a no-op (FR-021); (e) an `install` row is created for an unseen id and an existing link is untouched; (f) `X-App-Version` below `MIN_APP_VERSION` → 426 with nothing stored; (g) an `Authorization` header is ignored; (h) SC-004 server half, `TestSignInAfterUnsignedDays`: install records for days 0–3, then `PUT /v1/me` and `POST /v1/sync` with `daily_session` rows for the same 4 days → `ServerDoneRows` for the learner key has exactly 4 distinct days; (i) a batch over 1 MiB → 413. **Verify**: `go -C api test -run 'TestInstall|TestSignInAfterUnsignedDays' ./...` runs and fails only on the missing route.
- [x] T008 [US1] Implement it: in `api/auth.go` move the 426 check into `func (s *server) versionOK(w, r) bool`, called first by `authed` (behaviour unchanged, `auth_test.go` still passes); create `api/install.go` with `postInstallSync` per plan.md "API changes" and contracts/api.md (`http.MaxBytesReader` 1 MiB, validate everything, one transaction: `EnsureInstall`, `InsertInstallDay` batch, `InsertPayerSignal` batch; emails and domains lower-cased); register `POST /v1/install/sync` in `routes()` without `authed`. **Verify**: `go -C api test -run 'TestInstall|TestSignInAfterUnsignedDays|TestAuth' ./...` passes (FR-001, FR-002, FR-021, SC-003, SC-004 server half).
- [x] T009 [US4] Create `api/posthog_fake_test.go` before the code: an `httptest` fake with `POST /api/projects/{id}/persons/bulk_delete/` (records each body's `distinct_ids` and `delete_events`, checks `Authorization: Bearer <key>` and `Content-Type: application/json`, answers a configurable status and body, or hangs for a configurable time) and `POST /api/projects/{id}/query/` (serves configurable rows in the contracts/api.md `results` shape with `LIMIT/OFFSET` paging, so `report_test.go` can use it). Extend `api/delete_test.go`: (a) SC-006: a learner with 2 installs (both `PUT /v1/me`), install records and payer signals on both, plus 003 rows; `DELETE /v1/me` with the fake answering 202 `{"deletion_errors": []}` → 204; `install_day_done` and `payer_signal` have 0 rows for both installs; both installs have `erased_at` set and `posthog_deleted_at` set; `install.learner_id` NULL; the fake received exactly one `bulk_delete` with both ids and `delete_events: true`; (b) SC-010: the fake answers 500, then hangs past a short client timeout (the test constructs the client with 200 ms), then answers 202 with `deletion_errors: ["x"]`: each `DELETE /v1/me` still returns 204 with the 003 rows gone (`assertGone`) and the installs erased but pending; then another learner's `DELETE /v1/me` with the fake answering 202 clears every pending install, and the fake's last body holds all pending ids; (c) `POSTHOG_*` unset → 204, installs pending, fake untouched; (d) a re-send after the erased install uploads again: `POST /v1/install/sync` from an erased install is accepted (200) and the rows exist (FR-025 last sentence). **Verify**: `go -C api test -run TestDelete ./...` runs and fails only on the missing code.
- [x] T010 [US4] Implement it: `api/posthog.go` (`posthogAPI` with `deletePending(ctx, q)` looping `PendingPosthogDeletions` → `bulk_delete` → `MarkPosthogDeleted` until none remain or a batch fails; `query(ctx, hogql)` paging by 10000; nil receiver → "unconfigured" error; 5 s timeout, overridable for tests); `api/main.go` `config` gains `PostHogHost`, `PostHogProjectID`, `PostHogKey`; `newServer` builds the client when all three are set; `api/handlers.go` `deleteMe` becomes the transaction in data-model.md "Account deletion" (`LockLearner`, `EraseLearnerInstalls`, `DeleteInstallDays`, `DeletePayerSignals`, `DeleteLearner`), then `deletePending` with its error only logged, then the unchanged Supabase call; `api/helpers_test.go` `newTestAPI` takes the fake PostHog's URL and key. **Verify**: `go -C api test -run 'TestDelete|TestMe|TestAuth' ./...` passes (FR-025, FR-026, FR-027, SC-006, SC-010).

**Checkpoint**: an install that never signs in reaches the server; deletion erases installs and asks PostHog.

---

## Phase 4: User Stories 2, 3 and 5 — the metric report and the exclusion list (owner: C)

**Goal**: `api report` and `api exclude`, with the metric logic pure and tested
on the fixtures.

**Independent Test**: spec US2, US3 and US5 independent tests.

- [x] T011 [P] [US2] [US3] [US5] Create `api/metrics_test.go` before the code, loading `api/testdata/cohort-60.json` and `cohort-55.json` with no database: `TestMeasureCohort60`: server rows (from `install_day_done` joined to `installs` for the key, plus `daily_session`) and PostHog rows (key from the latest `install_linked`) each through `measure(rows, launch, asOf, excluded, erased)`; per learner `day0`, cohort membership, later flag, D30 and W1 equal `expected.learners`; totals, checkpoint and verdict equal `expected`; the flags equal `expected.flags`; `reconcile` returns no difference (SC-001 pure half; edge cases DST, timezone change on day 29, day 30 on the checkpoint, reinstall, two devices, sign-in after unsigned days, account switch, erased install, exclusions, null zone, pre-launch day 0). `TestReconcileSingleDifference` (SC-002): for every cohort key and every day in 0–6 and 30, drop that day's rows from one source (or add a row where the day is missing) → exactly one difference naming that key and `day N` with the server and PostHog values, and the verdict is unagreed; dropping a whole learner from PostHog → one `cohort` difference (edge case "forged uploads"); a day 0 moved earlier in one source → one `day0` difference. `TestMeasureCohort55` (SC-007): checkpoint launch + 56, cohort 47, `"missed: beta cohort under 50"`, 8 later candidates listed with their metrics, D30 and W1 over 47. `TestPayerFigures` (SC-008): the four figures over the cohort keys equal `expected.payer`; the Pro tapper who tapped 3 times counts once; the repeated invite in different case counts once; `acme.example` counts once. `TestVerdictOnlyAfterCheckpoint`: as-of on the checkpoint date → no verdict; the day after → verdict. **Verify**: `go -C api test -run 'TestMeasure|TestReconcile|TestPayer|TestVerdict' ./...` runs and fails only on the missing package code.
- [x] T012 [US2] [US3] [US5] Create `api/metrics.go` per data-model.md "Report model" and plan.md steps 3–6: `doneRow`, `measure`, `reconcile`, `payerFigures`, the flag rules of FR-015 (clock skew `done_at > received_at + 5 min`; inconsistent day with `time.LoadLocation` and `time/tzdata` imported; possibly pending against the end of day 30 in the latest non-null zone or UTC), civil-date arithmetic only (`AddDate` on UTC midnights), and PostHog key resolution by the latest `install_linked` per install. No I/O and no clock. **Verify**: `go -C api test -run 'TestMeasure|TestReconcile|TestPayer|TestVerdict' ./...` passes; `go -C api vet ./...` exits 0 (FR-005–FR-008, FR-010, FR-011, FR-013–FR-015, FR-020, FR-023, FR-024, SC-001 pure, SC-002, SC-007, SC-008).
- [x] T013 [US2] [US3] Create `api/exclude_test.go` and `api/report_test.go` before the code. `exclude_test.go` (FR-009), calling `exclude(ctx, cfg, args)` against a fresh test database with a stand-in `auth.users` table (`CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY, email text)`, created by the test, never by goose): `add Founder@Example.com --note founder` stores `email`/`founder@example.com`; `add <uuid>` stores `install`; `add nonsense` returns an error; a second `add` of the same value updates the note without a duplicate; `remove` of a missing value returns an error; `list` output shows each row and, for an email, whether it matches `auth.users`; an account deletion (`DELETE /v1/me`) leaves exclusion rows in place. `report_test.go`: `TestReportCohort60` (SC-001): load `cohort-60.json` into a fresh database (installs, install-only rows, `daily_session` rows with placeholder `card_ids`/`created_at`, payer signals, exclusions, `auth_users`), the fake PostHog serving `posthog` rows; `report(ctx, cfg, ["--launch", launch, "--as-of", asOf])` gives a `reportResult` equal to `expected` (candidates, cohort, per-learner values, D30, W1, verdict, flags, payer figures, pending deletions 0) with "sources agree"; the report excludes the email-excluded learner and the install-excluded install (FR-009); `TestReportDeterministic` (FR-012): two runs give equal structs and rendered text equal except the run-time line; a golden `api/testdata/report-60.golden.txt` matches; `TestReportRetriesPending` (SC-010 report half): an erased install pending deletion is cleared by a report run with the fake answering 202 and the result shows 0 pending; missing or malformed `--launch` → error; `POSTHOG_*` unset → error (the report refuses to run). **Verify**: `go -C api test -run 'TestExclude|TestReport' ./...` runs and fails only on the missing code.
- [x] T014 [US2] [US3] Implement `api/exclude.go` (plan.md "`api exclude`" table), `api/report.go` (flags, DB and PostHog loads, `auth.users` lookup by `pool.QueryRow`, `deletePending` first, `measure` per source, `reconcile`, `payerFigures`, `reportResult` and `render`, plain-text sections in plan.md "Output" order, exit codes) and the `report` and `exclude` cases plus usage line in `api/main.go`. **Verify**: `go -C api test ./...` passes in full (010's `api/migrations_test.go` excepted if it is mid-task; note it here if so) and `go -C api vet ./...` exits 0 (FR-009, FR-012, FR-020, FR-027 report half, SC-001, SC-010 report half).

**Checkpoint**: `go -C api run . report --launch <date>` prints the checkpoint report from the founder's machine.

---

## Phase 5: User Story 1 (device half) and User Story 4 (device half) — the app (owner: D)

**Goal**: the analytics module, device migration 4, the install upload in
`syncNow()`, the `install_linked` event, and flush-then-clear on deletion.

**Independent Test**: spec US1 independent test (device side) and US4 AS on the app.

- [x] T015 Add the SDK: `pnpm --filter mobile exec npx expo install posthog-react-native expo-file-system` (research.md section 6: only those two), commit `apps/mobile/package.json` and `pnpm-lock.yaml`. Create the manual mock `apps/mobile/__mocks__/posthog-react-native.ts` per plan.md "Test mock": exports `PostHogPersistedProperty = { Queue: 'queue' }` and a default class recording constructor options and every call in an exported `calls` array; `capture` throws on any event name other than `daily_session_done` and `install_linked`, or any property key outside that event's list (`local_day`, `done_at`, `time_zone` / `learner_id`); `identify`, `alias`, `group`, `createPersonProfile` throw; `flush` and `setPersistedProperty` record. If jest under `jest-expo` does not pick up `__mocks__` next to `node_modules` (plan.md Claims, Assumed), register it with a `setupFiles` entry that calls `jest.mock('posthog-react-native')` and record which one worked in plan.md Claims. **Verify**: `pnpm --filter mobile test` still passes in full; a throwaway test importing `posthog-react-native` sees the mock class (then delete it, or keep it as the first case of T019).
- [x] T016 [US1] Extend `apps/mobile/test/migrations.test.ts` and `apps/mobile/test/db.test.ts` before the code. Migrations: a fresh DB ends at `user_version` 4 with a `payer_signal` table; a v3 DB with 2 done sessions and 1 undone migrates to 4 with the done ones `event_captured = 1`, every session `install_synced = 0`, rows otherwise unchanged; the rollback case holds for migration 4. DB: `pendingInstallBatch(limit)` returns done days with `install_synced = 0` as `{local_day, done_at, time_zone}` (a pre-003 session gives `time_zone: null`) plus unsent `payer_signal` rows in the contract shape, at most `limit` each; `markInstallSynced(batch)` sets `install_synced = 1` only for the days sent (`WHERE local_day = ? AND done_at IS NOT NULL`) and `synced = 1` on the signals sent; `uncapturedDoneDays()` returns done days with `event_captured = 0` and `markCaptured(localDay)` clears one; `recordFakeDoorTap('pro')`, `recordInvite('team', 'A@B.example')`, `recordWorkDomain('acme.example')` each insert one `payer_signal` row with a v4 `uid`, `synced = 0` and only the columns their kind allows (FR-022); `replaceAll` inserts sessions with `install_synced = 1, event_captured = 1`; `wipeLocal` empties `payer_signal`. **Verify**: `pnpm --filter mobile test -- migrations db` runs and only the new cases fail.
- [x] T017 [US1] In `apps/mobile/src/db.ts`, append migration 4 exactly as data-model.md "Migration 4" and add the functions above plus the `InstallBatch` wire type (`{install_id, days, signals}` of contracts/api.md). **Verify**: `pnpm --filter mobile test -- migrations db` passes and `pnpm --filter mobile exec tsc --noEmit` exits 0 (FR-003 storage, FR-017 guard, FR-022).
- [x] T018 [US1] Create `apps/mobile/test/analytics.test.ts` before the code, with `kv.install_id` set through the real `db.ts` on `node:sqlite` as `sync.test.ts` does: the client is constructed once, lazily, with `host: 'https://eu.i.posthog.com'`, `disabled: true` when `EXPO_PUBLIC_POSTHOG_KEY` is unset and `false` when set, `bootstrap.distinctId === getKv('install_id')` and `isIdentifiedId: false`, `personProfiles: 'always'`, `captureAppLifecycleEvents: false`, `disableGeoip: true`, `preloadFeatureFlags: false`, `disableRemoteFeatureFlags: true`, `disableSurveys: true`; `captureDayDone({local_day, done_at, time_zone})` captures `daily_session_done` with exactly those three properties (`time_zone` may be `null`); `captureInstallLinked(id)` captures `install_linked` with `{learner_id}`; `flushAnalytics()` calls `flush`; `dropQueuedEvents()` calls `setPersistedProperty('queue', null)`; none of the four throws when the mock throws (FR-019). **Verify**: `pnpm --filter mobile test -- analytics` runs and fails only on the missing module.
- [x] T019 [US1] Create `apps/mobile/src/analytics.ts` per plan.md "App": the only `posthog-react-native` import in `apps/mobile/src`. **Verify**: `pnpm --filter mobile test -- analytics` passes; `grep -rl posthog-react-native apps/mobile/src` lists only `analytics.ts` (FR-016–FR-019, SC-005 module half).
- [x] T020 [US1] Extend `apps/mobile/test/sync.test.ts` before the code (the `analytics` module mocked with jest.fn per function): each `syncNow()` first captures `daily_session_done` once per uncaptured done day and marks it, then `POST /v1/install/sync` with `install_id`, the pending days and signals, `X-App-Version`/`X-Platform` and **no** `Authorization` header, then the 003 learner batch; the install upload runs while signed out (`accessToken` null) and after sign-out; a 200 marks only the rows sent (`install_synced`, `payer_signal.synced`); 413 halves the install batch; 5xx schedules the 003 back-off; 426 stops sync and flags update; a second `syncNow()` captures nothing again (FR-017 once per day); restored sessions (`replaceAll`) are neither captured nor uploaded; a pre-003 done session is sent with `time_zone: null`; SC-004 device half: 4 done days unsigned → 4 `captureDayDone` calls and 4 days in one install batch, then after sign-in no second capture of those days; an `install/sync` failure does not stop the learner batch from being attempted. **Verify**: `pnpm --filter mobile test -- sync` runs and only the new cases fail.
- [x] T021 [US1] Change `apps/mobile/src/sync.ts` per plan.md "`src/sync.ts`": `request()` gains an `auth: false` option that skips the token and the `Authorization` header; inside `run()` before the learner batch: capture loop, then the install batch loop with the same 413/5xx/426 handling and `markInstallSynced` on 200, then the unchanged learner batch (which still returns early when signed out). **Verify**: `pnpm --filter mobile test -- sync` passes and `pnpm --filter mobile exec tsc --noEmit` exits 0 (FR-003, FR-017, FR-019, FR-021 device half, SC-004 device half).
- [x] T022 [US1] In `apps/mobile/App.tsx` `afterSignIn`, right after `putMe()` succeeds, call `captureInstallLinked(me.learner_id)`. Case in `apps/mobile/test/app.test.tsx` (the `analytics` module mocked): a successful sign-in captures `install_linked` once with the learner id from `putMe`; a failed `putMe` captures nothing. **Verify**: `pnpm --filter mobile test -- app` passes (FR-017 `install_linked`).
- [x] T023 [US4] Extend `apps/mobile/test/account.test.tsx` before the code, then change `apps/mobile/src/screens/Account.tsx` `deleteForGood` to: `flushAnalytics()` (errors swallowed), `deleteAccount()`, `dropQueuedEvents()`, `signOut`, `wipeLocal`, `onDeleted`. Cases: the order of calls is flush → delete → drop → signOut → wipeLocal; a failed `deleteAccount()` leaves `dropQueuedEvents`, `signOut` and `wipeLocal` uncalled and shows the error; a flush that rejects does not stop the deletion. **Verify**: `pnpm --filter mobile test -- account` passes (FR-028, US4 AS2 device side).
- [x] T024 Full mobile suite: `pnpm --filter mobile test` passes and every capture in the suite went through the mock's rules (SC-005 whole-suite half); `pnpm --filter mobile exec tsc --noEmit` and `pnpm --filter core exec tsc --noEmit` exit 0; `pnpm --filter core test` passes. **Verify**: the four commands exit 0.

**Checkpoint**: the app records every done day for the install, captures the two events, and clears its queue after deletion.

---

## Phase 6: On-device checks (AVD)

- [x] T025 Rebuild the dev build (`expo-file-system` is native): `pnpm --filter mobile exec expo run:android` on `skillstreak` with `EXPO_PUBLIC_POSTHOG_KEY` unset (client disabled, nothing leaves the device) and the local API from quickstart.md step 2 (Docker `ss-pg` **only if no other feature's migration is pending**; otherwise a throwaway container on another port). Run quickstart.md step 4 checks 1, 2, 4 and 5. **Verify**: check 1: `install_day_done` holds one row for the device's `kv.install_id`; check 2: both offline days arrive within 60 s of reopening (record the seconds); check 4: after account deletion `install.erased_at` is set and the install's records are gone, the app is at onboarding; check 5: `maestro test apps/mobile/e2e/kill-mid-session.yaml` passes. Status 2026-09-29: the dev build rebuilt (Gradle 20 s, `expo-file-system` 57.0.7) against a throwaway Postgres on port 5434 and a local JWKS stub; check 1 passed (device `kv.install_id` = the one `install_day_done` row, received 2.8 s after done); check 2 passed with the API port black-holed instead of airplane mode (see T026; both days on the server 5 s after reopening); check 5 passed (`kill-mid-session.yaml` twice, 20/20 iterations each, exit 0); Check 4 passed 2026-09-30, stand-in sign-in; the live Supabase run is 003 T038 (the admin delete itself: 003 T023). A local-only stand-in outside the tree (as 006 T021) served supabase-js's email-code endpoints, the JWKS and `DELETE /auth/v1/admin/users/{id}` on host port 9998; API built from `HEAD` (`870a829`) in a detached worktree against a separate `lane_g` database in `ss-pg` (`SUPABASE_URL=http://localhost:9998`, `SUPABASE_SECRET_KEY` a dummy, `POSTHOG_*` unset); no product code changed. On the install signed in by 004 T022 (install `c985a653`, learner `1cb26c54`, `t022@standin.example`; before: 1 `learner`, 3 `install_day_done`, 0 `payer_signal`, 3 `daily_session`, 36 `review`, 1 `track_event`, 1 `active_track`), run `2026-09-30_225103`: Profile → `profile-account` (email shown) → `delete-account` → `delete-account-confirm` → onboarding (`track-go`, `continue`). `psql`: `install.erased_at` = 19:51:24.140Z, `learner_id` NULL, `posthog_deleted_at` NULL (API log: 1 install pending PostHog deletion, `POSTHOG_*` unset); 0 rows in `learner`, `install_day_done`, `payer_signal`, `daily_session`, `review`, `track_event`, `active_track`, `timezone_change`, `push_token`. The stand-in received one `DELETE /auth/v1/admin/users/1cb26c54-…` at 19:51:24.162Z with `apikey` = the configured secret key, no `Authorization` header and no body (answered 200), then the app's `POST /auth/v1/logout?scope=global` at 19:51:24.178Z. Device DB: 0 `session`, `review`, `active_track`, `track_event`, `payer_signal`, `card_state` rows; `kv` holds `install_id = c985a653…` (unchanged) and `reminder_for = none` (written by `cancelAllReminders` after the wipe). Flows: `apps/mobile/e2e/answer-session.yaml`, `answer-session-continue.yaml`, `answer-card.yaml`.
- [x] T026 SC-009 on the AVD with the dev build: 24 answers with the API unreachable and 24 with it reachable, `verdict_ms` medians from `adb logcat` (003 SC-003 method), driven by `apps/mobile/e2e/answer-session.yaml` (fresh install, whole session). Airplane mode is unusable on the debug build (the dev client cannot load its bundle from Metro with it on), so "unreachable" is the API port black-holed on the device with `iptables -A OUTPUT -p tcp --dport 8080 -j DROP` (requests hang, harsher than a refused connection); the PostHog client is keyless and sends nothing. **Verify**: the medians differ by at most 50 ms; record both in spec.md Claims as a new Verified row (FR-019, SC-009). Result 2026-09-29: 59.5 ms reachable, 75.5 ms unreachable (n = 24 each), 16 ms apart; recorded in spec.md Claims.

---

## Phase 7: Live PostHog checks (blocked by user-owned tasks)

- [ ] T027 Live checks, **blocked by T001, T002, T003**: quickstart.md step 5 against the **dev** project (dev build with the dev token, local API and report with the dev project id). **Verify**: each of the 5 rows in that table gives its Expected; the Assumed rows in plan.md Claims ("`bulk_delete` accepts a JSON body", "A person exists for an anonymous id captured with `personProfiles: 'always'`", "Query API returns `results` + `columns`; `LIMIT/OFFSET` paging", "Events flushed before the deletion request are deleted by it", "4.78.0 builds with Expo SDK 57") and spec.md Claims ("An install that sends events without identify has a PostHog person…", "The app can drop PostHog events queued before an account deletion", "PostHog's private API for an EU project is served from an EU app host", "PostHog Cloud EU keeps events at least until the checkpoint") become Verified with the date and what was observed, or the plan is corrected in place.

---

## Phase 8: Polish & cross-cutting

- [x] T028 Full suites and types. **Verify**: `pnpm -r test` passes; `pnpm --filter core exec tsc --noEmit` and `pnpm --filter mobile exec tsc --noEmit` exit 0; `go -C api vet ./...` and `go -C api test ./...` pass (010's `api/migrations_test.go` excepted if mid-task, noted here). Result 2026-09-29: core 48/48, mobile 181/181, both `tsc` clean, `go vet` clean, `go test ./...` ok including 010's `migrations_test.go` (00001–00003 applied in order). 005 changed no content; the 010 cutover replaced `scripts/validate_content.py` with `scripts/bank.py`, so no content validator run applies here.
- [x] T029 Final check: walk every FR-001…FR-028, SC-001…SC-010, each user story's acceptance scenarios and each edge case in spec.md against the build and the task verifications above, using the coverage table below, and write the result as a "Final check" table at the end of this file. **Verify**: every item traced to a passing task or marked pending-user or pending-device with its blocking task; any gap becomes a new task here before 005 is called done.

---

## Dependencies & execution order

### Phases

- **User-owned (T001–T003)**: start now; block only T027 and, for the dev token, T025's optional live run.
- **A (T004–T005)**: T004 → T005.
- **E (T006)**: independent.
- **B (T007–T010)**: after T005. T007 → T008 → T009 → T010.
- **C (T011–T014)**: T011 needs T006; T011 → T012; T013 needs T010, T012; T013 → T014.
- **D (T015–T024)**: T015 → T016 → T017 → T018 → T019 → T020 → T021 → T022 → T023 → T024. Contract only; no dependency on A–C.
- **Device (T025–T026)**: after T024 and T010 (local API serves the route).
- **Live (T027)**: after T026 and T001–T003.
- **Polish (T028–T029)**: T028 after T014 and T024; T029 last.

### Blocked by user-owned tasks

| User-owned task | Blocks |
| --- | --- |
| T001 PostHog org and projects | T027, beta launch (009) |
| T002 project tokens | T027, beta build (009) |
| T003 personal API key | T027, production `DELETE /v1/me` PostHog step, the real report run |

Everything else (T004–T026, T028, T029) runs
without any outside account.

## Parallel examples

```text
# Start (3 agents + user):
A T004–T005        E T006        D T015–T019        User T001–T003

# After T005 (and E done):
B T007–T010        C T011–T012 (pure, needs only E)        D T020–T024

# After T010 and T012:
C T013–T014

# After T014 and T024:
Device T025–T026 → Polish T028–T029; Live T027 when keys arrive
```

## Implementation strategy

1. Foundational (Phase 2): the migration, queries and fixtures. No account needed.
2. US1 server + US4 (Phase 3), then the report (Phase 4), while the app
   (Phase 5) builds against the contract alone.
3. Device checks (Phase 6), then polish and the final walk.
4. Live PostHog checks (Phase 7) as the keys arrive; they verify assumptions,
   they do not gate the build.

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T004, T005, T007, T008 |
| FR-002 | T007, T008 |
| FR-003 | T016, T017, T020, T021, T025 |
| FR-004 | T007 (h: no copy at sign-in, install rows unchanged), T012 (key by link only) |
| FR-005 | T005 (`ServerDoneRows` key), T011, T012 |
| FR-006 | T007 (h), T011, T012 |
| FR-007 | T011, T012 |
| FR-008 | T011, T012, T013 |
| FR-009 | T004, T005, T013, T014 |
| FR-010 | T011, T012, T014 |
| FR-011 | T011, T012 |
| FR-012 | T013, T014 |
| FR-013 | T011, T012 |
| FR-014 | T011, T012, T014 |
| FR-015 | T006 (flag scenarios), T011, T012 |
| FR-016 | T001, T002, T015, T018, T019, T027 |
| FR-017 | T015 (mock rules), T018–T022 |
| FR-018 | T001, T015 (property whitelist), T018, T019, T027 check 4 |
| FR-019 | T018, T019, T026 |
| FR-020 | T009 (fake query), T011, T012, T014, T027 check 2 |
| FR-021 | T004, T005, T007, T008, T020, T021 |
| FR-022 | T016, T017 |
| FR-023 | T011, T012 |
| FR-024 | T012, T014 (label) |
| FR-025 | T004, T005, T009, T010 |
| FR-026 | T009, T010, T027 check 3 |
| FR-027 | T009, T010, T013, T014 |
| FR-028 | T023, T027 check 5 |
| SC-001 | T006, T011, T012, T013, T014 |
| SC-002 | T011, T012 |
| SC-003 | T007, T008 |
| SC-004 | T007 (h), T008, T020, T021 |
| SC-005 | T015, T018, T019, T024 |
| SC-006 | T009, T010, T013 (report excludes erased) |
| SC-007 | T006, T011, T012 |
| SC-008 | T006, T011, T012 |
| SC-009 | T026 |
| SC-010 | T009, T010, T013, T014 |
| US1 AS1–AS3 | T007, T008, T020, T021, T025 |
| US2 AS1–AS5 | T011–T014 |
| US3 AS1–AS3 | T011, T012, T014 |
| US4 AS1–AS3 | T009, T010, T013, T023 |
| US5 AS1–AS3 | T007, T008, T011, T012 |
| Edge: DST transition | T006, T011 |
| Edge: timezone change around day 30 | T006, T011 |
| Edge: day 30 on the checkpoint date | T006, T011 |
| Edge: reinstall | T006, T011 |
| Edge: two devices | T006, T007 (h), T011 |
| Edge: clock skew | T006, T011, T012 |
| Edge: sign-in after days of unsigned use | T007 (h), T011, T020 |
| Edge: account switch on one install | T006, T011 |
| Edge: account deletion | T009, T010, T013, T023 |
| Edge: PostHog deletion fails | T009, T010, T013 |
| Edge: events still queued at deletion | T023 |
| Edge: signed out, or sign-in expired | T020, T021 |
| Edge: PostHog outage or long offline period | T018, T019 (never throws), T026; queue persistence is research.md section 3 (Verified from SDK source) |
| Edge: record still in flight at the checkpoint | T006, T011 (possibly pending) |
| Edge: beta cohort under 50 | T006, T011 (SC-007) |
| Edge: personal-favour joiners | T013 (exclude by email) |
| Edge: forged uploads | T011 (server-only learner → cohort difference) |
| Edge: days done before this feature ships | T016, T017 (migration 4), T006/T011 (pre-launch day 0 not a candidate) |
| Edge: dev and test installs | T001, T018 (disabled without key), T027 |
| Edge: sessions saved before 003 | T007 (b), T016, T020 (`time_zone: null`) |

## Final check (T029, 2026-09-29)

Every spec item traced to a passing task verification, or marked pending with
the task that unblocks it. "Automated" means the named Go or jest test passed
in T028's full run.

| Item | Status |
| --- | --- |
| FR-001 | Verified: T004 migration, T007/T008 `TestInstall` (one row per install and day, null zone stored, re-send ignored) |
| FR-002 | Verified: T007/T008 `TestInstall` (every invalid field → 400, nothing stored; 426 before storing) |
| FR-003 | Verified: T017/T021 `sync.test.ts` (signed out, after sign-out, pre-005 days backfilled by migration 4), on device T025 checks 1 and 2 |
| FR-004 | Verified: T007 `TestSignInAfterUnsignedDays` (install rows untouched and still keyed by the install after sign-in; the link is the only join) |
| FR-005 | Verified: T005 `ServerDoneRows` key, T012 `posthogDoneRows` (latest `install_linked`), `TestMeasureCohort60` (account switch, two devices, reinstall) |
| FR-006 | Verified: T007 (4 distinct days over 8 rows), `TestMeasureCohort60` (two devices count once) |
| FR-007 | Verified: `TestMeasureCohort60` (DST nights, LA → Auckland skipped date, civil-date arithmetic) |
| FR-008 | Verified: `TestMeasureCohort60` (pre-launch, excluded, erased out; day 30 on the checkpoint in), `TestMeasureCohort55` |
| FR-009 | Verified: T013/T014 `TestExclude` (lower-cased, kind inferred, idempotent add, remove not-found, list shows account match, rows survive account deletion), `TestReportCohort60` (email- and install-excluded learners out of both sources) |
| FR-010 | Verified: `TestMeasureCohort55` and `TestReportCohort60` (checkpoint = launch + 56, `--launch` required) |
| FR-011 | Verified: `TestMeasureCohort60` (D30, W1 counts equal hand-written values), `TestMeasureCohort55` (under 50 is a miss), `TestVerdictOnlyAfterCheckpoint` |
| FR-012 | Verified: `TestReportDeterministic` (equal structs, golden text, bad flags and missing env rejected); no endpoint or schedule exists |
| FR-013 | Verified: `TestMeasureCohort60`/`TestReportCohort60` ("sources agree" on the fixture) |
| FR-014 | Verified: `TestReconcileSingleDifference` (one named difference per change; verdict rendered "unagreed" in `render`) |
| FR-015 | Verified: `TestMeasureCohort60` flags equal the fixture's three hand-placed learners; `TestReportCohort60` |
| FR-016 | Code half verified: T018/T019 `analytics.test.ts` (constructor options, disabled without a key, distinct id = install id, no identify/alias). Two projects and tokens **pending-user**: T001, T002 |
| FR-017 | Verified: T020/T021 `sync.test.ts` (once per day, restored sessions not captured), T022 `app.test.tsx` (`install_linked` after `PUT /v1/me`), mock property whitelist (T015) |
| FR-018 | Code half verified: mock rejects any property outside the two lists; `disableGeoip: true`. Project IP discard **pending-user**: T001, T027 check 4 |
| FR-019 | Verified: `analytics.test.ts` (nothing throws), SC-009 on device (T026) |
| FR-020 | Verified against the fake: `TestReportCohort60` (query API rows → metrics, paging). Live response shape **pending-user**: T027 check 2 |
| FR-021 | Verified: `TestInstall` (three kinds, lower-cased, same-id re-send no-op, no token), `sync.test.ts` (signals sent with the install batch, never to PostHog: mock would reject the event) |
| FR-022 | Verified: T016/T017 `db.test.ts` (`recordFakeDoorTap`, `recordInvite`, `recordWorkDomain`) |
| FR-023 | Verified: `TestPayerFigures` (tapper counts once, case-insensitive emails, latest domain per key, non-cohort signals ignored) |
| FR-024 | Verified: `render` labels the block single-sourced (`TestReportCohort60` asserts the text) |
| FR-025 | Verified: T009/T010 `TestDelete` SC-006 (rows gone in the same transaction, installs erased, erased install's later upload stored) |
| FR-026 | Verified against the fake: `TestDelete` (one `bulk_delete`, both ids, `delete_events: true`, bearer key). Live acceptance **pending-user**: T027 check 3 |
| FR-027 | Verified: `TestDelete` SC-010 (500, timeout, `deletion_errors` → 204 and pending; later delete clears), `TestReportRetriesPending` |
| FR-028 | Verified: T023 `account.test.tsx` (flush → delete → drop order; nothing dropped on failure); on device T025 check 4 (app at onboarding, install erased, its records gone). Live event deletion **pending-user**: T027 check 5 |
| SC-001 | Verified: `TestMeasureCohort60` (pure) and `TestReportCohort60` (Postgres + fake PostHog) on `cohort-60.json` |
| SC-002 | Verified: `TestReconcileSingleDifference` (every cohort key × days 0–6, 30 × both sources × remove/add) |
| SC-003 | Verified: `TestInstall` SC-003 case |
| SC-004 | Verified: `TestSignInAfterUnsignedDays` (server), `sync.test.ts` SC-004 case (device) |
| SC-005 | Verified: manual mock rules over the whole suite plus `violations` assertions (T015, T024) |
| SC-006 | Verified: `TestDelete` SC-006 case; report excludes erased installs (`TestMeasureCohort60` erased scenario) |
| SC-007 | Verified: `TestMeasureCohort55` |
| SC-008 | Verified: `TestPayerFigures` |
| SC-009 | Verified on device: T026 (59.5 ms vs 75.5 ms medians, n = 24 each) |
| SC-010 | Verified: `TestDelete` SC-010 case, `TestReportRetriesPending` |
| US1 AS1–AS3 | Verified: `TestInstall`, `sync.test.ts`, T025 checks 1–2 |
| US2 AS1–AS5 | Verified: `TestMeasureCohort55` (AS1, AS3, AS4), `TestVerdictOnlyAfterCheckpoint` (AS2), `TestReportDeterministic` (AS5) |
| US3 AS1–AS3 | Verified: `TestMeasureCohort60` (AS1, AS3), `TestReconcileSingleDifference` (AS2) |
| US4 AS1–AS3 | Verified automated: `TestDelete`, `TestReportRetriesPending`, `account.test.tsx`. On device: T025 check 4 (stand-in sign-in; live 003 T038) |
| US5 AS1–AS3 | Verified: `TestInstall` FR-021 case, `TestPayerFigures` |
| Edge: DST transition | Verified: `TestMeasureCohort60` (`dst_new_york`, `dst_berlin`) |
| Edge: timezone change around day 30 | Verified: `TestMeasureCohort60` (`tz_change_day29`, d30 false) |
| Edge: day 30 on the checkpoint date | Verified: `TestMeasureCohort60` (`day30_on_checkpoint`) |
| Edge: reinstall | Verified: `TestMeasureCohort60` (`reinstall_old`/`reinstall_new`, two keys) |
| Edge: two devices | Verified: `TestMeasureCohort60` (`two_devices`), `TestSignInAfterUnsignedDays` |
| Edge: clock skew | Verified: `TestMeasureCohort60` flag (`clock_skew`), number unchanged |
| Edge: sign-in after days of unsigned use | Verified: `TestSignInAfterUnsignedDays`, `sync.test.ts` SC-004 case, `TestMeasureCohort60` (`signin_after_4_days`) |
| Edge: account switch on one install | Verified: `TestMeasureCohort60` (`account_switch`, key = latest learner in both sources) |
| Edge: account deletion | Verified: `TestDelete`, `TestMeasureCohort60` (`erased`), `account.test.tsx` |
| Edge: PostHog deletion fails | Verified: `TestDelete` SC-010, `TestReportRetriesPending` |
| Edge: events still queued at deletion | Verified: `account.test.tsx` (flush first, queue dropped after 204 only) |
| Edge: signed out, or sign-in expired | Verified: `sync.test.ts` (install upload runs signed out and after sign-out) |
| Edge: PostHog outage or long offline period | Verified: `analytics.test.ts` (never throws), T026 (unreachable network); queue persistence from SDK source (research.md 3) |
| Edge: record still in flight at the checkpoint | Verified: `TestMeasureCohort60` flag (`possibly_pending`) |
| Edge: beta cohort under 50 | Verified: `TestMeasureCohort55` |
| Edge: personal-favour joiners | Verified: `TestExclude` and `TestReportCohort60` (excluded by email) |
| Edge: forged uploads | Verified: `TestReconcileSingleDifference` (learner only on one side → cohort difference) |
| Edge: days done before this feature ships | Verified: `migrations.test.ts` (v3 → v4 marks done days captured, unsent), `TestMeasureCohort60` (`pre_launch` not a candidate) |
| Edge: dev and test installs | Code half verified: `analytics.test.ts` (disabled without a key). Separate projects **pending-user**: T001 |
| Edge: sessions saved before 003 | Verified: `TestInstall` null-zone case, `sync.test.ts` (`time_zone: null`), `TestMeasureCohort60` (`null_zone_day0`) |

Gaps found by the walk: none needing a new task. Open items are the
user-owned T001–T003 and T027.
