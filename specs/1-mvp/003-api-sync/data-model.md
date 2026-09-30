# Data Model: API and Sync

Two stores: the learner database on the device (changes from
[002 data-model.md](../002-goal-picker/data-model.md)) and the server database
(new, Postgres on Supabase, [ADR-0006](../../../docs/adr/0006-supabase-postgres-and-auth.md)).
The wire shapes between them are in [contracts/api.md](./contracts/api.md).

## Learner database (on-device SQLite)

### Migration 3

Appended to `MIGRATIONS` in `apps/mobile/src/db.ts` (append-only, forward-only;
002 data-model "Schema version"). One transaction with its version bump.

| Table | Change | Why |
| --- | --- | --- |
| `review` | add `uid TEXT`, `bundle_version TEXT`, `overruled_at INTEGER`, `synced INTEGER NOT NULL DEFAULT 0` | FR-007, FR-010, FR-011, FR-008 |
| `session` | add `uid TEXT`, `time_zone TEXT`, `synced INTEGER NOT NULL DEFAULT 0` | FR-007, FR-010 |
| `track_event` | add `uid TEXT`, `synced INTEGER NOT NULL DEFAULT 0` | FR-007 |
| all three | `UPDATE … SET uid = <UUID_SQL>`; then `CREATE UNIQUE INDEX … (uid)` | FR-007 backfill for pre-003 rows |
| `kv` (new) | `key TEXT PRIMARY KEY, value TEXT NOT NULL`; insert `install_id = <UUID_SQL>` | FR-017, sign-in and timezone bookkeeping |

- **`UUID_SQL`** is one SQL expression that builds a random version-4 UUID from
  `randomblob`, exported from `db.ts` and used both in the migration and inline
  in every `INSERT` that creates a syncing row. No JS UUID dependency.
  Verified 2026-09-28 with `node:sqlite`: the expression yields strings matching
  `^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`, and a
  unique index over a backfilled column builds.
- **Why `UPDATE` then index, not a column default:** SQLite rejects
  `ALTER TABLE … ADD COLUMN … DEFAULT (<expr>)` with "Cannot add a column with
  non-constant default" (verified 2026-09-28, `node:sqlite`). So the column is
  added nullable, filled, then indexed; every insert passes `uid` explicitly.
- **Pre-003 rows** get `synced = 0`, `bundle_version = NULL`,
  `overruled_at = NULL`, `session.time_zone = NULL`. The device never knew
  these values; NULL means "recorded before 003", not a guess.
- **Fresh installs** run migrations 1 to 3 at first launch, so `install_id`
  exists from first launch (FR-017).

### `kv` keys

| Key | Value | Written by |
| --- | --- | --- |
| `install_id` | UUID, never changes | migration 3 |
| `learner_id` | `sub` of the last account signed in on this install; kept on sign-out | sign-in |
| `tz` / `tz_since` | current IANA zone and when the device first saw it (epoch ms) | every foreground where the zone differs |
| `tz_sent` | last zone the server confirmed | sync |
| `signin_prompt_day` | local day the sign-in prompt was last shown | prompt (FR-002) |
| `update_required` | app version the API refused with `426 app_too_old`; a newer installed version clears it | sync |

### Writes that change sync state

| Write | Effect |
| --- | --- |
| `answer()` | inserts `review` with `uid`, `bundle_version`, `synced = 0`; may set `session.done_at` and `session.synced = 0` |
| `overrule()` | sets `verdict = 'pass'`, `overruled = 1`, `overruled_at = now`, `synced = 0` |
| `saveSession(day, ids, timeZone)` | inserts `session` with `uid`, `time_zone`, `synced = 0` |
| track functions (002) | insert `track_event` with `uid`, `synced = 0` |

**Marking synced** happens only after a 200 from `POST /v1/sync`, and only for
rows that did not change since they were read:

- `review`: `WHERE uid = ? AND overruled = ?` (the only update is an overrule)
- `session`: `WHERE uid = ? AND done_at IS ?`
- `track_event`: `WHERE uid = ?` (never updated)

A row changed mid-flight stays `synced = 0` and goes in the next batch
(FR-008).

### Restore (US3) and "keep the account" (FR-012)

In one transaction: delete `review`, `session`, `card_state`, `active_track`,
`track_event`; insert the downloaded rows with `synced = 1`; rebuild
`card_state` with core `replay` (below); set `kv.learner_id`. `install_id` and
the `kv` timezone keys stay.

- Only reviews of record are restored (server `duplicate = false`), so the
  device keeps its one-review-per-card-per-day invariant (`db.ts` duplicate
  check in `answer()`).
- If the server holds more than one session for a local day (two devices),
  the device keeps the one with `done_at` set, else the earliest `created_at`.

### Card state rebuild: core `replay`

New `packages/core/src/replay.ts`. Input: reviews of record with `cardId`,
`verdict`, `answeredAt`, `overruled`, `overruledAt`. Output: the final FSRS card
per card id, and the `card_before` of each review.

For each review in `answeredAt` order (ties by `uid`):

- not overruled: `card = schedule(card, verdict, answeredAt)`
- overruled: `card = schedule(card, 'pass', overruledAt ?? answeredAt)`

