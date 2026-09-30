# Tasks: API and Sync

**Input**: `specs/1-mvp/003-api-sync/` — [spec.md](./spec.md), [plan.md](./plan.md),
[data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md),
[quickstart.md](./quickstart.md)

**Status**: Approved 2026-09-28

**Tests**: included. SC-001, SC-002, SC-005, SC-006 and SC-007 are automated
checks, and CLAUDE.md requires every task to name its verification. Tests are
written before the code they cover wherever plan.md "Verification" names a test
file.

**Rules**: work on `main`, one commit per finished task. Tick a task only after
its **Verify** step passes. If a task has to diverge from the spec, update
`spec.md` in place first (CLAUDE.md). When a task turns an Assumed row in
plan.md Claims into a measurement, update that row in place.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the spec user story (US1–US4) the task serves
- **User-owned**: needs an account, payment or device only the user has; the
  tasks it blocks are named in the task

## Path conventions

pnpm workspace: `packages/core/` (pure TS), `apps/mobile/` (Expo app). New Go
service in `api/` (outside the workspace, plan.md "API"). Go commands run with
`go -C api …`, so no `cd` is needed.

On-device checks run on the Android AVD `skillstreak`. **Expo Go no longer
loads this app** once T024 adds Google sign-in (plan.md Conflicts 4): dev
checks use a debug dev build (`pnpm --filter mobile exec expo run:android`),
which also reaches the local API at `http://10.0.2.2:8080`; release-build
checks (`expo run:android --variant release`) talk only to HTTPS and are used
where a task says so. Device DB pulls use the 002 pattern (`adb exec-out
run-as com.skillstreak.mobile cat files/SQLite/skillstreak.db > /tmp/ss.db`,
then `sqlite3 /tmp/ss.db …`). Server checks use `psql "$DATABASE_URL"`. Sign in
with Apple can't be checked here (no Xcode on this Mac); it is verified on an
EAS or TestFlight iOS build (T040).

## File ownership (for parallel agents)

| Owner | Files | Tasks |
| --- | --- | --- |
| Core | `packages/core/**`, `api/testdata/history-30d.json` | T006–T008 |
| Mobile DB | `apps/mobile/src/db.ts`, `apps/mobile/test/{migrations,db}.test.ts`; one-line call-site edits in `App.tsx:48` and `Session.tsx:80` | T009–T012 |
| API | `api/**` except `api/testdata/` | T013–T023 |
| Mobile modules | `apps/mobile/src/{auth,sync}.ts`, `apps/mobile/{package.json,app.json}`, `apps/mobile/test/{auth,sync}.test.ts`, `pnpm-lock.yaml` | T024–T027 |
| Mobile UI | `apps/mobile/App.tsx`, `apps/mobile/src/screens/**`, `apps/mobile/src/components/Avatar.tsx`, `apps/mobile/test/{app,signin,keepwhich,account}.test.tsx` | T028–T038 |

Core, Mobile DB and API start at once. Mobile modules start after T012. Mobile
UI starts after T027. User-owned tasks T001–T005 start now because they have
lead time.

---

## Phase 1: User-owned setup (start now, in parallel with everything)

**Purpose**: outside accounts. Nothing in Phases 2–4 waits on these; they
block only the live and on-device sign-in checks named below.

- [ ] T001 **User-owned.** Create the Supabase dev project (Free), then quickstart.md step 2 items 1, 2 and 4: switch Auth to asymmetric signing keys, set the email template to `{{ .Token }}`, run `SELECT version()`. Hand over `SUPABASE_URL`, the publishable key and the secret key (kept outside the repo). **Blocks**: T023, T031–T038. **Verify**: `curl $SUPABASE_URL/auth/v1/.well-known/jwks.json` lists at least one key; the Postgres major is recorded in plan.md Claims (row "Supabase new projects run Postgres 15 or 17").
- [ ] T002 **User-owned.** Create Google Cloud OAuth clients: web (its id is `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`), Android with the debug and release SHA-1 (`./gradlew signingReport` from the dev build), and iOS (for the plugin's `iosUrlScheme`). Enable the Google provider in the Supabase dev project with the web client. **Blocks**: T039; T024 uses a placeholder `iosUrlScheme` until this lands. **Verify**: the Supabase Google provider shows enabled with the web client id.
- [ ] T003 **User-owned.** Join the Apple Developer Program; create the Sign in with Apple capability for `com.skillstreak.mobile` and enable the Apple provider in Supabase. **Blocks**: T040. **Verify**: the Supabase Apple provider shows enabled.
- [ ] T004 **User-owned.** Pick an SMTP provider for email codes and set it in Supabase Auth. Dev works without it: the built-in sender reaches team members only, 2 per hour (research.md section 2). **Blocks**: beta launch (009), not 003. **Verify**: a code email reaches an address that is not a Supabase team member.
- [x] T005 **User-owned.** Choose where the API runs. **Blocks**: 004 (push needs an always-on process) and beta, not 003; every 003 check runs against the local API. **Verify**: the choice is recorded in plan.md "Needs a user decision", replacing that bullet.

**Checkpoint**: none of Phases 2–4 depend on this phase.

---

## Phase 2: Foundational — core replay and the on-device schema

**Purpose**: the fixture every automated SC uses, card-state rebuild, and migration 3.

**⚠️ No user story work starts before this phase is done.**

### Core (owner: Core)

- [x] T006 [P] Create `packages/core/scripts/history.ts` per plan.md "Verification" row "Fixture": a deterministic scripted 30-day history for 3 active tracks built with the real `schedule` (`packages/core/src/fsrs.ts`) and `localDay` (`packages/core/src/day.ts`), fixed start date 2026-10-10 so it crosses the Europe/Berlin DST end on 2026-10-25; one zone change Europe/Berlin → America/New_York on day 20; at least one overrule; one missed day (not 2026-10-25 or 2026-10-26). Output `api/testdata/history-30d.json` holding device-shaped rows (`reviews` with `uid`, `answered_at`, `overruled_at`, `bundle_version`; `sessions` with `time_zone`, `done_at`; `track_events`; `active_tracks`), plus `expected.card_states` (the incrementally built states) and `expected.done_days`. Run with `pnpm --filter core exec tsx scripts/history.ts`. **Verify**: running it twice gives files with the same `shasum`; `expected.done_days` has 29 entries and includes 2026-10-25 and 2026-10-26.
- [x] T007 [US3] Create `packages/core/test/replay.test.ts` before the code: replaying the fixture's reviews gives card states deep-equal to `expected.card_states`; an overruled review replays as `pass` at `overruledAt`; a pre-003 overrule (`overruledAt` null) replays at `answeredAt`; two reviews with the same `answeredAt` replay in `uid` order; `before` holds the card before each review (null for a card's first review). **Verify**: `pnpm --filter core test -- replay` runs and fails only because `replay` does not exist.
- [x] T008 [US3] Create `packages/core/src/replay.ts` per data-model.md "Card state rebuild" and export `replay` from `packages/core/src/index.ts`. **Verify**: `pnpm --filter core test` passes in full and `pnpm --filter core exec tsc --noEmit` exits 0 (FR-011, SC-001 core half; turns the plan.md Claims row "An overrule always precedes the next review of the same card" to Verified with the test name).

