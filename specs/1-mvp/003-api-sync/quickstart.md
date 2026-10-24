# Quickstart: validating API and Sync

## Prerequisites

- Everything in [001 quickstart](../001-daily-loop/quickstart.md#prerequisites)
- Go 1.27, Docker, `sqlc` and `goose` CLIs
- A Supabase dev project (Free) and, for social sign-in, Google Cloud OAuth
  clients; Apple sign-in needs an Apple Developer account and an iOS build

## 1. Local database and API

```bash
make db-up                              # ss-pg from api/docker-compose.yml, volume ss-pgdata
export DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres
export MIGRATE_DATABASE_URL=$DATABASE_URL
export SUPABASE_URL=https://<dev-ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_… MIN_APP_VERSION=1.0.0 PORT=8080
(cd api && sqlc generate && go run ./cmd/api migrate && go run ./cmd/api serve)
curl -s localhost:8080/healthz          # 200
```

API tests start their own Postgres with testcontainers. With OrbStack, testcontainers ignores the Docker context, so set the socket first:

```bash
export DOCKER_HOST=unix://$HOME/.orbstack/run/docker.sock
go -C api test -race ./...
```

## 2. Supabase dev project (once)

1. Auth → signing keys: switch to asymmetric keys; confirm
   `curl $SUPABASE_URL/auth/v1/.well-known/jwks.json` lists a key.
2. Auth → email template: use `{{ .Token }}` so emails carry a 6-digit code.
3. Enable Google (and Apple) providers with the client ids.
4. `SELECT version()` in the SQL editor: note the Postgres major (expected 17).
5. Point `DATABASE_URL` at the project once (session pooler or direct), run
   `go run . migrate`, and check that the generated API cannot read a table:
   `curl "$SUPABASE_URL/rest/v1/review?select=id" -H "apikey: <publishable key>"`
   returns no rows.

## 3. App

```bash
export EXPO_PUBLIC_SUPABASE_URL=$SUPABASE_URL EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
export EXPO_PUBLIC_API_URL=http://10.0.2.2:8080 EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=…
pnpm --filter mobile exec expo run:android   # dev build; Expo Go cannot load Google sign-in
```

## Scenarios

| # | Proves | How | Expected |
| --- | --- | --- | --- |
| 1 | Automated suites | `pnpm -r test` and `(cd api && go test ./...)` | All pass, including SC-001, SC-002, SC-005, SC-006, SC-007 cases |
| 2 | US1 | Fresh install, airplane on, onboarding + one session; airplane off; sign in by email code from the prompt | Prompt appears after Done, `not now` works; after sign-in `psql` shows 12 reviews, 1 done session, the onboarding track events, for the learner |
| 3 | FR-002 once a day | Dismiss the prompt, finish tomorrow's session (move emulator clock) | Prompt shows again once that day, never during onboarding |
| 4 | US2 / SC-004 | Signed in, airplane on, finish a session, kill app, airplane off, reopen | Rows on server within 60 s; re-run the batch by clearing `synced` in the device DB and reopening: server counts unchanged |
| 5 | SC-003 | 20 answers online vs 20 offline, read `verdict_ms` from `adb logcat` | Medians within 50 ms |
| 6 | US3 | Second emulator or wipe app data; tap `have an account? sign in` on onboarding | Tracks, goals, done days restored; next session matches the first device's |
| 7 | FR-012 | Onboard offline with different tracks, then sign in to the account from 6 | KeepWhich shows both summaries; each choice does only what it says |
| 8 | US4 sign-out | Profile → account → sign out | Local data kept, daily loop unchanged; sign back in continues without KeepWhich |
| 9 | US4 delete | Profile → account → delete, confirm | App back at onboarding; `psql` finds no rows for the id; signing in with the same email creates a new, empty learner |
| 10 | Kill-safety regression | `maestro test apps/mobile/e2e/kill-mid-session.yaml` | Passes as in 001 |
