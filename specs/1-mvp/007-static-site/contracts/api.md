# Contract: SkillStreak API v1, 007 addition

Extends [003 contracts/api.md](../../003-api-sync/contracts/api.md) and
[005 contracts/api.md](../../005-instrumentation/contracts/api.md). One new
route, called by a browser form on the static site, not by the app.

## `POST /v1/beta/signup` (new, no sign-in, no app headers)

Stores a beta sign-up (spec FR-011). Unlike every other route it is called
by a browser navigation, so it takes a form body and answers with redirects,
never JSON. It sits outside both `authed` and the 426 `versionOK` wrapper
(005 contracts, "No 401"): a browser sends no `X-App-Version`.

Request:

```http
POST /v1/beta/signup HTTP/1.1
Content-Type: application/x-www-form-urlencoded

email=Someone%40Example.com&source=team&website=
```

| Field | Rule |
| --- | --- |
| `email` | trimmed, lower-cased; 3–254 chars, exactly one `@`, at least one `.` after it. Otherwise invalid |
| `source` | stored only if it matches `^[a-z0-9-]{1,32}$`; otherwise stored as null. Never invalid |
| `website` | the honeypot. Must be absent or empty; anything else is a silent drop |
| body | at most 4 KiB (`http.MaxBytesReader`) |

Server effects on a valid, non-dropped request, one statement:

```sql
INSERT INTO beta_signup (email, source) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING;
```

Responses. `SITE_URL` is the API's configured site origin, no trailing slash:

| Case | Status | `Location` |
| --- | --- | --- |
| stored, or already stored | 303 | `<SITE_URL>/beta/done` |
| honeypot filled, or 6th+ request from one address within 60 s | 303 | `<SITE_URL>/beta/done` (nothing stored) |
| invalid email | 303 | `<SITE_URL>/beta?error=1` |
| body over 4 KiB | 413 | `{"error":"too_large"}` |
| content type not `application/x-www-form-urlencoded` | 415 | `{"error":"unsupported_media_type"}` |
| database error | 500 | `{"error":"server_error"}` |

Rate limiter: in memory, keyed by the first value of `X-Forwarded-For` when
present, else the remote socket address; a sliding window of 60 s and a
limit of 5; entries older than 60 s are pruned on each call. The key is
never written to a row, a log line or a response.

Logging: one line per request with the outcome (`stored`, `duplicate`,
`invalid`, `dropped`, `limited`) and no field values.

## Config (env, API)

| Variable | Value |
| --- | --- |
| `SITE_URL` | the site origin, e.g. `https://<site domain>`; `http://localhost:4321` in development. Required: `api serve` exits at boot if unset |

## Table

```sql
CREATE TABLE beta_signup (
  email       text PRIMARY KEY,
  source      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE beta_signup ENABLE ROW LEVEL SECURITY;
```

No `learner_id`, no `install_id`, no address, no user agent. 003's
deletion check (tables with a cascading `learner_id` FK) is unaffected.

## Founder-run reads (no route)

```sql
SELECT email, source, created_at FROM beta_signup ORDER BY created_at;
SELECT source, count(*) FROM beta_signup GROUP BY 1 ORDER BY 2 DESC;
DELETE FROM beta_signup WHERE email = lower($1);
```
