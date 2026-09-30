# Data Model: Streak and Push

Three stores, as 003 and 005: the device (SQLite `kv` keys, no new table), the
server (one goose migration `00006_streak_push.sql`), and the push provider
(tokens and tickets, held by the provider). Wire shapes are in
[contracts/api.md](./contracts/api.md).

## The streak function (shared, pure)

One function in `packages/core/src/streak.ts`, mirrored in `api/streak.go`,
both tested on `api/testdata/streak.json` (SC-001). Input: the learner's day
records and today's local day. Output: the streak, freezes held, longest run
and the current week's row.

```ts
type DayStatus = 'done' | 'empty';                 // 'empty' = nothing due that day
interface DayRecord { day: string; status: DayStatus }   // YYYY-MM-DD, at most one per day
interface Streak {
  days: number;        // current run, 0 after a restart with nothing done since
  freezes: number;     // held, 0..2
  longest: number;
  lastDoneDay: string | null;
  extendedToday: boolean;   // for the uptime tick (FR-010)
  restarts: number;         // missed days that ended a run of at least one day
  week: WeekCell[];         // Monday-first: done, freeze, missed, empty, today, future, none
}
function computeStreak(records: DayRecord[], today: string): Streak
```

Rules, walked forward from the earliest record to `today` on civil dates
(spec FR-001, FR-003, FR-004, Decisions 1–3):

| Day is | Effect |
| --- | --- |
| `done` | run + 1; `earned` + 1; if `earned` = 7 and freezes < 2 then freezes + 1 and `earned` = 0 |
| `empty` | nothing (skipped) |
| absent or cards-but-not-done, before today | missed: if freezes > 0 then freezes − 1 and `earned` = 0, run kept; else run = 0 (restart) and `earned` = 0 |
| today, not done and not empty | not yet missed: run stays as of yesterday |

Start: run 0, freezes 1, `earned` 0. `longest` is the maximum run seen;
`restarts` counts the missed days that reset a run above 0.
`extendedToday` is true when today is `done` and the run ended on it. Days
before the earliest record are not missed days: nobody is penalised for days
before they started.

The device derives records from `session` rows: `done_at` set → `done`;
`card_ids = '[]'` → `empty`; cards and no `done_at` → missed (no record).
The server derives them from `ServerDoneRows` (done) plus `install_day_empty`
and `daily_session` rows with empty `card_ids` (empty), per learner key, a day
counted once; `done` wins over `empty` for the same day across installs.

## Device (`kv` keys, migration-free)

| Key | Value | Set by |
| --- | --- | --- |
| `reminder_on` | `'1'` or `'0'`; absent means on (default) | profile row |
| `reminder_minute` | minute of day, default `1140` (19:00) | profile row |
| `reminder_for` | the key of the scheduled set: first day, zone, minute: `2026-12-21@Europe/Berlin@1140` | `reminder.ts`; a different key means cancel all and re-schedule |
| `reminder_dirty` | `'1'` while a local change of the setting is not yet confirmed by a sync 200; the server's setting is adopted only when not `'1'` | profile row sets it; `sync.ts` clears it |
| `streak_ticked` | the local day the uptime tick last played | `useStreak` |
| `day_done_remote` | a local day another install finished (silent push) | `reminder.ts` background task |
| `push_tz_sent` | the zone last sent with the token | `sync.ts` |
| `streak_server` | JSON of the last server `streak` block | sync and `putMe` responses (FR-002) |
| `push_token` | the provider token last registered | `reminder.ts` after `getExpoPushTokenAsync` |
| `push_token_sent` | the token the server last confirmed | `sync.ts` after a 200 on the install route |

`wipeLocal` already deletes every key but `install_id` (003), which clears
all of these (FR-014); `reminder.ts` also cancels the scheduled notification.

## Server (`00006_streak_push.sql`)

```sql
-- +goose Up
ALTER TABLE learner ADD COLUMN reminder_on boolean NOT NULL DEFAULT true;
ALTER TABLE learner ADD COLUMN reminder_minute integer NOT NULL DEFAULT 1140
    CHECK (reminder_minute BETWEEN 0 AND 1439);

-- A day the install opened with nothing due (spec Decision 2). Separate from
-- install_day_done so 005's metrics never see it.
CREATE TABLE install_day_empty (
    install_id  uuid NOT NULL REFERENCES install (id),
    local_day   date NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (install_id, local_day)
);

CREATE TABLE push_token (
    install_id   uuid PRIMARY KEY REFERENCES install (id),
    token        text NOT NULL,
    platform     text NOT NULL CHECK (platform IN ('ios', 'android')),
    time_zone    text NOT NULL CHECK (time_zone <> ''),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    disabled_at  timestamptz            -- set on DeviceNotRegistered; cleared when a new token arrives
);

-- One row per silent cancel attempted (FR-009): at most one retry, then the sync fallback.
CREATE TABLE push_send (
    id         uuid PRIMARY KEY,
    install_id uuid NOT NULL REFERENCES install (id),
    local_day  date NOT NULL,
    attempts   integer NOT NULL DEFAULT 0,
    ticket     text,
    status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'obsolete')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (install_id, local_day)
);

ALTER TABLE install_day_empty ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_token ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_send ENABLE ROW LEVEL SECURITY;

-- +goose Down
DROP TABLE push_send;
DROP TABLE push_token;
DROP TABLE install_day_empty;
ALTER TABLE learner DROP COLUMN reminder_minute;
ALTER TABLE learner DROP COLUMN reminder_on;
```

| Table / column | For |
| --- | --- |
| `learner.reminder_on`, `reminder_minute` | FR-012: the setting of record, per learner |
| `install_day_empty` | the server-side "nothing due" days (research.md 5); `ON CONFLICT DO NOTHING` |
| `push_token` | FR-012: one token per install, keyed by install so it works before sign-in; `time_zone` is the install's last known zone, used with `reminder_minute` to decide whether a cancel is still useful |
| `push_send` | FR-009: the attempt log; `obsolete` when the target install synced (and cancelled locally) before the retry |

The learner's zone of record stays 003's `learner.time_zone`; `push_token.time_zone`
is per install because two installs of one learner can be in two zones.

### Account deletion (005 `DELETE /v1/me` transaction, extended)

After `EraseLearnerInstalls` returns the ids: `DELETE FROM push_token WHERE
install_id = ANY(ids)`, `DELETE FROM push_send WHERE install_id = ANY(ids)`,
`DELETE FROM install_day_empty WHERE install_id = ANY(ids)`. The learner
columns go with the learner row (FR-014).

## Push provider

Held by the provider, not by us: the token → device mapping and the delivery
tickets. The server keeps only the token (per install) and the last ticket id
per send. The silent cancel payload is data-only:

```json
{ "to": "<token>", "data": { "kind": "day_done", "local_day": "2026-12-21" }, "_contentAvailable": true, "priority": "high", "ttl": 21600 }
```

`ttl` 6 h: a cancel that has not been delivered by then is pointless, since
the reminder time will have passed or the next sync will have done the job.
