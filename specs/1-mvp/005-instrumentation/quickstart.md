# Quickstart: validating Instrumentation

## Prerequisites

- Everything in the [003 quickstart](../003-api-sync/quickstart.md#prerequisites)
- Docker (OrbStack): `export DOCKER_HOST=unix://$HOME/.orbstack/run/docker.sock`
- Steps 1–4 need no PostHog or Supabase account. Step 5 needs a PostHog
  Cloud EU project and a personal API key (user-owned).

## 1. Automated suites (no accounts)

```bash
pnpm --filter core exec tsx scripts/cohort.ts     # writes api/testdata/cohort-{60,55}.json
go -C api test -race ./...                        # metrics (pure), install, delete, report (Docker Postgres + fake PostHog)
pnpm --filter mobile test                         # jest: analytics mock rules, sync, migrations, account
```

Expected: all pass, including every SC except SC-009 (plan.md "Verification").

## 2. Local API and install-only records

```bash
make db-up                                        # ss-pg from api/docker-compose.yml
export DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres MIGRATE_DATABASE_URL=$DATABASE_URL
export SUPABASE_URL=https://<dev-ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_… MIN_APP_VERSION=1.0.0 PORT=8080
(cd api && sqlc generate && go run ./cmd/api migrate && go run ./cmd/api serve)
curl -s -X POST localhost:8080/v1/install/sync -H 'X-App-Version: 1.0.0' -H 'X-Platform: android' \
  -d '{"install_id":"6f1c0b5e-2d7a-4c1e-9b0a-3f4e5d6c7b8a","days":[{"local_day":"2026-12-21","done_at":1797840000000,"time_zone":"Europe/Berlin"}],"signals":[]}'
psql "$DATABASE_URL" -c 'SELECT * FROM install_day_done'   # one row; re-running the curl leaves one row
```

`SUPABASE_URL` is only read for JWKS at start. `POSTHOG_*` unset means
deletions stay pending, which is fine locally.

Exclusion list (FR-009), a table edited only by the founder-run command:

```bash
go -C api run . exclude add Founder@Example.com --note founder   # stored as founder@example.com, kind email
go -C api run . exclude add 6f1c0b5e-2d7a-4c1e-9b0a-3f4e5d6c7b8a    # kind install
go -C api run . exclude list
go -C api run . exclude remove founder@example.com
```

## 3. Report on the fixture (no accounts)

`api/report_test.go` loads the fixture into its own Docker Postgres and runs
the report against a fake PostHog. To read the rendered text, run
`go -C api test -run TestReportCohort60 -v`; the test logs the output it
compares with the golden file.

## 4. App on the AVD

```bash
pnpm --filter mobile exec npx expo install posthog-react-native expo-file-system
pnpm --filter mobile exec expo run:android     # rebuild: expo-file-system is native
```

With `EXPO_PUBLIC_POSTHOG_KEY` unset, the client is disabled and nothing
leaves the device. Development builds only ever get the **dev** project's
token (`export EXPO_PUBLIC_POSTHOG_KEY=phc_<dev>` before `expo run:android`).
The **beta** token belongs to the beta build environment (009) and never goes
in the founder's shell for a dev build. Then:

| # | Proves | How | Expected |
| --- | --- | --- | --- |
| 1 | FR-003 unsigned | Fresh install, never sign in, finish a session | `install_day_done` has one row for the install id (`adb` → `kv.install_id`) |
| 2 | FR-003 offline | Airplane on, finish sessions on 2 emulator days, airplane off | Both rows arrive within 60 s of reopening |
| 3 | SC-009 | 20 answers airplane on vs off, `verdict_ms` from `adb logcat` | Medians within 50 ms |
| 4 | FR-028 | Sign in, delete the account from Account | App back at onboarding; `install.erased_at` set; install records gone |
| 5 | Kill safety | `maestro test apps/mobile/e2e/kill-mid-session.yaml` | Passes as in 001 |

## 5. Live PostHog check (user-owned, needs the PostHog projects)

Run against the **dev** project: a dev build with `EXPO_PUBLIC_POSTHOG_KEY` set
to the dev token, and the local API and report with `POSTHOG_PROJECT_ID` set
to the dev project id. The beta project is never used for these checks, so it
holds no test persons. Repeat check 4 on the beta project's settings page only.

| # | Checks an assumption | How | Expected |
| --- | --- | --- | --- |
| 1 | Distinct id and person | Finish a session; in PostHog, open the person for the install id | Person exists (`personProfiles: 'always'`); one `daily_session_done` with `local_day`, `done_at`, `time_zone`; no `$device_name`, `$locale`, `$app_version` |
| 2 | Query API shape and paging | `go -C api run . report --launch <today>` | Report runs; the PostHog column shows the day; the response has `results` |
| 3 | `bulk_delete` JSON body, `persons_found` | Delete the account in the app | API log shows 202 with `persons_found: 1`; `install.posthog_deleted_at` set; `GET …/persons/deletion_status` lists it |
| 4 | IP discard | Project settings → discard client IP on; capture one event | The event's `$ip` is empty |
| 5 | Flush before delete | Finish a session offline, go online and delete the account at once | After the deletion job runs, no event for the install remains |
