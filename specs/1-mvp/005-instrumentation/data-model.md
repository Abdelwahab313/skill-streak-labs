# Data Model: Instrumentation

Three stores: the learner database on the device (changes from
[003 data-model.md](../003-api-sync/data-model.md)), the server database (one new
goose migration after 003's `00001_init.sql`, including the exclusion list,
FR-009), and PostHog (two events, two projects). Wire shapes are in
[contracts/api.md](./contracts/api.md).

## Learner database (on-device SQLite)

### Migration 4

Appended to `MIGRATIONS` in `apps/mobile/src/db.ts` (append-only, one
transaction with its version bump, as migration 3 at `db.ts:61-83`).

```sql
ALTER TABLE session ADD COLUMN install_synced INTEGER NOT NULL DEFAULT 0;
ALTER TABLE session ADD COLUMN event_captured INTEGER NOT NULL DEFAULT 0;
-- No PostHog backfill: days done before 005 are pre-beta (spec edge case).
UPDATE session SET event_captured = 1 WHERE done_at IS NOT NULL;

CREATE TABLE payer_signal (
  uid TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('fake_door_tap', 'fake_door_invite', 'work_domain')),
  door TEXT CHECK (door IN ('pro', 'team')),
  email TEXT,
  domain TEXT,
  at INTEGER NOT NULL,
  synced INTEGER NOT NULL DEFAULT 0
);
```

| Column / table | Why |
| --- | --- |
| `session.install_synced` | Outbox flag for the install-only done record (FR-003). Separate from `synced`, which tracks the learner upload and is reset by `markAllUnsynced` (FR-012). |
| `session.event_captured` | Set once `daily_session_done` has been handed to the SDK queue, so each day is captured exactly once (FR-017). |
| `payer_signal` | Device outbox for FR-021/FR-022. `uid` is `UUID_SQL` at insert. |

- **Pending install-only records:** `SELECT local_day, done_at, time_zone FROM
  session WHERE done_at IS NOT NULL AND install_synced = 0`. `time_zone` is
  NULL for sessions saved before 003 (003 data-model "Pre-003 rows") and is
  sent as `null` (FR-001, FR-002). There is at most
  one `session` row per local day on a device (`session.local_day` is the
  primary key, `db.ts:34-39`), so this matches the server's one record per
  install and day.
- **Marked sent** after a 200, with `WHERE uid = ? AND done_at IS NOT NULL`.
  `done_at` is set once, so no mid-flight change is possible.
- **Events to capture:** `done_at IS NOT NULL AND event_captured = 0`. Each
  one is captured, then marked.
- **Restore (`replaceAll`, 003):** downloaded sessions are inserted with
  `install_synced = 1, event_captured = 1`. They were done on another install,
  which already reported them. They reach this learner's key through the
  account (FR-006).
- **`wipeLocal` (account deletion):** also deletes `payer_signal`.

### New `kv` key

None. The PostHog distinct id is `kv.install_id` (research.md section 2).

## Server database (Postgres 17): `00002_instrumentation.sql`

Created by goose in `api/db/migrations/`. The three new tables get `ENABLE ROW
LEVEL SECURITY` with no policies, as in 003, and `TestMigrations`' table list
(`api/main_test.go:101-102`) gains them.

```sql
-- +goose Up
ALTER TABLE install ADD COLUMN erased_at timestamptz;
ALTER TABLE install ADD COLUMN posthog_deleted_at timestamptz;

CREATE TABLE install_day_done (
    install_id  uuid NOT NULL REFERENCES install (id),
    local_day   date NOT NULL,
    done_at     timestamptz NOT NULL,
    time_zone   text CHECK (time_zone <> ''),       -- NULL for sessions saved before 003
    received_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (install_id, local_day)
);

CREATE TABLE payer_signal (
    id          uuid PRIMARY KEY,
    install_id  uuid NOT NULL REFERENCES install (id),
    kind        text NOT NULL CHECK (kind IN ('fake_door_tap', 'fake_door_invite', 'work_domain')),
    door        text CHECK (door IN ('pro', 'team')),
    email       text,
    domain      text,
    at          timestamptz NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    CHECK (
        (kind = 'fake_door_tap'    AND door IS NOT NULL AND email IS NULL     AND domain IS NULL) OR
        (kind = 'fake_door_invite' AND door IS NOT NULL AND email IS NOT NULL AND domain IS NULL) OR
        (kind = 'work_domain'      AND door IS NULL     AND email IS NULL     AND domain IS NOT NULL)
    )
);
CREATE INDEX payer_signal_install ON payer_signal (install_id);

CREATE TABLE cohort_exclusion (
    kind     text NOT NULL CHECK (kind IN ('email', 'install')),
    value    text NOT NULL CHECK (value <> '' AND value = lower(value)),
    added_at timestamptz NOT NULL DEFAULT now(),
    note     text,
    PRIMARY KEY (kind, value)
);

ALTER TABLE install_day_done ENABLE ROW LEVEL SECURITY;
ALTER TABLE payer_signal ENABLE ROW LEVEL SECURITY;
ALTER TABLE cohort_exclusion ENABLE ROW LEVEL SECURITY;

-- +goose Down
DROP TABLE cohort_exclusion;
DROP TABLE payer_signal;
DROP TABLE install_day_done;
ALTER TABLE install DROP COLUMN posthog_deleted_at;
ALTER TABLE install DROP COLUMN erased_at;
```

### `install` (extended)

