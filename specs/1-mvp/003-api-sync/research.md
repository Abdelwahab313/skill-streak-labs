# Research: Supabase vs self-hosted Postgres and auth

**Date**: 2026-09-27 · **Feeds**: early decision in `specs/1-mvp/stage.md:152-153`
("decided before 003's `plan.md`, because it blocks 003, 004 and 005").

Status tags: **V** = verified (source and date given), **A** = assumed.
All web sources were fetched on 2026-09-27 unless another date is stated.

## Constraints this decision must respect

| Constraint | Source |
| --- | --- |
| Go API (`pgx` + `sqlc`) on Postgres owns auth, review-log sync, authoritative streak and timezone, push scheduling | V: `specs/1-mvp/stage.md:32-33`, `docs/idea.md:105-107` |
| FSRS runs only in the TS `core` package; the server never reschedules | V: `docs/idea.md:107`, `specs/1-mvp/001-daily-loop/plan.md:62` |
| The app works fully offline; SQLite on the device | V: `specs/1-mvp/001-daily-loop/plan.md:38,51` |
| Beta cohort is uncapped, minimum 50 learners; plan for up to 500 | V: `docs/adr/0008-uncapped-cohort-fixed-checkpoint.md`; 500 upper bound from the task brief |
| Beta launch by 2026-12-20, solo builder | V: `docs/adr/0004-mvp-build-timebox.md` |
| Optional work email at signup; only the domain is stored | V: `specs/1-mvp/stage.md:38` |
| No web target for the loop, so auth runs in the Expo app only | V: `specs/1-mvp/stage.md:48` |

## 1. Cost at 50, 200 and 500 users

### Load estimate (A)

12 reviews per learner per day (`001 plan.md:9`) at about 250 bytes per
review-log row with its index gives 500 × 12 × 250 B ≈ 1.5 MB/day, or about
0.55 GB/year at 500 daily-active learners. A second derivation: 50 learners
over the 30-day checkpoint is 50 × 30 × 12 = 18,000 rows, or about 4.5 MB.
Both results are far below every plan's storage and egress limits, except that
500 learners reach Supabase Free's 500 MB cap in about 11 months. The row size
is **A**; measure it in 003.

MAU is not a cost driver for any option: 500 users is below 1% of every free
MAU allowance listed below.

### Supabase

| Item | Value | Status |
| --- | --- | --- |
| Free: MAU / DB size / egress / projects | 50,000 / 500 MB / 5 GB / 2 active | V: https://supabase.com/pricing |
| Free: pausing | "Free projects are paused after 1 week of inactivity"; must be restored manually | V two sources: https://supabase.com/pricing and https://supabase.com/docs/guides/platform/free-project-pausing (via search summary) |
| Free: backups | none | **Single-sourced** (third-party blog, simplebackups.com); A |
| Pro base | $25/month, includes $10/month compute credit | V: https://supabase.com/pricing |
| Micro compute | ~$10/month, 1 GB RAM, 60 direct connections, 200 pooler clients, so the credit covers it | V: https://supabase.com/docs/guides/platform/compute-and-disk |
| Pro includes | 100,000 MAU, 8 GB disk, 250 GB egress, daily backups kept 7 days | V: https://supabase.com/pricing |
| Pro overage | $0.00325/MAU, $0.125/GB disk, $0.09/GB egress; PITR $100/month per 7 days | V: https://supabase.com/pricing |

**Supabase at 50 / 200 / 500 learners: $0 on Free or $25 on Pro, at all three
sizes.** Two derivations agree: the Pro base price plus Micro compute ($25 +
$10 − $10 credit = $25), and every usage figure above is inside the Pro
allowance. On Free, daily syncs from active learners probably count as
activity (**A**), but Free has no backups, so a beta cohort on Free is one bad
migration away from losing the kill-limit data.

### Self-hosted Postgres (Neon as the representative managed option)

| Item | Value | Status |
| --- | --- | --- |
| Free | 100 CU-hours/project, 0.5 GB/project, 5 GB egress, scale-to-zero after 5 min (cannot be disabled), 6 h restore window | V: https://neon.com/pricing |
| Launch (pay as you go, no minimum) | $0.106/CU-hour, $0.35/GB-month storage, 500 GB egress, snapshots $0.09/GB-month | V: https://neon.com/pricing |
| Neon Auth (managed Better Auth 1.4.18) | Included on all plans: Free up to 60,000 MAU, Launch up to 1M; data in `neon_auth` schema; AWS regions only | V: https://neon.com/docs/auth/overview |
| Smallest compute is 0.25 CU | — | A |

