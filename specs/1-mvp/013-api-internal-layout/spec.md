# Spec: API package layout (`cmd/` + `internal/`)

**Status:** draft, awaiting approval · **Stage:** 1-mvp · **Owner:** abdelwahab

## Why

The Go API is one flat `package main` (15 files, ~7k LOC; 19 test files). It
works and the constitution's "Thin Go API" principle (no service layer) is the
reason it started that way. Past this size the flat package makes the service
harder to navigate and review: handler wiring, HTTP middleware, external
clients, pure report math and CLI-only commands all share one namespace, and
nothing marks what is internal to the service.

This spec defines the layout change only. It must not change behaviour, the
HTTP contract, the database schema, or the module's dependencies.

## Goal

Introduce the conventional Go boundaries for a service of this size:

```text
api/
├── cmd/api/main.go          # the only package main: CLI verbs and wiring
├── internal/
│   ├── config/              # env config
│   ├── migrate/             # goose migration runner
│   ├── httpapi/             # server, routes, middleware, handlers, founder CLI
│   │   ├── auth.go  cors.go  handlers.go  install.go  content.go
│   │   ├── beta.go  push.go  streak.go  report.go  exclude.go  deletelearner.go
│   │   └── *_test.go
│   ├── metrics/             # pure checkpoint report math
│   ├── posthog/  supabase/  push/   # external clients
│   └── testutil/            # test bootstrap + fixtures (test binaries only)
└── db/                      # migrations, queries, sqlc (unchanged)
```

`db/sqlc` is the store; there is no separate `internal/store` layer (a
pass-through wrapper would contradict the "Thin Go API" principle).

`internal/` is not importable from outside the module, which is exactly the
boundary wanted once the repository is public.

## Prior art

This matches the layout the widely used
[go-blueprint](https://github.com/melkeydev/go-blueprint) template generates:
`cmd/api/main.go` for the entrypoint and `internal/server` (`server.go` +
`routes.go`) for the HTTP surface. We keep our stdlib `net/http` + `sqlc`
choice and do not adopt its `database.Service` abstraction, which would
contradict the "Thin Go API" principle.

## Non-goals

- No service/repository layer beyond what exists (constitution, principle II).
- No change to HTTP routes, status codes, JSON shapes or headers.
- No change to SQL, migrations or `db/sqlc`.
- No new third-party dependencies.
- No renaming of the wire fields (`wireReview`, etc.).

## User story

As a reviewer of the public repository, I can open `api/` and immediately tell
the entrypoint, the HTTP surface, the external integrations and the pure logic
apart, and I cannot accidentally import server internals from elsewhere.

## Acceptance criteria

- **AC-1** `cmd/api` is the only `package main`; it contains wiring and the CLI
  verbs (`serve`, `migrate`, `report`, `exclude`, `delete-learner`) and no
  business logic.
- **AC-2** HTTP handlers, routing and middleware live under
  `internal/httpapi` behind an exported constructor; the exported surface is
  minimal (a server type plus `Routes`/`Handler`).
- **AC-3** Pure logic (streak computation, report metrics) lives in
  `internal/...` packages with no I/O, testable without a database.
- **AC-4** External clients (PostHog, Supabase admin, Expo push) live in their
  own `internal/...` packages, each behind the interface the server consumes.
- **AC-5** Existing tests move with their package; no behavioural test is
  deleted. The full suite passes: `go build ./...`, `go vet ./...`,
  `golangci-lint run`, `go test ./...`.
- **AC-6** The HTTP contract is unchanged: the route table, request/response
  shapes and error codes in `specs/1-mvp/*/contracts/*.md` still hold.
- **AC-7** `db/` stays where it is and keeps its generated `sqlc` output
  committed.

## Risks

- The current tests are `package main` and reach into unexported helpers. The
  refactor must move test helpers (`helpers_test.go`, `main_test.go`) with the
  code and preserve their coverage; this is the bulk of the work and the main
  source of risk.
- `internal` package boundaries can drift into over-abstraction; each package
  must justify its existence and avoid pass-through wrappers.

## Verification

- `make vet lint test` is green; `go test -race ./...` passes in CI.
- `git grep` shows no `package main` outside `cmd/api`.
- `git grep` shows no import of `skillstreak/api/internal/...` from another
  module (the module boundary already enforces this at compile time).
- Spot-check the contract tests (`api/*_test.go` moved) still assert the same
  routes and status codes.

## Resolved in `plan.md`

- Package names are `httpapi` and `metrics`.
- The founder-run commands stay in one binary and live in `internal/httpapi`,
  exported for `cmd/api` to dispatch; extracting `internal/commands` is a
  follow-up once their tests are black-box.
- `internal/migrate` and `internal/testutil` are added; `internal/store` is not.
