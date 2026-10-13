# Plan: API package layout (`cmd/` + `internal/`)

**Status:** draft, awaiting approval · **Stage:** 1-mvp · **Owner:** abdelwahab
**Spec:** `spec.md` (approved). This plan only moves and renames code; it changes
no behaviour, no route, no JSON, no SQL.

## Decisions (resolves the spec's open questions)

- **`httpapi`, not `server`.** A `server` package exporting `server.Server` stutters;
  `Httpapi`/`Server` reads better (`httpapi.New`, `httpapi.Server`).
- **`metrics`, not `report`.** `internal/metrics` is the pure checkpoint math only
  (no I/O). The report orchestration (`runReport`, PostHog query, text rendering)
  has I/O and stays with the HTTP package; the name reflects the pure half.
- **Founder commands stay in one binary and in `httpapi`.** `report`, `exclude`
  and `delete-learner` are exported wrappers (`httpapi.Report/Exclude/DeleteLearner`)
  that `cmd/api` dispatches to. Rationale: their tests are white-box integration
  tests that share the single test database; splitting them into `internal/commands`
  would add a second `TestMain`/testcontainer and a `commands→httpapi` edge for one
  method. AC-1 still holds — `cmd/api` holds wiring and dispatch, no logic.
  Extracting `internal/commands` is a follow-up once tests are black-box.
- **No `internal/store`.** The spec's tree listed it; the code uses `sqlc.New(pool)`
  directly and has no query-helper layer. Adding one would be the pass-through
  wrapper the spec's own risks warn against. `db/sqlc` stays the store (AC-7).
- **Add `internal/migrate`.** The goose runner (`migrate`, `newProvider`) moves out
  of `package main` so both `cmd/api` and the test bootstrap can call it.
- **Add `internal/testutil`.** One place for the testcontainer bootstrap, `freshDB`
  and the cohort fixture loader, so `httpapi` (integration) and `metrics` (pure
  fixture-driven) share them instead of duplicating.

These two additions and the dropped `store` diverge from the spec tree, so the
spec tree is updated in place (final values, no correction trail) before code.

## Target layout

```text
api/
├── cmd/api/
│   └── main.go                 # package main: Load, signal ctx, dispatch, serve wiring, `_ "time/tzdata"`
├── internal/
│   ├── config/config.go        # Config, Load
│   ├── migrate/migrate.go      # Up, Provider (goose over db.Migrations)
│   ├── metrics/metrics.go      # pure checkpoint math
│   │   └── metrics_test.go     # package metrics
│   ├── posthog/posthog.go      # Client + New + ErrUnconfigured
│   ├── supabase/supabase.go    # Admin + New
│   ├── push/push.go            # Sender, Message, Ticket, ExpoSender, OffSender, New, ExpoURL
│   ├── httpapi/
│   │   ├── server.go           # Server, New, Routes, DeleteLearner (exported)
│   │   ├── auth.go  cors.go  handlers.go  install.go  content.go  beta.go  streak.go
│   │   ├── report.go  exclude.go  deletelearner.go   # exported CLI wrappers
│   │   └── *_test.go           # all integration tests, package httpapi
│   └── testutil/
│       ├── db.go               # RunMain, Pool, FreshDB
│       └── cohort.go           # Cohort, LoadCohort, MS
└── db/                         # unchanged (migrations, queries, sqlc)
```

`internal/httpapi` is the only package with a `TestMain`; it boots one
`postgres:17-alpine` testcontainer for the whole suite (unchanged from today).

## Package responsibilities and exported surface