Cost: if the compute stayed awake all month at 0.25 CU, that is
0.25 × 730 h × $0.106 ≈ $19.3/month. Free's 100 CU-hours equal 400 hours at
0.25 CU, or about 16.7 always-on days. With scale-to-zero and bursty mobile
syncs, the real awake time is unknown (**A**). Estimate: **$0 at 50 learners,
about $5–20 at 200–500**, which is roughly the same as Supabase Pro. The awake
time is a guess, so this range is **A**.

A VPS running Postgres yourself (Hetzner and similar) costs a few €/month
(**A**: the Hetzner page returned no prices when fetched). It buys that low
price with the ops work in section 4.

### Costs common to both options

- **Go API host.** This is needed with either option and cancels out of the
  comparison. The Fly.io docs page was summarized as $0.54/month for
  shared-cpu-1x with 256 MB, which looks implausibly low; **unverified**.
  Re-check it when 003 picks the host.
- **Transactional email for OTP.** This is required with either option.
  Supabase's built-in SMTP sends "2 messages per hour", only to team members,
  "best-effort only" (V: https://supabase.com/docs/guides/auth/auth-smtp). So a
  custom SMTP provider is needed either way, and its free tier is probably
  enough for 500 users (**A**).

## 2. Auth providers for the Expo app

**Does the App Store force Sign in with Apple?** Only if we offer a
third-party or social login. Guideline 4.8 requires "another login service"
with privacy features. Sign in with Apple meets them, but that option is not
required if "your app exclusively uses your company's own account setup and
sign-in systems" (V: https://developer.apple.com/app-store/review/guidelines/
4.8). **Email OTP alone needs no Apple button. Adding Google means adding
Apple.**

