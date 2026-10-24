# SkillStreak API

Thin Go service over Postgres: auth, review-log sync, the authoritative streak
and timezone, push scheduling, content delivery, and the founder-run report and
admin commands. It never schedules reviews — FSRS lives only in the shared
TypeScript `core` package on the client.

- stdlib `net/http` with method-pattern routing (Go 1.22+)
- `pgx/v5` + `sqlc` (no ORM, no service layer)
- goose migrations, embedded in the binary
- Supabase JWTs verified against the project JWKS

See `specs/1-mvp/003-api-sync/contracts/api.md` for the HTTP contract and
`../CONTEXT.md` for the domain terms.

## Requirements

- Go 1.27
- Docker (tests start `postgres:17-alpine` via testcontainers)
- `sqlc` only when regenerating queries

## Run

```sh
go build -o api ./cmd/api
./api migrate              # apply migrations (MIGRATE_DATABASE_URL)
./api serve                # HTTP server on :PORT (default 8080)
```

`serve` refuses to start while migrations are pending.

## Local development

Copy `.env.example` to `.env` and fill it in, then start a Postgres container
and run the API:

```sh
make db-up                  # ss-pg, run from the repo root
cp .env.example .env
./api migrate
./api serve
```

Live reload while editing:

```sh
go install github.com/air-verse/air@latest
air                         # or: make watch
```

### Container image

`Dockerfile` builds a static binary into a distroless image. The binary
embeds migrations and timezone data, so the image needs nothing else.

```sh
docker build -t skillstreak-api .
docker run --rm -p 8080:8080 --env-file .env skillstreak-api serve
```


## Commands

| Command | Purpose |
| --- | --- |
| `api serve` | run the HTTP server |
| `api migrate` | apply goose migrations |
| `api report --launch YYYY-MM-DD [--as-of YYYY-MM-DD]` | checkpoint report (founder-run) |
| `api exclude add\|remove\|list` | exclusion list (founder-run) |
| `api delete-learner <email> [--dry-run]` | erasure for email requests (founder-run) |

## Configuration

All configuration is environment variables.

| Variable | Required | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | yes | app pool (direct or session pooler, never port 6543) |
| `MIGRATE_DATABASE_URL` | no | defaults to `DATABASE_URL` |
| `SUPABASE_URL` | yes | project URL; JWKS and admin endpoints hang off it |
| `SUPABASE_SECRET_KEY` | for delete | Supabase admin key |
| `MIN_APP_VERSION` | no | clients older than this get `426` |
| `MIN_WEB_VERSION` | no | as above, for `X-Platform: web` |
| `PORT` | no | defaults to `8080` |
| `SITE_URL` | yes | static-site origin; beta form redirects here |
| `WEB_ORIGIN` | no | web client origin for CORS; empty disables CORS |
| `PUSH_PROVIDER` | no | `expo` (default) or `off` |
| `EXPO_ACCESS_TOKEN` | no | Expo push access token |
| `POSTHOG_HOST` | for report | PostHog API host |
| `POSTHOG_PROJECT_ID` | for report | PostHog project id |
| `POSTHOG_PERSONAL_API_KEY` | for report | PostHog personal API key |

PostHog is all-three-or-none; unset means person deletion stays pending and
`api report` refuses to run.

## Routes

| Method + path | Auth | Purpose |
| --- | --- | --- |
| `GET /healthz` | no | `SELECT 1` readiness |
| `PUT /v1/me` | yes | create learner, link install |
| `POST /v1/sync` | yes | upload reviews, sessions, events |
| `GET /v1/me/export` | yes | export all learner rows |
| `DELETE /v1/me/data` | yes | delete learner data, keep account |
| `DELETE /v1/me` | yes | delete account and rows |
| `POST /v1/install/sync` | no | install-only records, no sign-in |
| `POST /v1/beta/signup` | no | beta email form (browser) |
| `GET /v1/content/manifest` | no | content bundle manifest |
| `GET /v1/content/{bank_version}/tracks/{slug}` | no | content bundle |

## Layout

```text
api/
├── cmd/api/main.go    entrypoint, CLI verbs
├── internal/
│   ├── httpapi/       routes and handlers (auth, handlers, install, content,
│   │                  push, beta, report, exclude, delete-learner, cors)
│   ├── config/        environment configuration
│   ├── migrate/       goose runner over the embedded migrations
│   ├── metrics/       pure report math
│   ├── posthog/       PostHog private API client
│   ├── push/          Expo push (silent cancel)
│   ├── supabase/      Supabase admin delete
│   └── testutil/      test bootstrap and shared fixtures
├── db/                embed.go, migrations/, queries/, sqlc/ (generated)
└── testdata/          shared fixtures and golden files
```

`cmd/api` is the only `package main`. The service is deliberately thin
(constitution, principle II), so there is no service layer to split out.
`db/sqlc` is generated from `db/queries`; never edit it by hand.

## Database changes

1. Edit or add `db/queries/*.sql` (and a goose migration if the schema changes).
2. `sqlc generate -f sqlc.yaml`.
3. Commit both the query and the regenerated `db/sqlc/*.go`.

## Tests

```sh
go test ./...
```

The suite starts one Postgres 17 container for the whole run; individual tests
create their own database. Docker must be running.