### Mobile DB (owner: Mobile DB)

- [x] T009 [P] Extend `apps/mobile/test/migrations.test.ts` before the code: (a) a fresh DB ends at `user_version` 3 with a `kv` table and one `install_id` row matching the v4 UUID regex in data-model.md; (b) a v2 DB (002 schema) pre-loaded with 3 `review`, 2 `session` and 2 `track_event` rows migrates to 3 with every row holding a distinct v4 `uid`, `synced = 0`, `bundle_version`/`overruled_at`/`time_zone` NULL, and the data rows otherwise unchanged; (c) a second `openDb()` changes nothing, including `install_id`; (d) the existing rollback case still holds for migration 3. **Verify**: `pnpm --filter mobile test -- migrations` runs and only the new cases fail.
- [x] T010 In `apps/mobile/src/db.ts`, append migration 3 to `MIGRATIONS` and export `UUID_SQL`, exactly as data-model.md "Migration 3" (add columns nullable, `UPDATE … SET uid = UUID_SQL`, then `CREATE UNIQUE INDEX`, `kv` table, `install_id` insert). **Verify**: `pnpm --filter mobile test -- migrations db` passes (FR-007, FR-017); on the AVD, install the dev build over the 002 build, launch, pull the DB: `pragma user_version` = 3, `select count(*) from review where uid is null` = 0, `select count(*) from review` unchanged from before the install, `select value from kv where key='install_id'` is one UUID.
- [x] T011 Update the write paths in `apps/mobile/src/db.ts` per data-model.md "Writes that change sync state": `answer()` takes `bundleVersion`, inserts `uid` (via `UUID_SQL`), `bundle_version`, `synced = 0`, and sets `session.synced = 0` when it sets `done_at`; `overrule()` also sets `overruled_at = now` and `synced = 0`; `saveSession(day, ids, timeZone)` stores `uid`, `time_zone`, `synced = 0`; the four 002 track functions insert `uid`. Call sites: `apps/mobile/src/screens/Session.tsx:80` passes `bundle.version`; `apps/mobile/App.tsx:48` passes `timeZone`. Cases in `apps/mobile/test/db.test.ts`: each write sets the listed columns; `overrule` of a synced review sets it back to `synced = 0`; `done_at` set flips the session to unsynced. **Verify**: `pnpm --filter mobile test` passes in full and `pnpm --filter mobile exec tsc --noEmit` exits 0 (FR-007, FR-009, FR-010).
- [x] T012 Add the sync helpers to `apps/mobile/src/db.ts`: `pendingBatch(limit)` (unsynced rows per table in the contract's `POST /v1/sync` shape, `review.track` joined from `card_state`), `markSynced(batch)` with the guards in data-model.md "Marking synced", `getKv`/`setKv`, `localSummary()` (days done, active tracks), `hasLocalData()`, and `replaceAll(export)` (restore transaction per data-model.md "Restore", `card_state` and `card_before` from core `replay`, one session per local day kept by the stated rule, `install_id` and tz keys kept). Cases in `apps/mobile/test/db.test.ts`: `markSynced` leaves a review overruled after it was read at `synced = 0`, and a session whose `done_at` changed likewise; `pendingBatch(2)` returns at most 2 per table; `replaceAll` of the T006 fixture turned into export shape gives `card_state` equal to `expected.card_states`, `active_track` equal to the fixture's, and done days equal to `expected.done_days`; a throw inside `replaceAll` rolls everything back. **Verify**: `pnpm --filter mobile test -- db` passes (FR-008, FR-011, SC-001 device half).

**Checkpoint**: core can rebuild card state; the device schema carries global ids, sync flags and the install id.

---

## Phase 3: Foundational — Go API (owner: API; parallel with Phase 2)

**Purpose**: the six routes in contracts/api.md, hermetic tests with Docker Postgres and self-signed tokens. No Supabase account is needed until T023.

- [x] T013 [P] Scaffold `api/` per plan.md "API" layout: `go.mod` (`module skillstreak/api`, `go 1.27`), `main.go` (`api serve` | `api migrate`, env config from plan.md "Config", `ServeMux` method patterns, `GET /healthz` running `SELECT 1`), `db/embed.go`, `sqlc.yaml` (`engine: postgresql`, `sql_package: pgx/v5`). `api serve` exits non-zero at boot if goose reports pending migrations. **Verify**: `go -C api build ./...` and `go -C api vet ./...` exit 0.
- [x] T014 Write `api/db/migrations/00001_init.sql` (goose up/down) with the seven tables in data-model.md "Server database", every `learner_id` FK `ON DELETE CASCADE` except `install` (`SET NULL`), the two indexes, CHECKs, and `ENABLE ROW LEVEL SECURITY` with no policies on every table; nothing in the `auth` schema. Add `api/migrations_test.go` (testcontainers `postgres:17-alpine`): goose `Up` on an empty DB, then no pending migrations, and `pg_class.relrowsecurity` true for all seven tables. **Verify**: `go -C api test -run TestMigrations ./...` passes.
- [x] T015 Write `api/db/queries/{learner,sync,export}.sql` (learner upsert, install upsert/link, review upsert with the fail→pass-only `DO UPDATE … WHERE` in data-model.md, duplicate recompute, session upsert with `COALESCE(done_at)`, track-event insert `DO NOTHING`, active-track replace, timezone insert and `learner.time_zone` update, learner sync fields, export reads (reviews of record only), delete-data, delete-learner, summary) using `:batchexec` for the per-row upserts; commit the generated `api/db/sqlc/`. **Verify**: `sqlc generate -f api/sqlc.yaml` then `git status --porcelain api/db/sqlc` is empty on a second run, and `go -C api build ./...` exits 0.
- [x] T016 [US1] Create `api/auth_test.go` before the code: an ES256 test key served as JWKS from `httptest`; tokens with `iss` `<url>/auth/v1` and `aud` `authenticated`. Cases (SC-005): no token, expired, wrong issuer, wrong audience, HS256-signed, unknown `kid` → `401 unauthenticated`; valid token without a `learner` row on a non-`/v1/me` route → `401 account_gone`; `X-App-Version` below `MIN_APP_VERSION` → `426 app_too_old` before auth; learner A's valid token cannot export, sync over, or delete learner B's rows (B's counts unchanged). **Verify**: `go -C api test -run TestAuth ./...` runs and fails only on the missing middleware.
- [x] T017 [US1] Implement `api/auth.go` per contracts/api.md "Token check" and "Version check" (`golang-jwt/jwt/v5` with `WithValidMethods(["ES256","RS256"])`, `WithIssuer`, `WithAudience("authenticated")`, `WithExpirationRequired()`, `keyfunc/v3` over the JWKS URL; learner id from `sub` into the request context; `learner` row loaded for every route except `PUT /v1/me`). **Verify**: `go -C api test -run TestAuth ./...` passes (FR-005, SC-005).
- [x] T018 [US1] Implement `PUT /v1/me` in `api/handlers.go` with cases in `api/me_test.go`: first call creates the learner and links the install (`install.learner_id`, `linked_at` set); a second call changes nothing; the same install then used by learner B moves the link to B; `summary.days_done` counts distinct done `local_day`s and `active_tracks` is in position order. **Verify**: `go -C api test -run TestMe ./...` passes (FR-017, FR-012 server half).
- [x] T019 [US2] Create `api/sync_test.go` before the handler, loading `api/testdata/history-30d.json` (needs T006): (a) SC-002: upload the fixture in 500-row batches 3 times, one batch sent twice in a row to model a dropped confirmation; every table's row count equals one upload; (b) FR-009: two installs answer one card on one local day, in both upload orders the earlier `answered_at` is the only `duplicate = false` row; (c) a synced `pass` re-sent as `fail` stays `pass`; a `fail` re-sent as overruled `pass` becomes `pass`, `overruled`, with `overruled_at`; (d) a session re-sent with `done_at` null keeps its `done_at`; (e) `active_tracks` replaces the learner's set; (f) `time_zone` inserts a `timezone_change` row and sets `learner.time_zone`, and omitting it changes nothing (FR-013); (g) `learner.app_version`, `platform`, `last_sync_at` and each row's `received_at` are set (FR-015); (h) any invalid item (bad UUID, bad enum, bad day, negative `ms_taken`) rejects the whole batch with 400 and writes nothing; a body over 1 MiB gets 413. **Verify**: `go -C api test -run TestSync ./...` runs and fails only on the missing handler.
- [x] T020 [US2] Implement `POST /v1/sync` in `api/handlers.go` per plan.md "Sync handler" and contracts/api.md (`http.MaxBytesReader` 1 MiB, validation, one transaction with `pg_advisory_xact_lock(hashtextextended(learner_id::text, 0))`, install upsert/link, batch upserts, duplicate recompute, active-track replace, timezone, learner sync fields). **Verify**: `go -C api test -run TestSync ./...` passes (FR-008, FR-009, FR-010, FR-013, FR-015, FR-017, SC-002).
- [x] T021 [US3] Implement `GET /v1/me/export` and `DELETE /v1/me/data` in `api/handlers.go` with `api/export_test.go`: upload the fixture, export, and compare with the fixture rows field by field, reviews of record only (SC-001 server half); `SELECT DISTINCT local_day FROM daily_session WHERE learner_id = $1 AND done_at IS NOT NULL ORDER BY 1` equals `expected.done_days`, across the zone change and the DST end (SC-006); `DELETE /v1/me/data` leaves the `learner` row and 0 rows in every other learner-owned table, and a re-upload then succeeds. **Verify**: `go -C api test -run 'TestExport|TestDeleteData' ./...` passes.
- [x] T022 [US4] Implement `DELETE /v1/me` in `api/handlers.go` and the admin call in `api/supabase.go` (`DELETE <SUPABASE_URL>/auth/v1/admin/users/<sub>` with header `apikey`), with `api/delete_test.go` against an `httptest` Supabase stub: after the call, every table found in `information_schema` with a cascading `learner_id` FK has 0 rows for the id and `install.learner_id` is NULL (SC-007); the stub received one DELETE with the secret key in `apikey`; a stub 404 counts as done (204); a stub 500 gives 502 with rows already gone, and a retry gives 204. **Verify**: `go -C api test -run TestDelete ./...` passes (FR-006, SC-007).
- [ ] T023 Live Supabase checks, **blocked by T001**: run quickstart.md step 2 item 5 (migrate the dev project, generated API returns no rows for `review`); sign in once by email code with a throwaway script or the app, send the real access token to the local API's `PUT /v1/me`, and confirm 200 with `learner_id` equal to the Supabase user id; call `DELETE /v1/me` and confirm the Supabase user is gone. **Verify**: the plan.md Claims rows "`sub` is the user uuid", "Admin delete is `DELETE /auth/v1/admin/users/{id}`…" and "Connecting as `postgres` bypasses the deny-all RLS" each become Verified with the date and what was observed.

**Checkpoint**: `go -C api test ./...` passes; every route in contracts/api.md is served locally.

---

## Phase 4: Foundational — mobile auth and sync modules (owner: Mobile modules)

**Purpose**: the one supabase-js module and the background sync engine, tested without a server.

- [x] T024 Add dependencies with `pnpm --filter mobile exec expo install @supabase/supabase-js expo-secure-store expo-apple-authentication @react-native-google-signin/google-signin expo-network react-native-url-polyfill`; in `apps/mobile/app.json` add the `@react-native-google-signin/google-signin` plugin with `iosUrlScheme` (T002's iOS client; a placeholder until then, since the Android build doesn't read it), the `expo-apple-authentication` plugin, and `ios.usesAppleSignIn: true`. From here on the dev loop is `expo run:android`, not Expo Go. **Verify**: `pnpm --filter mobile exec expo run:android` builds and launches on the AVD to today's screen; `maestro test apps/mobile/e2e/kill-mid-session.yaml` passes on that build.
- [x] T025 [US1] Create `apps/mobile/src/auth.ts` per plan.md "Auth": `createClient` with a storage adapter over `expo-secure-store` (`getItemAsync`/`setItemAsync`/`deleteItemAsync`), `autoRefreshToken`, `persistSession`, `detectSessionInUrl: false`, refresh started and stopped with `AppState`; exports `sendEmailCode`, `verifyEmailCode`, `signInWithApple` (iOS only), `signInWithGoogle`, `signOut`, `accessToken()`, `currentEmail()`, `onAuthChange`. Tests in `apps/mobile/test/auth.test.ts` (supabase-js and SecureStore mocked): the session is written through SecureStore only (FR-004); `verifyEmailCode` passes `type: 'email'`; Apple and Google hand their ID token to `signInWithIdToken` with the right `provider`. **Verify**: `pnpm --filter mobile test -- auth` passes, and a grep for `@supabase/supabase-js` under `apps/mobile/src` matches only `auth.ts` (ADR-0006).
- [x] T026 [US2] Create `apps/mobile/test/sync.test.ts` before the code (`node:sqlite` DB, `fetch` and `auth` mocked): a batch matches the contract's `POST /v1/sync` shape with `install_id` and `X-App-Version`/`X-Platform` headers; rows are marked synced only after a 200; a review overruled between read and 200 stays unsynced; a second `syncNow()` while one runs does nothing (single flight); a full batch of 500 loops to the next; 5xx retries with back-off 5 s, 15 s, 60 s (fake timers); 413 halves the batch; 401 `unauthenticated` refreshes once then reports "sign in again"; 401 `account_gone` signs out and keeps local data; 426 stops sync and sets the "update the app" flag; `time_zone` is sent only while `kv.tz` differs from `kv.tz_sent` and `tz_sent` updates after 200; `decideAfterSignIn(local, summary, kvLearnerId)` returns the action for each of the 4 rows in plan.md "After sign-in"; restore of the fixture's export shape gives the fixture's card states, tracks and done days. **Verify**: `pnpm --filter mobile test -- sync` runs and fails only on the missing module.
- [x] T027 [US2] Create `apps/mobile/src/sync.ts` per plan.md "Sync" (`syncNow`, back-off, error handling per contracts/api.md "Errors", `decideAfterSignIn`, `putMe`, `restore` calling `GET /v1/me/export` then `replaceAll`, `deleteData`, `deleteAccount`), base URL from `EXPO_PUBLIC_API_URL`. **Verify**: `pnpm --filter mobile test` passes in full and `pnpm --filter mobile exec tsc --noEmit` exits 0 (FR-008, FR-013, FR-014 logic, FR-017).

**Checkpoint**: the app can sign in, upload, restore and delete in tests; no screen uses it yet.

---

## Phase 5: User Stories 1 and 2 — sign in without losing anything; background sync (P1) 🎯 MVP

**Goal**: the prompt after the first daily session done, sign-in, and sync that the learner never sees.

**Independent Test**: spec US1 and US2 independent tests (quickstart.md scenarios 2–5).

- [x] T028 [P] [US1] Create `apps/mobile/src/screens/SignIn.tsx` per plan.md "Sign-in flows": Apple button on iOS only, Google, email with a code-entry step on the same screen, `not now`, `theme.ts` look (1px rings, no shadows, hard cuts). `testID`s `signin-apple`, `signin-google`, `signin-email`, `signin-code`, `signin-not-now`. Tests in `apps/mobile/test/signin.test.tsx`: no Apple button when `Platform.OS` is `android`; email then code calls `sendEmailCode` then `verifyEmailCode`; `not now` calls `onDismiss`; a failed code shows an error and stays on the step. **Verify**: `pnpm --filter mobile test -- signin` passes (FR-001).
- [x] T029 [US1] [US2] Wire `apps/mobile/App.tsx`: `view` gains `'signin'`; the FR-002 prompt (session becomes done, signed out, `kv.signin_prompt_day` ≠ today → show SignIn and write the day; never from onboarding); after sign-in call `putMe` and act on `decideAfterSignIn` (sync now, or restore, or the KeepWhich view from T035 — until T035 lands that row falls back to "sync"); sync triggers: the existing foreground listener, `expo-network` reachability turning true, and session `onDone`, each calling `syncNow()` without `await`; timezone bookkeeping in `kv.tz`/`kv.tz_since` on every foreground; the "update the app" notice when sync reports 426. Cases in `apps/mobile/test/app.test.tsx`: the prompt shows after the first done, not again the same day, again the next day, never during onboarding; `not now` returns to Done; a signed-in learner gets no prompt; `answer` completes while `syncNow` is a never-resolving promise (FR-003); a foreground with a new zone writes `kv.tz`. **Verify**: `pnpm --filter mobile test` passes in full (FR-002, FR-003, FR-013, FR-014).
- [x] T030 [P] [US1] Add the `account` row to `apps/mobile/src/screens/Profile.tsx` (`testID="profile-account"`; signed out → SignIn, signed in → Account from T037, until then SignIn) and make `apps/mobile/src/components/Avatar.tsx` show the account email's first letter when signed in, else `~`. Cases in `apps/mobile/test/app.test.tsx`. **Verify**: `pnpm --filter mobile test -- app` passes (FR-002 "any time from the profile menu").
- [ ] T031 [US1] On-device US1, **blocked by T001**: local API (quickstart.md step 1) pointed at the dev project, dev build on the AVD, quickstart.md scenarios 2 and 3 with an email code sent to a Supabase team-member address. **Verify**: the prompt appears after Done and `not now` works; after sign-in `psql` shows 12 reviews, 1 done session and the onboarding track events for the learner, and the install row linked; the app still shows today as done; kill and relaunch keeps the learner signed in (plan.md Claims "Android secure store holds a full Supabase session" → Verified, or switch to `LargeSecureStore` and record why); the first sync over `http://10.0.2.2:8080` works (Claims "Debug Android builds allow cleartext HTTP" → Verified).
- [ ] T032 [US2] On-device US2 and SC-004, **blocked by T001**: quickstart.md scenario 4. **Verify**: with the app open, `psql` shows the offline session's 12 reviews within 60 s of airplane mode off (record the seconds); then set `synced = 0` on every row in the device DB (pull, edit, push with the 001 restore pattern), reopen, and server row counts are unchanged (SC-002 on device).
- [ ] T033 [US2] On-device SC-003, **blocked by T001** (a signed-in learner): quickstart.md scenario 5 on the dev build. **Verify**: median `verdict_ms` over 20 answers offline and 20 online differ by at most 50 ms; record both medians in plan.md Claims.

**Checkpoint**: a learner who signs in keeps everything, and answers reach the server by themselves.

---

## Phase 6: User Story 3 — restore on a new phone (P2)

**Goal**: sign in on a fresh install to get tracks, goals, schedule and done days back; choose explicitly when both sides have data.

**Independent Test**: spec US3 independent test (quickstart.md scenarios 6–7).

- [x] T034 [US3] Add a `have an account? sign in` link to step 1 of `apps/mobile/src/screens/Onboarding.tsx` (`testID="onboarding-signin"`) opening SignIn; after a restore the `App.tsx` gate passes because `active_track` is filled. Case in `apps/mobile/test/onboarding.test.tsx` and `app.test.tsx`: the link opens SignIn; a mocked restore leads to today's session, not onboarding. **Verify**: `pnpm --filter mobile test -- onboarding app` passes (US3 AS1).
- [x] T035 [US3] Create `apps/mobile/src/screens/KeepWhich.tsx` per plan.md: both summaries (days done, active tracks), `keep-phone` → `deleteData`, `markAllUnsynced()`, `syncNow`; `keep-account` → `restore`. Add `markAllUnsynced()` to `apps/mobile/src/db.ts` (sets `synced = 0` on every `review`, `session` and `track_event` row) with a case in `apps/mobile/test/db.test.ts`. Wire it into the `decideAfterSignIn` row in `App.tsx` (replacing T029's fallback). Tests in `apps/mobile/test/keepwhich.test.tsx`: nothing is called until a choice is made; each choice calls only its own path. **Verify**: `pnpm --filter mobile test` passes in full (FR-012, US3 AS3).
- [ ] T036 [US3] On-device US3, **blocked by T001**: from the T031 account after 3 simulated days (move the emulator clock), wipe app data (`adb shell pm clear com.skillstreak.mobile`), relaunch, tap `onboarding-signin`, sign in; then quickstart.md scenario 7 (onboard offline with different tracks, sign in to the same account). **Verify**: before the wipe, pull the DB and save `select card_id, due, stability, difficulty from card_state order by 1` and `select * from active_track`; after the restore both queries return the same rows and the next session's `card_ids` equal what the first install would build that day (US3 AS1, AS2); in scenario 7 KeepWhich shows both summaries and each choice does only what it says.

**Checkpoint**: restore works on device.

---

## Phase 7: User Story 4 — sign out and delete the account (P3)

**Goal**: sign-out keeps local data; deletion removes the account and every server row.

**Independent Test**: spec US4 independent test (quickstart.md scenarios 8–9).

- [x] T037 [US4] Create `apps/mobile/src/screens/Account.tsx` per plan.md: account email, `sign-out` (runs `syncNow` first, shows how many rows stayed unsynced if any, then `signOut`; local data and `kv.learner_id` kept), `delete-account` with a two-step confirm (`DELETE /v1/me`, then `signOut`, wipe every table and every `kv` key except `install_id`, back to onboarding). Wire the Profile `account` row to it when signed in. Tests in `apps/mobile/test/account.test.tsx`: sign-out never deletes a local row and reports unsynced rows; delete needs both confirms; after delete the DB has no rows and `install_id` is unchanged; a failed `DELETE /v1/me` leaves local data and shows an error. **Verify**: `pnpm --filter mobile test` passes in full (FR-006, FR-017, US4 AS1–AS3).
- [ ] T038 [US4] On-device US4, **blocked by T001**: quickstart.md scenarios 8 and 9. **Verify**: after sign-out the local DB row counts are unchanged and the loop works; signing back in to the same account does not show KeepWhich (US4 AS2); after delete, `psql` finds no rows for the id in any learner-owned table, the app is at onboarding, and signing in with the same email makes a new learner id with `days_done` 0.

**Checkpoint**: all four stories work on device with email sign-in.

---

## Phase 8: Social sign-in checks

- [ ] T039 [US1] Google sign-in on the AVD, **blocked by T002** (and T001): use a Google Play system image on `skillstreak` (or a second AVD with Play Services), dev build, sign in with Google from SignIn. **Verify**: `PUT /v1/me` returns 200 and `psql` shows the learner; plan.md Claims "Google sign-in needs a dev build" gains an on-device note.
- [ ] T040 [US1] **User-owned**, **blocked by T003**: build an iOS app with EAS (`eas build --profile development --platform ios` or a TestFlight build), install on an iPhone, sign in with Apple. **Verify**: the Apple button shows only on iOS, sign-in succeeds and `psql` shows the learner; record the build id in plan.md Claims.

---

## Phase 9: Polish & cross-cutting

- [x] T041 [P] Kill-safety regression on the dev build: `maestro test apps/mobile/e2e/kill-mid-session.yaml` and `maestro test apps/mobile/e2e/onboarding.yaml` (onboarding now shows the sign-in link; adjust the flow only if a selector moved). **Verify**: both pass on the AVD (001 SC-004 unchanged).
- [x] T042 Full suites and types. **Verify**: `pnpm -r test` passes; `pnpm --filter core exec tsc --noEmit` and `pnpm --filter mobile exec tsc --noEmit` exit 0; `go -C api vet ./...` and `go -C api test ./...` pass; `python3 scripts/validate_content.py` is clean.
- [x] T043 Final check: walk every FR-001…FR-017, SC-001…SC-007, each user story's acceptance scenarios and each edge case in spec.md against the build and the task verifications above, using the coverage table below, and write the result as a "Final check" table like 002's. **Verify**: every item traced to a passing task or marked pending-user with its blocking task; any gap becomes a new task here before 003 is called done.

### Final check (T043 walk, 2026-09-30)

Walked at `6630ad1`. This walk's runs: `go -C api vet ./...` clean; `go -C api
test ./...` 33 top-level tests pass (TestAuth, TestAuthIsolation, TestMe,
TestSync, TestExport, TestDeleteData, TestDelete, TestMigrations among them);
`pnpm --filter mobile test` 243 tests in 22 suites; `pnpm --filter store test`
84 tests. The store and sync code moved from `apps/mobile` to `packages/store`
in 012 T008, so test paths below are the current ones. Test evidence is the
assertion read in the file. "Stand-in sign-in" is 006 T021 (`6630ad1`,
2026-09-30): the dev build on the AVD against the local API and a local
stand-in for Supabase's email-code and JWKS endpoints, no product code
changed. A row is pending-user when its coverage names an open on-device or
live task (blocked by T001–T003) and nothing outside that task has shown the
behaviour; its local halves are named in the row.

| Item | Result | Evidence |
| --- | --- | --- |
| FR-001 email code, Apple, Google | pending-user: T031 (T001), T039 (T002), T040 (T003) | Local half passes: `apps/mobile/test/auth.test.ts:78` (`type: 'email'`), `:90`, `:102` (Apple and Google ID tokens to `signInWithIdToken` with their provider), `:95` (no Apple off iOS); `signin.test.tsx:38,47,56,65,77`; email code on the AVD through the stand-in sign-in (006 T021). T025 `ce37cac`, T028 `1da7f9f` |
| FR-002 prompt after first done, once a day, not in onboarding, from profile | pass | `app.test.tsx:406,416,425,434,443` (first done, same day, next day, signed in, onboarding); `:562` (Profile account row opens SignIn); on the AVD: the 003 prompt and `not now` in 006 T021 run `_213058`. T029 `0c3dd94`, T030 `87c43b1`; live account run in T031 |
| FR-003 sign-in never blocks the loop | pass | `app.test.tsx:457` (an answer gets its verdict while `syncNow` never resolves); `:406` `not now` returns to Done; T041 `6f8106e` kill-mid-session 20/20 and onboarding on the dev build. The timing number is SC-003 |
| FR-004 credentials only in secure storage | pass | `auth.test.ts:60` (the client's session storage is SecureStore only); `@supabase/supabase-js` imported only in `apps/mobile/src/auth.ts:8`. T025 `ce37cac`. plan.md Claims "Android secure store holds a full Supabase session" stays with T031 |
| FR-005 API verifies tokens itself, serves only the token's learner | pass | `api/auth_test.go:40-59` (no token, expired, no expiry, wrong issuer, wrong audience, HS256, unknown kid, garbage → 401 on all four routes), `:61` (`account_gone`), `:120` TestAuthIsolation (A cannot export, overrule or delete B's rows). T016 `954c9fb`, T017 `6737263`. Live token shape (`sub`, issuer) is plan.md Claims under T023 (T001) |
| FR-006 sign-out keeps data; delete is an immediate hard delete | pending-user: T023, T038 (T001) | Local half passes: `api/delete_test.go:74` (every cascading table 0 rows, install unlinked, one admin DELETE with the secret key), `:91` (404 counts as done), `:256` (502 then retry 204); `account.test.tsx:77,88` (sign-out syncs first, keeps rows, reports unsynced), `:101,124,132` (two confirms, wipe keeps `install_id`, failed DELETE keeps data); `app.test.tsx:831,842`; sign-out on the AVD in 006 T021 run `_213722`. The real Supabase admin delete and the on-device delete are T023 and T038 |
| FR-007 device-generated global ids, pre-003 rows get one | pass | `packages/store/test/migrations.test.ts:108` (every 002 row a distinct v4 uid, unsynced, data unchanged); `db.test.ts:214,220,238` (uids on new writes); T010 AVD install over 002 (`6818834`, 0 null uids) |
| FR-008 idempotent upload, marked synced only after confirmation | pass | `api/sync_test.go:167` (3 uploads with a re-sent batch, counts equal one upload, batch sizes 500 and 50); `packages/store/test/sync.test.ts:134,169,176`; `db.test.ts:288`. T020 `5983e48`, T027 `beebe17`; device re-send in T032 |
| FR-009 append-only, fail→pass only, earlier answer is of record | pass | `api/sync_test.go:196` (both orders), `:228` (pass stays pass, fail becomes overruled pass with `overruled_at`); T020 `5983e48` |
| FR-010 synced fields | pass | Server columns `api/db/migrations/00001_init.sql:18-70`; `api/export_test.go:53` (export equals the fixture rows field by field, active tracks, zone); `sync_test.go:257` (`done_at` never cleared); `sync.test.ts:134` (contract shape) |
| FR-011 card state never on the server; replay on device | pass | `packages/core/test/replay.test.ts:34,60,68,75`; `packages/store/src/db.ts:646` (`replaceAll` calls core `replay`); `db.test.ts:358`; no FSRS code under `api/` (only `difficulty` of a content question, `00002_content.sql:55`). T008 `a043c7d`, T012 `4c38a09` |
| FR-012 show both, learner picks, nothing merged | pass | `apps/mobile/test/keepwhich.test.tsx:29,36,47,57`; `app.test.tsx:687` (asks, uploads nothing until the pick); `sync.test.ts:355`; `api/me_test.go:67` (summary); on the AVD: KeepWhich and `keep-phone` in 006 T021 run `_213909`. T035 `a075a91`; live restore choice in T036 |
| FR-013 current zone and history; sent when changed | pass | `api/sync_test.go:291`; `sync.test.ts:305` (sent only while `kv.tz` ≠ `kv.tz_sent`); `app.test.tsx:490`. T020, T027, T029 |
| FR-014 sync at open, network return, done; never delays a card | pass | `app.test.tsx:475` (open, foreground, reachability true, done), `:457`. T029 `0c3dd94`; the 60 s number is SC-004 |
| FR-015 received time per record; app version and platform per learner | pass | `api/sync_test.go:312` (`app_version`, `platform`, `last_sync_at`, review `received_at`); `received_at … DEFAULT now()` on `review`, `daily_session`, `track_event`, `timezone_change` (`00001_init.sql:33,46,60,76`) |
| FR-016 room for 004–006, none built in 003 | pass | `00001_init.sql` holds only the seven 003 tables; 004–006 added theirs in later migrations and `api/main_test.go:104-107` requires RLS on all; `delete_test.go:12` finds cascading tables generically |
| FR-017 random install id, kept, sent, linked at sign-in | pass | `packages/store/src/db.ts:5,82` (`randomblob` v4, not device-derived); `migrations.test.ts:108`; `db.test.ts:256`, `:539` (wipe keeps `install_id`); `sync.test.ts:134`; `api/me_test.go:26,57`; install linked on the AVD in 006 T021 run `_213451` |
| SC-001 30-day sync then restore gives identical state | pass | `replay.test.ts:34`; `api/export_test.go:53`; `db.test.ts:358` (card_state, active tracks, done days equal the fixture); `sync.test.ts:676`. Device restore in T036 |
| SC-002 3 uploads with a dropped confirmation = one upload's counts | pass | `api/sync_test.go:167`. Device re-send in T032 |
| SC-003 verdict time offline vs online within 50 ms | pending-user: T033 (T001) | Local half: `app.test.tsx:457` (no wait on sync). No on-device median recorded for a signed-in learner |
| SC-004 offline answers on the server within 60 s | pending-user: T032 (T001) | Local half: `app.test.tsx:475` (reachability triggers sync); `sync.test.ts:134,207` |
| SC-005 no, expired or other learner's token reads or changes nothing | pass | `api/auth_test.go:40-59`, `:120` |
| SC-006 server done days = device list across zone change and DST end | pass | `api/export_test.go:101` (29 days incl. 2026-10-25 and 2026-10-26 from the T006 fixture `56dd1e3`; this walk recounted 29 distinct done `local_day`s in the fixture's sessions) |
| SC-007 no rows for a deleted learner | pass | `api/delete_test.go:74` via `assertGone` (`:39`); T022 `123f8f0`. Device check in T038 |
| US1 AS1 fresh install works with no account or network | pass | `app.test.tsx:267,443`; T041 `onboarding.yaml` on the dev build; 006 T021 run `_213018` (onboarding shows no sign-in field) |
| US1 AS2 return to the screen, nothing on the device changed | pending-user: T031 (T001) | Local half: `app.test.tsx:505` (sign-in → `putMe` → back to Done); on the AVD sign-in from Profile returned to Profile (006 T021 `_213451`). Device DB unchanged after sign-in is T031 |
| US1 AS3 first sync puts every pre-sign-in row on the server | pending-user: T031 (T001) | Local half: `app.test.tsx:505` (sync after link); `sync.test.ts:134,373`; `api/sync_test.go:167`. The `psql` count of 12 reviews, the session and track events is T031 |
| US1 AS4 dismiss, loop continues, prompt returns | pass | `app.test.tsx:406,425`; `not now` on the AVD in 006 T021 `_213058` |
| US2 AS1 offline answering unchanged | pending-user: T033 (T001) | Local half: `app.test.tsx:457`; T041. The no-delay number is SC-003 |
| US2 AS2 upload without learner action when the network returns | pending-user: T032 (T001) | Local half: `app.test.tsx:475`; `sync.test.ts:220` (back-off) |
| US2 AS3 re-sent batch stored once | pass | `api/sync_test.go:167`; `sync.test.ts:176`, `db.test.ts:288` |
| US2 AS4 overrule after sync reaches the server | pass | `db.test.ts:230` (overrule of a synced review goes back to `synced = 0` with `overruled_at`); `api/sync_test.go:228` |
| US3 AS1 sign in instead of onboarding downloads everything | pending-user: T036 (T001) | Local half: `onboarding.test.tsx:84`; `app.test.tsx:635` (restore leads to today's session); `sync.test.ts:676`; `db.test.ts:358`. T034 `f95cfca` |
| US3 AS2 card states rebuilt on the device through core | pass | As FR-011; the next-session comparison on a wiped AVD is T036 |
| US3 AS3 onboarded offline, account has data: asks first | pass | As FR-012 (`keepwhich.test.tsx:29`, `app.test.tsx:687`, 006 T021 `_213909`) |
| US4 AS1 sign-out uploads first, reports leftovers, keeps data | pass | `account.test.tsx:77,88`; `app.test.tsx:831`; 006 T021 `_213722` (`kv` kept through sign-out) |
| US4 AS2 same account continues; another account waits for link and choice | pass | `sync.test.ts:342,355,373` (`4386a70`); 006 T021 `_213722` (sign in again to the same account: no KeepWhich) |
| US4 AS3 confirmed deletion removes account and rows, app back to fresh | pending-user: T038 (T001), T023 (T001) | Local half: `api/delete_test.go:74`; `account.test.tsx:101`; `app.test.tsx:842` (back to onboarding); `db.test.ts:539` |
| Edge: travel and timezone change | pass | T006 fixture zone change day 20; `api/export_test.go:101`; `sync_test.go:291`; `app.test.tsx:241,490` |
| Edge: wrong device clock | pass | `received_at` on every record table (`00001_init.sql:33,46,60,76`), `sync_test.go:312`; validation takes any `answered_at > 0`, no skew check (`api/handlers.go:312-314`) |
| Edge: two devices signed in at once | pass | `api/sync_test.go:196` (two installs, one card and day); `db.test.ts:358` (restore keeps the done session of a day, `db.ts:653`); a second install on one account in 006 T021 `_213909` |
| Edge: same card and day on two devices | pass | `api/sync_test.go:196`; `export_test.go:89` (export holds reviews of record only) |
| Edge: token expires while offline | pass | `autoRefreshToken: true` at `apps/mobile/src/auth.ts:29` (T025), `auth.test.ts:121`; `sync.test.ts:271` (refresh once, then "sign in again") |
| Edge: account deleted while another install holds data | pass | `api/auth_test.go:61` (`account_gone`); `sync.test.ts:287` (signs out, keeps data) |
| Edge: server down or API too old | pass | `sync.test.ts:220,257,296`; `api/auth_test.go:71` (426 before auth); `app.test.tsx:499` (update notice) |
| Edge: content bundle changed | pass | `db.test.ts:220` (`bundle_version` on answer); `review.bundle_version` (`00001_init.sql:31`) round-trips in `export_test.go:53` |
| Edge: existing installs from 001/002 | pass | `migrations.test.ts:108`; T010 AVD install over the 002 build (`6818834`) |

Result: 47 rows: 37 pass, 10 pending-user (FR-001, FR-006, SC-003, SC-004,
US1 AS2, US1 AS3, US2 AS1, US2 AS2, US3 AS1, US4 AS3), 0 gaps. Every
pending-user row waits on T001 (through T023, T031, T032, T033, T036, T038),
and FR-001 also on T002 (T039) and T003 (T040).

---

## Dependencies & execution order

### Phases

- **User-owned (T001–T005)**: start now; block only T023, T031–T040 as stated.
- **Core (T006–T008)**: T006 → T007 → T008.
- **Mobile DB (T009–T012)**: T009 → T010 → T011 → T012; T012 needs T008 (`replay`) and T006 (fixture).
- **API (T013–T023)**: T013 → T014 → T015 → T016 → T017 → T018; T019 needs T006 and T018; T019 → T020 → T021 → T022; T023 needs T022 and T001.
- **Mobile modules (T024–T027)**: T024 → T025; T026 needs T012 and T025; T026 → T027.
- **US1/US2 (T028–T033)**: T028 and T030 after T027; T029 after T028; T031–T033 after T029, T030, T020 and T001.
- **US3 (T034–T036)**: after T029 and T021; T034 and T035 in either order; T036 last, needs T001.
- **US4 (T037–T038)**: after T030 and T022; T038 needs T001.
- **Social (T039–T040)**: after T029; blocked by T002 and T003.
- **Polish (T041–T043)**: T041 after T034; T042 after T037; T043 last.

### Blocked by user-owned tasks

| User-owned task | Blocks |
| --- | --- |
| T001 Supabase dev project | T023, T031, T032, T033, T036, T038, T039 |
| T002 Google OAuth clients | T039; T024's real `iosUrlScheme` |
| T003 Apple Developer | T040 |
| T004 SMTP provider | beta launch only |
| T005 API host | 004 and beta only |

Everything else (T006–T022, T024–T030, T034, T035, T037, T041, T042) runs
without any outside account.

## Parallel examples

```text
# Start (3 agents + user):
Core T006–T008   Mobile DB T009–T011   API T013–T018   User T001–T005

# After T006 and T008:
Mobile DB T012   API T019–T022

# After T012:
Mobile modules T024–T027

# After T027 (one UI agent, since App.tsx is shared):
T028 SignIn + T030 Profile/Avatar → T029 App wiring → T034, T035 → T037
```

## Implementation strategy

1. Foundational (Phases 2–4): fixture, `replay`, migration 3, the whole API
   under test, the auth and sync modules. No outside account needed.
2. US1 + US2 with email sign-in. **Stop and validate** with T031–T033 once T001
   is done.
3. US3 restore and FR-012, then US4 sign-out and deletion.
4. Social sign-in as accounts arrive (T039, T040).
5. Polish, full suites, final walk (T043).

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T025, T028, T031, T039, T040 |
| FR-002 | T029, T030, T031 |
| FR-003 | T029, T033 |
| FR-004 | T025, T031 |
| FR-005 | T016, T017 |
| FR-006 | T022, T037, T038 |
| FR-007 | T009, T010, T011 |
| FR-008 | T012, T019, T020, T026, T027, T032 |
| FR-009 | T011, T015, T019, T020 |
| FR-010 | T011, T012, T019, T020 |
| FR-011 | T007, T008, T012 |
| FR-012 | T018, T026, T035, T036 |
| FR-013 | T019, T020, T026, T029 |
| FR-014 | T027, T029, T032 |
| FR-015 | T019, T020 |
| FR-016 | T014 (no 004–006 tables), T022 (generic cascade check) |
| FR-017 | T009, T010, T018, T020, T037 |
| SC-001 | T006, T007, T008, T012, T021, T036 |
| SC-002 | T019, T020, T032 |
| SC-003 | T029, T033 |
| SC-004 | T032 |
| SC-005 | T016, T017 |
| SC-006 | T006, T021 |
| SC-007 | T022, T038 |
| US1 AS1–AS4 | T029, T031 |
| US2 AS1–AS4 | T019, T026, T032, T033 |
| US3 AS1–AS3 | T034, T035, T036 |
| US4 AS1–AS3 | T037, T038 |
| Edge: travel and timezone change | T006, T021, T029 |
| Edge: wrong device clock | T019 (`received_at`) |
| Edge: two devices signed in at once | T012 (one session per day on restore), T019 |
| Edge: same card and day on two devices | T019 |
| Edge: token expires while offline | T025 (auto refresh), T026 (401 path) |
| Edge: account deleted while another install holds data | T016, T026 (`account_gone`) |
| Edge: server down or API too old | T016, T026, T029 (notice) |
| Edge: content bundle changed | T011, T019 (`bundle_version`) |
| Edge: existing installs from 001/002 | T009, T010 |
