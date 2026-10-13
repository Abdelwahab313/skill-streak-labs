# Tasks: API package layout (`cmd/` + `internal/`)

**Status:** complete · **Stage:** 1-mvp · **Spec:** `spec.md` · **Plan:** `plan.md`

Convention: tick a box only after its verification passes. Tasks 3–6 keep
production code compiling (`go build ./...`); tests are expected to be red until
task 7 moves them, which is the only task that turns `go vet ./...` green.

## 1. Align the spec tree with the plan (docs only)

- [x] Edit `spec.md` "Goal" tree: drop `internal/store`, add
  `internal/migrate` and `internal/testutil`, keep the founder commands under
  `internal/httpapi`. No correction trail.
- [x] Verify: `spec.md` tree == `plan.md` "Target layout".

## 2. `internal/config`

- [x] Create `internal/config/config.go` with `Config` and `Load` (moved from
  `main.go`, fields unchanged, `time.Duration`/trimming preserved).
- [x] Point the still-`package main` files at `config.Config`/`config.Load`
  temporarily only if needed; otherwise defer to task 6.
- [x] Verify: `go build ./...` for the new package (`go build ./internal/config`).

## 3. Leaf packages: `migrate`, `posthog`, `supabase`, `push`

- [x] `internal/migrate`: `Provider(sqlDB, withLock)`, `Up(ctx, url)` (moved from
  `main.go`).
- [x] `internal/posthog`: `Client`, `New`, `ErrUnconfigured`, `(*Client).QueryAll`,
  `DeletePending` (from `posthog.go`).
- [x] `internal/supabase`: `Admin`, `New`, `(*Admin).DeleteUser` (from `supabase.go`).
- [x] `internal/push`: `Sender`, `Message`, `Ticket`, `ExpoSender` (exported
  `URL`/`Token`/`Client`), `OffSender`, `New`, `ExpoURL` (client half of `push.go`).
- [x] Verify: `go build ./internal/...`.

## 4. `internal/metrics` (pure)

- [x] Move `metrics.go`; export `Event`, `Row`, `LearnerResult`, `SourceResult`,
  `Flags`, `Difference`, `PayerRow`, `PayerResult` and `DateOf`, `AddDays`,
  `PosthogDoneRows`, `Measure`, `Verdict`, `FlagRows`, `Reconcile`, `PayerFigures`.
- [x] Keep `lower`/`yesNo`/`doneNot` unexported; keep `_ "time/tzdata"`.
- [x] Verify: `go build ./internal/metrics`.

## 5. `internal/httpapi` production code

- [x] Move `handlers.go` `auth.go` `cors.go` `install.go` `content.go` `beta.go`
  `streak.go` `report.go` `exclude.go` `delete_learner.go`; rename `server`→`Server`,
  `newServer`→`New`, `routes`→`Routes`, `deleteLearner`→`DeleteLearner`,
  `report`→`Report`, `exclude`→`Exclude`, `deleteLearnerCmd`→`DeleteLearner`.
- [x] Update all references to `config.Config`, `metrics.*`, `posthog.Client`,
  `supabase.Admin`, `push.Sender`.
- [x] Verify: `go build ./internal/httpapi`.

## 6. `cmd/api`

- [x] Create `cmd/api/main.go` (package `main`): `config.Load`, signal ctx,
  dispatch to `migrate.Up`, `httpapi.Report/Exclude/DeleteLearner`; `serve` builds
  `httpapi.New(...).Routes()` + `http.Server` (timeouts unchanged); add
  `_ "time/tzdata"`.
- [x] Delete the old `api/main.go` (and other now-empty `package main` files).
- [x] Verify: `go build ./...` green; `rg -n '^package main' api` → only
  `api/cmd/api/main.go`.

## 7. `internal/testutil` and test moves

- [x] `internal/testutil`: `RunMain`, `Pool`, `FreshDB` (from `main_test.go`);
  `Cohort`/`LoadCohort`/`MS` (from `metrics_test.go`), reading `../../testdata`.
- [x] Move all integration tests + helpers (helpers, export, sync, me, delete,
  install, content, beta, auth, cors, push `TestPush`, report, delete_learner,
  exclude, migrations, posthog_fake, streak) into `internal/httpapi` as
  `package httpapi`; `TestMain` calls `testutil.RunMain`.
- [x] Move pure tests: `metrics_test.go`→`internal/metrics` (`package metrics`,
  fixture helpers as free funcs over `testutil.Cohort`); `TestPushOffSender`→
  `internal/push/push_test.go`.
- [x] Fix `testdata` paths to `../../testdata` and delete the old `api/*_test.go`.
- [x] Verify: `go vet ./...`, `go test ./...` green; no test deleted (count tests
  before/after).

## 8. Docs and housekeeping

- [x] Update the layout section of `api/README.md` and the `CONTRIBUTING.md`
  command list if needed.
- [x] Verify: `make fmt lint` → 0 issues; `rg -n '^package main' api` → one file.

## 9. Final verification against the spec acceptance criteria

- [x] `make build vet lint test` green; `go test -race ./...` green; `make test-js`
  unaffected.
- [x] AC-1…AC-7 walked: one `package main`; `httpapi.New`/`Routes` exported surface
  minimal; pure logic DB-free and tested; clients in own packages; tests moved,
  none deleted; HTTP contract (route table, codes, headers) unchanged; `db/`
  untouched. Record the result.

## Results

- 2026-10-13: `go build ./...`, `go vet ./...`, `golangci-lint run` (0 issues),
  `go test ./...` and `go test -race ./...` all green. `rg -n '^package main' api`
  → only `api/cmd/api/main.go`. `cmd/api` is the sole `package main`; the binary
  prints the CLI usage and dispatches `serve|migrate|report|exclude|delete-learner`.
- 34 test funcs live under `internal/` (`git status` shows every old `api/*_test.go`
  as a rename, none deleted).
- Build/reload/CI references point at `./cmd/api`: `Makefile` (`build`, `run`),
  `api/Dockerfile`, `api/.air.toml`. `api/README.md` run steps and layout updated.
- Deviation from plan: `internal/testutil` imports `internal/metrics`, which forces
  `internal/metrics/metrics_test.go` to be `package metrics_test` (external) to
  avoid an import cycle. `TestPushOffSender` moved to `internal/push/push_test.go`;
  `TestPush` stays in `internal/httpapi` with its fakes.