| Provider | Supabase | Self-hosted |
| --- | --- | --- |
| Email OTP / magic link | `signInWithOtp`, 6-digit code when the template uses `{{ .Token }}`, 1 request per 60 s (V: https://supabase.com/docs/guides/auth/auth-email-passwordless) | Build it: code generation, hashing, expiry, rate limit, email send, session issue (A: about 2–4 days solo) — or use Neon Auth/Better Auth (email OTP support **A**, not shown on the fetched page) |
| Apple | Native: `expo-apple-authentication` identity token → `signInWithIdToken`. The 6-month secret rotation applies only to the OAuth flow, not native-only (V: https://supabase.com/docs/guides/auth/social-login/auth-apple) | Verify Apple's identity token against Apple's JWKS in Go, then issue our own session (A) |
| Google | `@react-native-google-signin/google-signin` ID token → `signInWithIdToken({provider:'google'})` (V: https://supabase.com/docs/guides/auth/social-login/auth-google) | Verify the Google ID token in Go (A) |
| Refresh tokens, revocation, account linking | Built in (A for linking behaviour) | All built by us (A) |

**How the Go API verifies tokens with Supabase.** Supabase signs access
tokens with RS256 or ES256. The public keys are published at
`https://<ref>.supabase.co/auth/v1/.well-known/jwks.json`. HS256 shared-secret
signing is legacy and "Not recommended for production applications" (V:
https://supabase.com/docs/guides/auth/signing-keys). So Go verifies each
request's JWT locally against a cached JWKS, with no supabase-js and no
network call per request. The `sub` claim is the user uuid used in our tables
(**A**: claim name not re-read this session; standard). Library choice, such
as `golang-jwt/jwt/v5` with a JWKS keyfunc, is **A**; pick it in 003
`plan.md`.

**Offline-first fit.** The app answers cards with no network. The access
token only matters at sync time, and the refresh token renews it on the next
sync (A: supabase-js token refresh with secure storage behaves this way in RN).

## 3. Lock-in

If Supabase is used **only** as Postgres plus Auth, and the Go API talks
straight SQL over pgx:

| Supabase feature | Use it? | Lock-in if used |
| --- | --- | --- |
| Postgres | Yes | None: `pg_dump` / `pg_restore` to any Postgres (A: standard) |
| Auth (`auth.users`, JWT issuing) | Yes | Medium: users and identities live in the `auth` schema. To leave, export `auth.users` (uuid, email, Apple/Google `sub`), stand up a new issuer that keeps the same uuids, and ship an app release with the new client SDK. Learners re-sign in once (A) |
| supabase-js | Auth calls only | Low: a thin client layer confined to one module (A) |
| PostgREST / auto REST | **No** | Avoided: the Go API is the only data path |
| RLS | **No** (Go API enforces `user_id = sub`) | Avoided. Deny-all RLS on public tables is still worth adding as defence, since PostgREST exposes `public` by default (A) |
| Edge Functions, Realtime, Storage | No | Avoided |

**Portability rule for 003:** app tables keep `user_id uuid` with no FK into
`auth.users`, so moving out never has to untangle cross-schema constraints
(recommendation, not verified behaviour). The same rule applies to Neon Auth's
`neon_auth` schema.

A self-hosted setup has no vendor lock-in, but it ties us to our own auth
code, which has to be maintained and security-reviewed by one person.

## 4. Ops burden for a solo dev

| Task | Supabase Pro | Neon (managed) | VPS Postgres |
| --- | --- | --- | --- |
| Backups | Daily, kept 7 days (V: pricing) | Instant restore window and snapshots, paid per GB (V: pricing) | We script `pg_dump` plus off-box copy plus restore drills (A) |
| Migrations | Same everywhere: a migration tool (goose, golang-migrate or dbmate; pick in 003) run from CI or by hand, then `sqlc generate` from the schema (A) | same | same |
| Upgrades and patching | Managed | Managed | Ours |
| Monitoring | Dashboard and query stats (A) | Dashboard (A) | Ours |
| Auth security (token handling, rate limits, email abuse) | Managed | Managed if Neon Auth; ours if hand-built | Ours |

## 5. sqlc and pgx fit: pooling and prepared statements

- **The gotcha is real.** Supavisor transaction mode (port 6543) "does not
  support prepared statements" (V:
  https://supabase.com/docs/guides/database/connecting-to-postgres). pgx v5
  uses cached prepared statements by default. With a transaction-mode pooler,
  set `DefaultQueryExecMode = pgx.QueryExecModeExec` (or
  `?default_query_exec_mode=exec`) (V: ctx7 `/jackc/pgx`,
  `_autodocs/configuration.md`, citing `pgx/doc.go:211-224`). sqlc-generated
  code runs through pgx, so it inherits the setting (A).
- **We don't need transaction mode.** One long-running Go process holding a
  `pgxpool` of about 10 connections is well inside Micro's 60 direct
  connections (V: compute page). Connect **direct** (5432) or through **session
  mode** (pooler 5432) and keep pgx's default statement cache. Transaction mode
  is for serverless fan-out, which we don't have (A: session mode keeps one
  server connection per client, so prepared statements work).
- **IPv6 gotcha.** Supabase direct connections are IPv6 by default. IPv4 needs
  a paid add-on (V: connecting page; add-on price not fetched). If the Go host
  has no IPv6 egress, use the session pooler, which is reachable over IPv4
  (A).
- **Neon** also scales to zero after 5 minutes. The first sync after idle pays
  a cold-start delay (length **A**, not measured). Push scheduling (004) needs
  a process that stays up, which lives on the Go host, not in the DB.

## 6. Schema migrations for the Go API

**No ORM.** sqlc generates typed Go from hand-written SQL, and it reads the
schema from the migration files themselves (V: https://docs.sqlc.dev/en/latest/howto/ddl.html).
The SQL is the single source for both the schema and the queries, so an ORM
would add a second model of the same tables. pgx + sqlc + a SQL migration
tool is a common Go stack for this (A: community practice, not a spec).

| | goose | golang-migrate | Atlas |
| --- | --- | --- | --- |
| sqlc reads it as `schema:` | Yes; `-- +goose Down` section ignored (V: sqlc ddl page) | Yes; `.down.sql` files ignored (V: same) | Yes, plain forward SQL (V: same) |
| Migration format | SQL files, or Go functions when data needs code (V: ctx7 `/pressly/goose`) | SQL files, `{version}_{title}.up/.down.sql` (V: golang-migrate MIGRATIONS.md) | SQL generated from a desired-state schema (A) |
| Embed in binary | `goose.NewProvider(DialectPostgres, db, embedFS)` (V: ctx7 `/pressly/goose` quick-reference) | `source/iofs` driver (V: ctx7 `/golang-migrate/migrate`) | External CLI; Go SDK wraps the binary (A) |
| Transaction per migration | On by default; `-- +goose NO TRANSACTION` per file turns it off (V: goose README) | None added: the file runs as one `Exec`. Postgres runs a multi-statement `Exec` as one implicit transaction (V: `database/postgres/postgres.go`, pgx/v5 README) | A |
| `CREATE INDEX CONCURRENTLY` | Own file with `NO TRANSACTION` (V: goose README; per-statement run **A**) | Own file with a single statement, or `x-multi-statement` (V: pgx/v5 README) | A |
| Two instances start at once | `goose.WithSessionLocker(lock.NewPostgresSessionLocker())`: session advisory lock, id = crc64("goose"), 5 min timeout retried every 5 s, released on panic (V: pkg.go.dev `goose/v3/lock`, ctx7 `provider.go`) | `pg_advisory_lock` on `Up`, blocks indefinitely (V: `database/postgres/postgres.go`) | A |
| Failed migration | Transaction rolled back; version not recorded (A: follows from the default) | DB marked **dirty**; must `migrate force VERSION` by hand (V: GETTING_STARTED.md) | A |
| pgx v5 | Through `database/sql`: `stdlib.OpenDBFromPool(pool)` reuses the app's `pgxpool` and sets max idle to 0 (V: pkg.go.dev `pgx/v5/stdlib`). The CLI ships pgx built in (V: ctx7 `cmd/goose/driver_postgres.go`) | Native `pgx5://` driver (V: `database/pgx/v5/README.md`) | Own drivers (A) |
| Licence and cost | MIT, v3.28.0 published 2026-09-02 (V: pkg.go.dev) | MIT (A) | Core Apache 2.0, but the standard binary is under an EULA, and `migrate lint` left the free plan in v0.38. Sources disagree on whether the Community build still has it (V: atlasgo.io v0.38 blog; bytebase.com 2026-09-18) |

**Rule out Atlas.** It is a separate binary with a split licence. Its main
selling point, linting and a desired-state workflow, is paid or unclear, and
one developer writing a few SQL files a month doesn't need it.

**goose over golang-migrate** because:
- each migration runs in a transaction by default, so a failed one leaves no
  dirty state to fix by hand;
- the lock times out instead of blocking forever;
- Go migrations are there if a data backfill ever needs code;
- `HasPending` lets the API refuse to start on an out-of-date schema
  (V: pkg.go.dev `goose/v3` Provider methods).

**Connection for migrations.** Supabase says migrations should use the direct
connection, because they run as a single session. Session-level advisory locks
don't survive in transaction mode (V:
https://supabase.com/docs/guides/database/connecting-to-postgres). Direct
connections are IPv6 unless the IPv4 add-on is bought. The session pooler works
over IPv4 and keeps one server connection per client, so the goose lock should
hold there too (A: follows from session semantics; test it once in 003). Never
migrate through port 6543 (transaction mode).

**Down migrations.** Keep them forward-only in production: fix a bad
migration with a new one. Write a `-- +goose Down` block only when it is
trivial, for local reset. goose permits this; golang-migrate recommends always
writing downs (V: golang-migrate MIGRATIONS.md; forward-only as practice **A**).

**Numbering.** goose recommends hybrid versioning: `goose create` names files
by timestamp, and `goose fix` renumbers them sequentially before release
(V: goose README). With one developer there are no version clashes, so name
files sequentially from the start (`00001_…`). Zero-padding matters because
sqlc parses in lexicographic order (V: sqlc ddl page).

**Supabase interplay.**
- App tables live in `public`, created only by goose. Don't also manage them
  with Supabase CLI migrations, which would give two histories for one schema
  (A).
- Never create, alter or reference objects in `auth`. Keep `user_id uuid`
  with no FK to `auth.users` (section 3).
- goose's version table lives in `public` next to the app tables (A: default
  name `goose_db_version`).
- Enable RLS with no policies on every app table (section 3). That can be the
  same migration that creates the table (A).

**Testing.** testcontainers-go's `postgres.Run(ctx, "postgres:<ver>-alpine",
…, postgres.BasicWaitStrategies())` starts a throwaway Postgres. `Snapshot()`
and `Restore()` reset it between tests without restarting the container. It
needs Docker (V: https://golang.testcontainers.org/modules/postgres/). A
migration test runs every migration `Up` on an empty database, then checks
`HasPending` is false. The sqlc query tests reuse the same container. CI needs
a runner with Docker (A). Match the image's major version to Supabase's
Postgres (A: version not checked).

**Conventions for 003 `plan.md` (proposed):**
- `api/db/migrations/00001_init.sql`, sequential, zero-padded, snake_case
  titles, one concern per file. `CREATE INDEX CONCURRENTLY` goes in its own
  file with `-- +goose NO TRANSACTION`.
- `api/db/queries/*.sql` for sqlc. `sqlc.yaml` sets `engine: postgresql`,
  `schema: db/migrations`, `queries: db/queries`, and
  `gen.go.sql_package: pgx/v5`.
- `//go:embed migrations/*.sql` in `api/db`, so the binary carries its schema.
- `api migrate` subcommand runs goose `Up` through `MIGRATE_DATABASE_URL`
  (direct, or session pooler if IPv6 is missing), with `WithSessionLocker`.
  Run it as the deploy's release step. `api serve` checks `HasPending` at boot
  and exits if the schema is behind.
- The app pool uses `DATABASE_URL` (direct or session mode), with pgx's
  default statement cache (section 5).
- One `migrations_test.go` with testcontainers, run in CI next to the sqlc
  query tests.

## Recommendation

**Pick Supabase, used only as managed Postgres plus Supabase Auth. The Go API
reaches it over pgx (direct or session mode) and verifies JWTs locally from
JWKS. No PostgREST data path, no RLS-based authz, and supabase-js is used for
auth calls only.** Build on Free now and move to **Pro ($25/month) before the
first beta tester installs**, for backups and no pausing.

Why:

1. **Timebox.** Email OTP, native Apple and native Google sign-in are about a
   day of wiring with documented Expo paths (V, section 2). Hand-built auth is
   the largest avoidable chunk of 003 in a 12-week solo build (A: estimate).
2. **Cost is flat and trivial.** $25/month covers 50–500 learners with room
   to spare (V, two derivations). Self-hosted options save at most about
   $5–25/month (A).
3. **Lock-in is bounded.** Postgres is plain, the Go API owns every data path,
   and leaving costs one auth migration plus one app release (A). Stack
   principle "thin Go API on Postgres" (`docs/idea.md:105-107`) holds.

**Main trade-off:** identity lives in Supabase's `auth` schema and depends on
Supabase's token issuer. Moving out later means a forced re-sign-in and an app
release, not just a `pg_dump`.

**What would flip it:**

- Neon Auth (Better Auth) is confirmed to support email OTP plus native Apple
  and Google ID tokens with a JWKS endpoint. Then Neon Free/Launch plus Neon
  Auth is an equal-effort, lower-cost alternative with open-source auth
  (Better Auth), and worth a half-day spike.
- A B2B buyer (Stage 2) requires EU data residency or SSO that Supabase can't
  meet on Pro (A: not researched).
- Supabase Pro pricing rises or the free-to-Pro gap changes. Re-check
  https://supabase.com/pricing before switching plans.

**Migration tool:** goose, with the conventions in section 6.

**Decisions left to 003 `plan.md`:** Go host (Fly
pricing unverified), JWT library, SMTP provider, and whether to launch with
email OTP only (no Apple button needed) or add Google and Apple.

## Open or unverified

- Free-plan backups: none (single-sourced, third-party).
- Neon Auth's email OTP and Apple support: not shown on the fetched page.
- Neon minimum compute of 0.25 CU and real awake hours: A.
- Fly.io machine price: summarized value looks wrong; unverified.
- Hetzner VPS prices: page had no prices; A.
- Supabase IPv4 add-on price: not fetched.
- Review-log row size of 250 B: A; measure in 003.
- goose session lock through Supabase's session pooler: A; test once in 003.
- goose running `NO TRANSACTION` statements one by one: A.
- Atlas Community build still including `migrate lint`: sources disagree.
- Supabase's Postgres major version, to pin the testcontainers image: not checked.