| Column | Meaning |
| --- | --- |
| `erased_at` | Set when the linked account is deleted (FR-025). Never cleared. The install is excluded from the candidates in both sources for good. |
| `posthog_deleted_at` | Set when PostHog accepts the deletion (FR-026). **Pending** means `erased_at IS NOT NULL AND posthog_deleted_at IS NULL` (FR-027). |

No separate pending-deletions table: pending is a state of an erased install,
and two nullable columns express it.

### `install_day_done` (FR-001)

- `INSERT … ON CONFLICT (install_id, local_day) DO NOTHING`: the first write
  wins and any re-send is a no-op (FR-001, SC-003).
- Not owned by a learner. It has no `learner_id`, so 003's SC-007 check
  (tables with a cascading `learner_id` FK) does not cover it. FR-025 deletes it
  explicitly.
- The `install` row is upserted (`INSERT … ON CONFLICT DO NOTHING`) in the same
  transaction before the records, so the FK holds for an install the server has
  never seen.

### `payer_signal` (FR-021)

- `INSERT … ON CONFLICT (id) DO NOTHING` (FR-021: "a re-send of the same id
  has no effect").
- One table with a `kind` column, not three. The four figures (FR-023) are one
  query each over it.
- `email` holds invite emails, the only personal data 005 stores. It is never
  sent to PostHog (FR-021) and is deleted with the install on account deletion
  (FR-025).

### `cohort_exclusion` (FR-009)

- Written only by the founder-run `api exclude add|remove|list` commands
  (plan.md). There is no HTTP route.
- `kind` is inferred by the command: a UUID is `install`, a value with one `@`
  is `email`, and anything else is rejected. `value` is lower-cased before
  insert, and the CHECK enforces it. `add` is idempotent (`ON CONFLICT (kind,
  value) DO UPDATE SET note = excluded.note`).
- Read by `api report`. An `email` row resolves through `auth.users` (research.md
  section 7). An `install` row resolves to that install's key in each source.
- **Account deletion does not remove exclusion rows.** A row is the founder's
  decision about a person, not data the learner produced. It is keyed by email
  or install id and has no `learner_id` to cascade from. A personal-favour
  joiner who deletes their account and signs up again with the same email must
  stay excluded. While no account has that email, the row matches nothing. The
  founder removes a row with `api exclude remove`.

### Account deletion (FR-025), inside 003's `DELETE /v1/me`

One transaction, replacing 003's single `DeleteLearner` call
(`api/handlers.go:497-503`):

```sql
SELECT pg_advisory_xact_lock(hashtextextended($learner::text, 0));        -- LockLearner (003)
UPDATE install SET erased_at = now() WHERE learner_id = $learner RETURNING id;  -- EraseLearnerInstalls
DELETE FROM install_day_done WHERE install_id = ANY($ids);
DELETE FROM payer_signal     WHERE install_id = ANY($ids);
DELETE FROM learner WHERE id = $learner;   -- 003: cascades, clears install.learner_id
```

The erase must run before `DELETE FROM learner`: `ON DELETE SET NULL`
(`00001_init.sql:13`) clears the link, and after that the learner's installs
cannot be found.

## PostHog (second source)

Two projects on EU Cloud (FR-016): **beta**, the only one the report and
account deletion read or delete, and **dev**, for development builds. Each has
its own project key, chosen by build profile (plan.md "App"). The distinct id
is `kv.install_id`, set through `bootstrap` (research.md section 2). The client
uses `personProfiles: 'always'` (research.md section 1).

| Event | Properties set by the app | Captured |
| --- | --- | --- |
| `daily_session_done` | `local_day` (`YYYY-MM-DD`), `done_at` (epoch ms), `time_zone` (IANA, or `null` for a pre-003 session) | once per device `session` row with `done_at`, at the first sync trigger after it is set (FR-017; `event_captured` guards) |
| `install_linked` | `learner_id` (uuid) | after each successful `PUT /v1/me` |

The SDK adds its own properties (`$lib`, `$lib_version`, `$session_id`,
`$device_type`, `$process_person_profile`, `$is_identified`, `$geoip_disable`).
Without `expo-application`, `expo-device` and `expo-localization`, it adds no
device model, OS version, locale or app version (research.md section 6).

## Report model (in memory, `api/metrics.go`)

Both sources are reduced to the same rows, and one pure function measures each:

```go
type doneRow struct {
    Install    string    // install id
    Key        string    // learner key (FR-005), resolved per source
    LocalDay   civil     // date, never derived from a timestamp
    DoneAt     time.Time
    TimeZone   string    // "" when the record's zone is null (pre-003 session); the day still counts
    ReceivedAt time.Time // server rows only; zero for PostHog
}
```

- **Server rows**: `install_day_done` joined to `install` (key =
  `COALESCE(learner_id, id)`), unioned with `daily_session` rows that have
  `done_at` (key = `learner_id`).
- **PostHog rows**: `daily_session_done` events. The key is the `learner_id` of
  the install's latest `install_linked` event by timestamp, else the distinct
  id.
- **Dropped before measuring, in both sources**: rows of erased installs (the
  list comes from the server) and, for PostHog, `install_linked` events of
  erased installs.
- `measure(rows, launch, asOf, excludedKeys) → sourceResult` gives the
  candidates (day 0, done days), the beta cohort, the metrics and the flags.
  `reconcile(server, posthog) → []difference` compares the two. The payer
  figures come from a separate server query over the beta cohort's keys.