| Package | Owns | Exported |
| --- | --- | --- |
| `internal/config` | env parsing | `Config` (exported fields), `Load() Config` |
| `internal/migrate` | goose provider over `db.Migrations` | `Up(ctx, url) error`, `Provider(sqlDB, withLock) (*goose.Provider, error)` |
| `internal/metrics` | pure report math (`measure`, `verdict`, `flagRows`, `reconcile`, `posthogDoneRows`, `payerFigures`, date helpers) | `Event`, `Row`, `LearnerResult`, `SourceResult`, `Flags`, `Difference`, `PayerRow`, `PayerResult`; `DateOf`, `AddDays`, `PosthogDoneRows`, `Measure`, `Verdict`, `FlagRows`, `Reconcile`, `PayerFigures` |
| `internal/posthog` | PostHog private API | `Client`, `New(Config) *Client`, `ErrUnconfigured`; `(*Client).QueryAll`, `DeletePending` |
| `internal/supabase` | Supabase admin REST | `Admin`, `New(baseURL, secretKey, *http.Client) *Admin`; `(*Admin).DeleteUser` |
| `internal/push` | Expo push transport | `Sender`, `Message`, `Ticket`, `ExpoSender`, `OffSender`, `ExpoURL`, `New(Config) Sender` |
| `internal/httpapi` | HTTP surface + server logic + founder CLI | `Server`, `New(ctx, pool, Config) (*Server, error)`, `(*Server).Routes() http.Handler`, `(*Server).DeleteLearner(ctx, pgtype.UUID) error`, `Report(ctx, Config, []string) error`, `Exclude(ctx, Config, []string) error`, `DeleteLearner(ctx, Config, []string) error` |
| `internal/testutil` | test bootstrap | `RunMain(*testing.M) int`, `Pool *pgxpool.Pool`, `FreshDB(t, name) string`, `Cohort`, `LoadCohort(t, name) Cohort`, `MS(int64) time.Time` |
| `cmd/api` | wiring/dispatch | `main` |

`writeJSON`/`writeError`, `parseUUID`, `day`, `ms`, `text`, `streakOf`, `authed`,
`versionOK`, `cancelOthers`, `stillUseful`, `updateSend`, `exclusionKind`,
`learnerByEmail`, `runReport`, `runExclude`, `runDeleteLearner` and the `wire*`
and `sync*` types stay unexported inside `httpapi`.

## Import graph (acyclic)

```text
cmd/api → config, migrate, httpapi
httpapi → config, metrics, posthog, supabase, push, store(db/sqlc)
posthog → config, store        push → config
supabase → (net/http)          migrate → db        metrics → (stdlib only)
testutil → migrate, testcontainers               (only linked into test binaries)
```

`internal/testutil` deliberately does **not** import `push`/`posthog`/`supabase`:
the HTTP fakes (`FakeSupabase`, `FakePostHog`, `FakeExpo`) stay in `httpapi`'s
test files. Otherwise a `push` unit test importing `testutil` would form a cycle
(`push → testutil → push`).

## Renames (mechanical, behaviour-preserving)

- `package main` → per-package names; `config`/`loadConfig` → `config.Config`/`config.Load`.
- `posthogAPI`→`posthog.Client`, `newPosthogAPI`→`posthog.New`,
  `errPosthogUnconfigured`→`posthog.ErrUnconfigured`, `deletePending`→`Client.DeletePending`,
  `queryAll`→`Client.QueryAll`.
- `supabaseAdmin`→`supabase.Admin`, `deleteUser`→`Admin.DeleteUser`.
- `pushSender`→`push.Sender`, `pushMessage`→`push.Message`, `pushTicket`→`push.Ticket`,
  `expoSender`→`push.ExpoSender`, `offSender`→`push.OffSender`, `newPushSender`→`push.New`,
  `expoPushURL`→`push.ExpoURL`.
- `server`→`httpapi.Server`, `newServer`→`httpapi.New`, `routes`→`Routes`,
  `deleteLearner`→`DeleteLearner`; `report`/`exclude`/`deleteLearnerCmd`→`Report`/`Exclude`/`DeleteLearner`.
- metrics types/funcs exported as in the table.

## Data model

None. No SQL, no migration, no `sqlc.yaml`, no `db/` change.

## API contracts

