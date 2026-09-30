# Contract: SkillStreak API v1, 004 additions

Extends [003 contracts/api.md](../../003-api-sync/contracts/api.md) and
[005 contracts/api.md](../../005-instrumentation/contracts/api.md). Unchanged
rules (headers, error body, 426, 413, 5xx) apply.

## `POST /v1/install/sync` (005 route, two optional fields added)

```json
{
  "install_id": "<uuid>",
  "days": [ … 005 … ],
  "signals": [ … 005 … ],
  "empty_days": [ "2026-12-22", "2026-12-25" ],
  "push": { "token": "ExponentPushToken[…]", "platform": "android", "time_zone": "Europe/Berlin" }
}
```

| Field | Rule |
| --- | --- |
| `empty_days` | optional; at most 500 `YYYY-MM-DD`, no repeats in the batch; stored in `install_day_empty` with `ON CONFLICT DO NOTHING` |
| `push` | optional; `token` 1–512 chars, `platform` `ios` or `android`, `time_zone` non-empty; upserts `push_token` for the install, clears `disabled_at`, sets `updated_at` when the token changed and `last_seen_at` always |

Sent whether or not the learner is signed in, at the 005 moments. Absent
fields change nothing. On 200 the app marks the empty days sent and records
`kv.push_token_sent`.

## `POST /v1/sync` (003 route: one optional request field, one response field)

Request gains:

```json
{ "…003 fields…", "reminder": { "on": true, "minute": 1140 } }
```

`reminder` is sent only when the device's setting differs from what the
server last confirmed (same pattern as 003 `time_zone`). `minute` 0–1439.
Stored on the learner row (FR-012).

Response (was `{}`) becomes:

```json
{ "streak": { "days": 14, "freezes": 1, "longest": 31, "last_done_day": "2026-12-21", "extended_today": true, "restarts": 0 },
  "reminder": { "on": true, "minute": 1140 } }
```

`streak` is the learner's streak of record, computed by `api/streak.go` over
the learner's day records at the end of the transaction, with `today` = the
local day of the syncing install (the `local_day` of the newest session in the
batch, else the install's `push_token.time_zone` or the learner's zone applied
to now). The app stores it as `kv.streak_server` and shows it (FR-002).

Server side effect (FR-009): when the batch sets `done_at` on a session for
local day D, for every other install of the learner with an enabled push
token whose current local day (its `time_zone`, now) is D and whose
`reminder_minute` has not yet passed in that zone, insert a `push_send` row
for (install, D) if none exists and send the silent cancel in-request with a
5 s budget; any failure leaves the row `pending` with `attempts` 1. On the
learner's next `POST /v1/sync` from any install, `pending` rows with
`attempts` < 2 for a day that is still today in the target zone and before
its reminder time are sent once more; rows for a past day become `obsolete`.

## `PUT /v1/me` (003 route: response fields added)

```json
{ "learner_id": "…", "summary": { "days_done": 3, "active_tracks": ["go"],
  "streak": { … as above … }, "reminder": { "on": true, "minute": 1140 } } }
```

So a restore shows the account's streak and setting at once.

## `DELETE /v1/me` (005 route, extended in the same transaction)

Deletes `push_token`, `push_send` and `install_day_empty` rows of every erased
install (data-model.md "Account deletion").

## Server → push provider (Expo Push Service, if chosen; plan.md ADR)

`POST https://exp.host/--/api/v2/push/send`, JSON, up to 100 messages per
request, optional `Authorization: Bearer <EXPO_ACCESS_TOKEN>` when enhanced
push security is on. Body per message: data-model.md "Push provider". The
ticket `id` is stored on `push_send.ticket`; a ticket with `status: "error"`
and `DeviceNotRegistered` sets `push_token.disabled_at`. Receipts are not
polled in stage 1 (best-effort cancel with a sync fallback).

## Config (env, API)

| Variable | Used by | Value |
| --- | --- | --- |
| `EXPO_ACCESS_TOKEN` | API push sender | optional; enables the bearer header |
| `PUSH_PROVIDER` | API | `expo` (default) or `off` (local dev: sends nothing, logs the message) |
