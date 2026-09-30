# Contract: SkillStreak API v1, 005 additions

Extends [003 contracts/api.md](../../003-api-sync/contracts/api.md). Tables are in
[data-model.md](../data-model.md). Unchanged 003 rules (headers, error body
`{"error": "<code>"}`, the 426 version check) apply unless stated.

## `POST /v1/install/sync` (new, no sign-in)

Uploads install-only done records (FR-001) and payer-signal records (FR-021)
for one install. The app calls it from `apps/mobile/src/sync.ts` whether or not
a learner is signed in (FR-003). It is all-or-nothing, one transaction, like
`POST /v1/sync`: on 200 the app marks every row it sent.

Headers: `X-App-Version`, `X-Platform`. No `Authorization`, and one is ignored
if sent.

Request (each array at most 500 items; body at most 1 MiB):

```json
{
  "install_id": "<uuid>",
  "days": [
    { "local_day": "2026-12-21", "done_at": 1797840000000, "time_zone": "Europe/Berlin" },
    { "local_day": "2026-09-20", "done_at": 1789891200000, "time_zone": null }
  ],
  "signals": [
    { "id": "<uuid>", "kind": "fake_door_tap",    "door": "pro",  "at": 1797840000000 },
    { "id": "<uuid>", "kind": "fake_door_invite", "door": "team", "email": "a@b.example", "at": 1797840000000 },
    { "id": "<uuid>", "kind": "work_domain",      "domain": "acme.example", "at": 1797840000000 }
  ]
}
```

Validation (FR-002). Any failure rejects the whole batch with 400:

| Field | Rule |
| --- | --- |
| `install_id` | UUID |
| `days[].local_day` | `YYYY-MM-DD` (Go `time.DateOnly`), stored as `date` with no zone conversion |
| `days[].done_at` | epoch ms, `> 0` |
| `days[].time_zone` | a non-empty string, or `null` (sessions saved before 003). An empty string is rejected. Not checked against the IANA database; the device sends what it recorded |
| a `local_day` repeated inside one batch | 400 (the device has one session per day) |
| `signals[].id` | UUID |
| `signals[].kind` | `fake_door_tap`, `fake_door_invite` or `work_domain` |
| `door` | `pro` or `team`; required for the two door kinds, absent for `work_domain` |
| `email` | required only for `fake_door_invite`; 3–254 chars with one `@` |
| `domain` | required only for `work_domain`; 1–253 chars, no `@` |
| `signals[].at` | epoch ms, `> 0` |

Server effects, in one transaction:

1. `INSERT INTO install (id) … ON CONFLICT DO NOTHING` (never changes a link).
2. `install_day_done`: `ON CONFLICT (install_id, local_day) DO NOTHING`.
3. `payer_signal`: `ON CONFLICT (id) DO NOTHING`. Emails and domains are
   stored lower-cased.

An erased install is accepted and stored like any other (FR-025). The report
excludes it.

Responses:

| Status | Body | App does |
| --- | --- | --- |
| 200 | `{}` | marks the sent rows (`install_synced = 1`, `payer_signal.synced = 1`) |
| 400 | `{"error":"bad_request"}` | logs; rows stay unsent |
| 413 | `{"error":"too_large"}` | halves the batch and retries (as 003) |
| 426 | `{"error":"app_too_old"}` | as 003: stops sync, shows the notice |
| 5xx | `{"error":"server_error"}` | back-off retry (as 003) |

No 401: the route has no token check. The 426 check moves out of `authed`
(`api/auth.go:19-22`) into a small `versionOK` wrapper that both use;
`versionOK` picks the variable by platform, `MIN_WEB_VERSION` for
`X-Platform: web` and `MIN_APP_VERSION` for everything else (012).

## `DELETE /v1/me` (changed)

003 steps, with 005 additions in bold:

1. One transaction: lock the learner; **set `install.erased_at = now()` for every
   install linked to the learner and collect their ids; delete their
   `install_day_done` and `payer_signal` rows**; `DELETE FROM learner` (cascade,
   clears the links). (FR-025)
2. **PostHog deletion of every pending install, this learner's and any left
   from earlier failures (FR-026, FR-027):**
   `POST <POSTHOG_HOST>/api/projects/<POSTHOG_PROJECT_ID>/persons/bulk_delete/`
   with headers `Authorization: Bearer <POSTHOG_PERSONAL_API_KEY>` and
   `Content-Type: application/json`, and body
   `{"distinct_ids": ["<install uuid>", …], "delete_events": true}`, at most
   1000 ids per request, oldest `erased_at` first, and a client timeout of 5 s.
   - **Accepted** means a 2xx response whose `deletion_errors` is empty or
     missing. The API then sets `posthog_deleted_at = now()` for those ids.
     `persons_found: 0` counts as accepted, since the install sent nothing.
   - **Anything else** (non-2xx, a non-empty `deletion_errors`, a timeout, a
     network error, or `POSTHOG_*` env unset): the API logs it and leaves the
     installs pending. **The response to the learner does not change.**
3. `DELETE <SUPABASE_URL>/auth/v1/admin/users/<sub>` as in 003. If it fails,
   the API answers 502 and the app retries. The retry finds no linked installs
   in step 1, runs step 2 again for whatever is still pending, and then step 3.

Response: 204, or 502 only for step 3.

## Config (env, API and report)

| Variable | Used by | Value |
| --- | --- | --- |
| `POSTHOG_HOST` | API (deletion), report | private host, `https://eu.posthog.com` (research.md section 4) |
| `POSTHOG_PROJECT_ID` | API, report | numeric id of the **beta** project in production; the dev project id in a dev API environment |
| `POSTHOG_PERSONAL_API_KEY` | API, report | personal key (`phx_…`) with person write and query read |

If any of the three is unset, the API skips step 2 and installs stay pending.
The report refuses to run without them. The founder runs the report against
the production database and the beta project only, so dev installs never reach
cohort data (FR-016).

## Exclusion list: no HTTP route

`cohort_exclusion` (FR-009) has no endpoint. It is edited only with the
founder-run `api exclude add|remove|list` commands against the production
database (plan.md "Founder-run commands").

## App → PostHog (public ingestion, via the SDK)

| Setting | Value |
| --- | --- |
| Project token | `EXPO_PUBLIC_POSTHOG_KEY` (`phc_…`), inlined at build time. It holds the dev project's token for development builds (`expo run:android` with the variable in the founder's shell) and the beta project's token only in the beta build's environment. 009 owns that build profile; there is no `eas.json` yet. Unset (jest) → client created with `disabled: true` (FR-016) |
| Host | `https://eu.i.posthog.com` (constant in `analytics.ts`) |
| Events | `daily_session_done {local_day, done_at, time_zone}` (`time_zone` may be `null`), captured at the first sync trigger after the day is done; `install_linked {learner_id}` (FR-017) |

## Report → PostHog (private API)

`POST <POSTHOG_HOST>/api/projects/<POSTHOG_PROJECT_ID>/query/`, Bearer personal
key, body:

```json
{ "query": { "kind": "HogQLQuery", "query": "SELECT distinct_id, event, properties.local_day, properties.done_at, properties.time_zone, properties.learner_id, timestamp FROM events WHERE event IN ('daily_session_done', 'install_linked') ORDER BY timestamp, uuid LIMIT 10000 OFFSET 0" } }
```

The report reads `results` (arrays in column order) and repeats with
`OFFSET += 10000` until a page is shorter than 10000 (response shape and paging
assumed, research.md section 5). `done_at` is accepted as a number or a numeric
string.
