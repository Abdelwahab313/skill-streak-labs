# Contract: SkillStreak API v1

JSON over HTTPS. Implemented in `api/`, called only from
`apps/mobile/src/sync.ts` and `apps/mobile/src/auth.ts`. Tables are in
[data-model.md](../data-model.md).

## Every request except `GET /healthz`

| Header | Value |
| --- | --- |
| `Authorization` | `Bearer <Supabase access token>` |
| `X-App-Version` | app version, e.g. `1.0.0` |
| `X-Platform` | `ios`, `android` or `web` |

**Token check (FR-005, SC-005).** The API parses the JWT with
`golang-jwt/jwt/v5` and a `MicahParks/keyfunc/v3` key function over
`<SUPABASE_URL>/auth/v1/.well-known/jwks.json`, with
`WithValidMethods(["ES256","RS256"])`, `WithIssuer("<SUPABASE_URL>/auth/v1")`,
`WithAudience("authenticated")` and `WithExpirationRequired()`. The learner id
is `sub`. No network call per request; keyfunc refreshes the key set in the
background.

**Version check.** If `X-App-Version` is below `MIN_APP_VERSION` (or, for
`X-Platform: web`, below `MIN_WEB_VERSION`; an unset variable means no check
for that group), the API answers `426` with `{"error":"app_too_old"}` before
doing anything else. The app stops syncing and shows the "update the app"
notice (spec edge case).

**Errors** are `{"error": "<code>"}`:

| Status | Code | App does |
| --- | --- | --- |
| 400 | `bad_request` | logs; keeps rows unsynced |
| 401 | `unauthenticated` | refreshes the session once, then asks to sign in again |
| 401 | `account_gone` | token valid but no `learner` row (deleted elsewhere): signs out, keeps local data. Not returned by `PUT /v1/me` or `DELETE /v1/me` |
| 413 | `too_large` | halves the batch and retries |
| 426 | `app_too_old` | stops sync, shows notice |
| 5xx | `server_error` | retries with back-off |

## `PUT /v1/me`

Called once right after every sign-in. Creates the `learner` row if missing
and links the install (FR-017). Idempotent.

Request: `{"install_id": "<uuid>"}`

Response 200:

```json
{
  "learner_id": "<uuid>",
  "summary": { "days_done": 12, "active_tracks": ["go", "kubernetes"], "last_day": "2026-10-28" }
}
```

`days_done` counts distinct `local_day` with a done `daily_session`.
`last_day` is the `YYYY-MM-DD` learner day of the learner's latest review, or
`null` when they have none (014 FR-051). The app uses the summary for the
FR-012 choice.

## `POST /v1/sync`

Uploads a batch. All-or-nothing: one transaction, serialised per learner with
`pg_advisory_xact_lock`. On 200 the app marks every row it sent as synced
(data-model "Marking synced"). Re-sending any part of a batch is harmless
(FR-008, SC-002).

Request (each array at most 500 items; body at most 1 MiB):

```json
{
  "install_id": "<uuid>",
  "time_zone": { "zone": "Europe/Berlin", "since": 1790000000000 },
  "active_tracks": [ { "track": "go", "goal": "refresh", "position": 0 } ],
  "reviews": [ {
    "id": "<uuid>", "card_id": "go-L2-03-errors-wrapping-q04", "track": "go",
    "local_day": "2026-09-28", "answered_at": 1790000000000,
    "verdict": "pass", "overruled": false, "overruled_at": null,
    "self_graded": false, "ms_taken": 5400, "bundle_version": "2026-09-27.e81a8f3"
  } ],
  "sessions": [ {
    "id": "<uuid>", "local_day": "2026-09-28", "card_ids": ["…"],
    "created_at": 1790000000000, "done_at": null, "time_zone": "Europe/Berlin"
  } ],
  "track_events": [ {
    "id": "<uuid>", "kind": "goal_change", "track": "go",
    "old_goal": "learn", "new_goal": "refresh",
    "at": 1790000000000, "local_day": "2026-09-28"
  } ]
}
```

- Times are epoch milliseconds (device clock); `local_day` is `YYYY-MM-DD` as
  recorded on the device and stored as `date` without any zone conversion.
- `time_zone` is omitted when it equals the last zone the server confirmed
  (FR-013). `active_tracks` is always sent (at most 3 rows).
- Validation at this boundary: UUID ids, enums, day format, non-empty ids,
  `ms_taken >= 0`. Any invalid item rejects the batch with 400.
- Server-side effects: upserts per data-model; `learner.app_version`,
  `platform`, `last_sync_at` updated (FR-015); install row upserted and linked
  to the learner if unlinked.

Response 200: `{}`.

## `GET /v1/me/export`

Everything needed for a restore (US3). No paging: a learner at 90 days holds
about 1,080 reviews (12 a day, `001 plan.md:9`), a few hundred KB of JSON
(assumed row size, research.md section 1).

Response 200:

```json
{
  "active_tracks": [ … ],
  "reviews": [ … same shape as upload, reviews of record only … ],
  "sessions": [ … ],
  "track_events": [ … ],
  "time_zone": "Europe/Berlin"
}
```

## `DELETE /v1/me/data`

Deletes every learner-owned row but keeps the `learner` row and account. Used
only when the learner chooses "keep this phone" in FR-012, followed by a full
upload. Response 204.

## `DELETE /v1/me`

Hard delete (FR-006, SC-007):

1. In one transaction, `DELETE FROM learner WHERE id = sub`; cascades remove
   every learner-owned row and clear `install.learner_id`.
2. Then `DELETE <SUPABASE_URL>/auth/v1/admin/users/<sub>` with header
   `apikey: <SUPABASE_SECRET_KEY>`, so the same sign-in method creates a new,
   empty account (US4 independent test). A 404 counts as done.

If step 2 fails the API answers 502; rows are already gone, and the app
retries the whole call, which is idempotent. Response 204.

## `GET /healthz`

No auth. 200 when the pool can `SELECT 1`.

## `GET /v1/content/manifest`, `GET /v1/content/{bank_version}/tracks/{slug}`, `OPTIONS /v1/*`

No auth, no version check: the web client's content routes and the CORS
preflight (`WEB_ORIGIN`), specified in
[012 contracts/content-api.md](../../012-web-client/contracts/content-api.md).

## `POST /v1/report`

Optional auth (a missing, invalid or expired token stores the report as
anonymous), no version check. A learner reports a problem with a card; the
API stores a `problem_report` row, then emails the owner. Request, rules,
responses (202, 400, 413, 415, 422 `unknown_card`, 429 `rate_limited` after
10 per client key per hour) and side effects are specified in
[014 contracts/problem-api.md](../../014-redesign/contracts/problem-api.md).