Unchanged. The route table in `api/handlers.go` `routes()` moves verbatim:

```
GET    /healthz
PUT    /v1/me
POST   /v1/sync
GET    /v1/me/export
DELETE /v1/me/data
DELETE /v1/me
POST   /v1/install/sync
POST   /v1/beta/signup
GET    /v1/content/manifest
GET    /v1/content/{bank_version}/tracks/{slug}
```

Status codes, error codes (`bad_request`, `server_error`, `too_large`,
`unauthenticated`, `account_gone`, `app_too_old`, …), the `X-App-Version` /
`X-Platform` headers and CORS behaviour are unchanged; the contract docs under
`specs/1-mvp/*/contracts/` remain the source of truth (AC-6).

## Screens touched

None (server-only refactor; mobile/web callers and `packages/core` untouched).

## Test strategy

- **One integration package.** All current `*_test.go` that use `testPool`/fakes
  move to `internal/httpapi` as `package httpapi`. They stay white-box because they
  set unexported fields — `install_test.go:395` and `sync_test.go:424` set `s.now`,
  `push_test.go:75` sets `s.push` to a `push.ExpoSender`, `delete_learner_test.go:40`
  calls `runDeleteLearner(ctx, s, …)`. A single `TestMain` keeps one container.
- **Pure tests move with their code.** `streak_test.go` → `internal/httpapi`
  (pure, no DB). `metrics_test.go` → `internal/metrics` (`package metrics`), using
  exported names and `testutil.LoadCohort`/`testutil.MS`.
- **Shared fixtures.** `cohortFixture`/`loadCohort`/`msTime` and the testcontainer
  bootstrap move to `internal/testutil`; both `metrics` and `httpapi` tests import it.
- **Fakes stay in `httpapi` tests.** `fakeSupabase` (helpers_test.go),
  `fakePostHog` (posthog_fake_test.go), `fakeExpo` (push_test.go) and the request
  helpers (`call`, `signUp`, `countRows`, `newID`, `response`, `reqOpt`) move to
  `internal/httpapi`.
- **No test deleted.** `TestPushOffSender` (`newPushSender`→`push.New`, `offSender`→
  `push.OffSender`, `expoPushURL`→`push.ExpoURL`) moves to `internal/push/push_test.go`
  (package `push`, no DB); the HTTP behaviour of `expoSender` stays covered by `TestPush`.

## Risks and mitigations

- **Bulk test move is the main risk** (spec risk). Mitigation: move package files
  first, keep tests compiling package by package, run `go build`/`go vet` before
  touching tests, then move each test file and its helpers in one step.
- **Export creep.** Every new export exists for a caller or a white-box test; the
  table above is the contract. No setter/DI hooks are added for tests (`now`/`push`
  stay settable because the tests share the package).
- **`package main` must be unique.** Verified: today `api/main.go` is the only
  `package main` (`rg -l '^package main' api/*.go` → `api/main.go`); after the move
  `cmd/api/main.go` is the only one.
- **tzdata.** `_ "time/tzdata"` stays in `internal/metrics` and is added to
  `cmd/api/main.go`, so `streakOf`/`stillUseful` keep working on a bare image
  independent of the host's zoneinfo.
- **Import cycle.** Avoided by keeping the HTTP fakes out of `testutil` (above).

## Verification (run after the move, before the feature is called done)

- `go build ./...`, `go vet ./...`, `make lint` → 0 issues, `make fmt` clean.
- `make test-go` and `go test -race ./...` green; `make test-js` unaffected.
- `rg '^package main' api/**/*.go` → only `api/cmd/api/main.go`.
- `git diff --stat` shows moves/renames only; no line of route/JSON/SQL logic changed.
- `api/README.md`, `CONTRIBUTING.md` layout text updated to the new tree.

## Out of scope

- Extracting `internal/commands`, black-box tests, or a `store` wrapper (follow-up).
- Any change to `db/`, contracts, deploy, or the Docker/CI setup.