This is the same call sequence the device made: `answer()` schedules at
`now = answeredAt` (`db.ts` `answer`), and `overrule()` re-schedules from
`card_before` with `'pass'` at the overrule's `now` (`db.ts` `overrule`). The
overrule is only offered on that card's reveal, before the next card, so no
later review of the same card sits between the answer and its overrule
(assumed from the 001 reveal flow; SC-001 checks it). `schedule` has fuzz off
(`packages/core/src/fsrs.ts:3-4`, verified 2026-09-28), so replay is
deterministic. Pre-003 overrules have no `overruled_at`; they replay at
`answeredAt`, which can differ from the original by the seconds between answer
and overrule (accepted; dev installs only).

## Server database (Postgres 17, schema `public`)

Created only by goose migrations in `api/db/migrations/`. No object in
Supabase's `auth` schema is created, altered or referenced by a foreign key
(research.md section 3). Every table gets `ENABLE ROW LEVEL SECURITY` with no
policies, so Supabase's generated API cannot read it even though the Go API
never uses that API (defence only; the Go API connects as the `postgres` role,
which bypasses RLS: assumed, checked once in quickstart).

### `learner`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | the token's `sub` |
| `created_at` | timestamptz | default `now()` |
| `time_zone` | text NULL | current IANA zone (FR-013) |
| `app_version` | text NULL | last sync (FR-015) |
| `platform` | text NULL | `ios` / `android` / `web`, last sync (FR-015; `web` since 012) |
| `last_sync_at` | timestamptz NULL | FR-015 |

Every other learner-owned table references `learner(id) ON DELETE CASCADE`, so
deleting the `learner` row is the hard delete (FR-006, SC-007).

### `install`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | device `kv.install_id` |
| `learner_id` | uuid NULL | FK `learner` `ON DELETE SET NULL`; current link, at most one (FR-017) |
| `first_seen_at` | timestamptz | default `now()` |
| `linked_at` | timestamptz NULL | when `learner_id` last changed |

An install id is random and carries nothing personal, so the row survives
account deletion with its link cleared. SC-007 counts only tables with a
`learner_id` foreign key that cascades; `install` is excluded by name in that
test, and its `learner_id` is asserted NULL.

### `review`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | device `uid` |
| `learner_id` | uuid | FK cascade |
| `install_id` | uuid | uploading install |
| `card_id` | text | |
| `track` | text | from device `card_state.track` at upload |
| `local_day` | date | device value, never recomputed |
| `answered_at` | timestamptz | device clock |
| `verdict` | text | CHECK `pass`/`fail` |
| `overruled` | boolean | |
| `overruled_at` | timestamptz NULL | |
| `self_graded` | boolean | |
| `ms_taken` | integer | |
| `bundle_version` | text NULL | NULL for pre-003 rows |
| `duplicate` | boolean | default false (FR-009) |
| `received_at` | timestamptz | default `now()` (FR-015) |

Index `(learner_id, card_id, local_day)`.

- **Upsert (FR-008, FR-009):** `INSERT … ON CONFLICT (id) DO UPDATE SET
  verdict = 'pass', overruled = true, overruled_at = excluded.overruled_at
  WHERE review.learner_id = excluded.learner_id AND review.verdict = 'fail'
  AND excluded.verdict = 'pass' AND excluded.overruled`. Any other re-send is a
  no-op, and a row can never move from pass to fail or change learner.
- **Duplicates (FR-009):** after the batch, in the same transaction, for the
  learner: rank reviews per `(card_id, local_day)` by `answered_at, id`; rank 1
  gets `duplicate = false`, others `true`. Recomputing for the whole learner is
  a few thousand rows at MVP scale (research.md section 1) and needs no
  per-row branching.

### `daily_session`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | device `session.uid` |
| `learner_id` | uuid | FK cascade |
| `install_id` | uuid | |
| `local_day` | date | |
| `card_ids` | text[] | |
| `created_at` | timestamptz | |
| `done_at` | timestamptz NULL | set once: `COALESCE(daily_session.done_at, excluded.done_at)` on conflict |
| `time_zone` | text NULL | zone the session was built in; NULL for pre-003 rows |
| `received_at` | timestamptz | default `now()` |

Index `(learner_id, local_day)`, not unique: two devices may each build a
session for the same day (spec edge case), and both are kept. "Daily session
done on day D" is `EXISTS (… local_day = D AND done_at IS NOT NULL)`.

### `track_event`

`id` uuid PK, `learner_id` FK cascade, `install_id`, `kind` (CHECK the four
002 kinds), `track`, `old_goal`, `new_goal`, `at` timestamptz, `local_day`
date, `received_at`. Insert `ON CONFLICT (id) DO NOTHING`.

### `active_track`

`learner_id` FK cascade, `track`, `goal` (CHECK), `position`, `updated_at`;
PK `(learner_id, track)`. Every sync carries the device's full current set;
the server replaces the learner's rows with it in the same transaction.

### `timezone_change`

`learner_id` FK cascade, `time_zone`, `effective_from` timestamptz (device
`kv.tz_since`), `received_at`; PK `(learner_id, effective_from)`. Inserted
`ON CONFLICT DO NOTHING` when the sync carries a zone; `learner.time_zone` is
set to the latest `effective_from`'s zone (FR-013).

### Room left for later features (FR-016)

Nothing is created for 004, 005 or 006. Each adds its own goose migration
with a `learner_id` FK cascade, which keeps SC-007's generic check valid.
