# Data Model: Goal Picker

Changes to the learner database from
[001 data-model.md](../001-daily-loop/data-model.md). The content bundle's shape
is unchanged ([001 contracts/content-bundle.md](../001-daily-loop/contracts/content-bundle.md)).

## Learner database (on-device SQLite)

### `active_track`: now written by the learner (was a dev default)

The columns are unchanged: `track` TEXT PK, `goal` TEXT
(`learn`/`refresh`/`polish`), `position` INTEGER. Verified:
`apps/mobile/src/db.ts:33-37`, 2026-09-27.

- **Seed removed.** The `INSERT ... 'go', 'refresh', 0` at
  `apps/mobile/src/db.ts:39-41` is deleted. A fresh install has no rows.
- **Dev installs cleaned.** Migration 2 runs `DELETE FROM active_track` once,
  at `user_version` 1 to 2. Before 002 the only possible row is the dev seed.

### Schema version: `PRAGMA user_version`

The database carries its schema version in SQLite's `user_version` header
field (0 on any database built before 002). `openDb` applies each migration
past the stored version, each in its own transaction with its version bump.

| Version | Migration |
| --- | --- |
| 1 | 001 tables (`card_state`, `review`, `session`, `active_track`), `IF NOT EXISTS`, no seed |
| 2 | create `track_event`; `DELETE FROM active_track` |

Migrations are append-only and forward-only; a shipped one is never edited.
- **`position`** is the pick order. Onboarding writes 0, 1, 2. An add writes
  `MAX(position) + 1`. A remove leaves a gap, which is harmless because the
  column is only used for sorting (`packages/core/src/session.ts:44`).

### `track_event`: new, append-only

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER PK | autoincrement; also the order of events within one onboarding |
| `kind` | TEXT | `onboarding_complete` / `goal_change` / `track_add` / `track_remove` (CHECK) |
| `track` | TEXT | skill slug |
| `old_goal` | TEXT NULL | set for `goal_change` and `track_remove` |
| `new_goal` | TEXT NULL | set for `onboarding_complete`, `goal_change` and `track_add` |
| `at` | INTEGER | epoch ms (UTC) |
| `local_day` | TEXT | `YYYY-MM-DD` in the learner's zone at `at`, via core `localDay` |

Onboarding writes one `onboarding_complete` row per picked track, so 005 can
join goals to reviews by track without parsing anything. Nothing reads this
table in 002. Sending it anywhere is left to 003 and 005 (FR-009).

`card_state`, `review` and `session` are unchanged. `card_state` is never
deleted (verified: no `DELETE` in `apps/mobile/src/db.ts`, 2026-09-27), so a
removed track's schedule survives for a re-add (Decision 3).

## Rules

- **Every write is one transaction.** Each learner action (confirm onboarding,
  change a goal, add a track, remove a track) changes `active_track` and inserts
  its `track_event` rows in one `withTransactionSync`. A crash leaves either
  both or neither.
- **Confirm onboarding**: `DELETE FROM active_track`, insert the picks with
  positions 0..n-1, and insert one event per pick. The delete clears any row
  left over from a retired track.
- **Effective tracks** = the `active_track` rows whose `track` is in
  `bundle.tracks`. Retirement removes a track from the bundle (see plan.md), so
  a retired track's row stays in the database but is ignored. Everything reads
  effective tracks: the onboarding gate, `buildSession`, the settings screen,
  and the cap and minimum checks.
- **Building a session** (replaces step 1 of the 001 rule, FR-011):
  1. `fresh` = the first `min(2, eligible)` new cards;
  2. take due cards, most overdue first, up to `12 - fresh.length`;
  3. fill the remaining slots with new cards in 001 order.

  So there are 10 due and 2+ new cards when 2 or more new cards are eligible,
  11 due and 1 new when only one is, and 12 due when none are.
- **Timing (FR-006).** A settings change only writes the tables. Today's
  `session` row already exists, because the app builds it at open before
  settings can be reached (`apps/mobile/App.tsx:27-31`), so the change first
  shows in the next local day's build. Onboarding is the exception: the gate
  runs before any session is built.
