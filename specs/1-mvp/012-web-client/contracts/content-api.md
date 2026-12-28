# Contract: SkillStreak API v1, 012 additions

Extends [003 contracts/api.md](../../003-api-sync/contracts/api.md) and
[005 contracts/api.md](../../005-instrumentation/contracts/api.md). Tables
are in [data-model.md](../data-model.md). The bundle document shape is the
001 contract, [content-bundle.md](../../001-daily-loop/contracts/content-bundle.md).

## Headers, every route

- `X-Platform` accepts a third value, `web`. The API stores it on the
  install at first sight and on the learner at every sync (003 FR-015).
- The version check: requests with `X-Platform: web` are compared with
  `MIN_WEB_VERSION`; every other request with `MIN_APP_VERSION` (as today).
  An unset variable means no check for that group. `426 app_too_old` is
  unchanged.
- **CORS.** When `WEB_ORIGIN` is set, every `/v1/*` route answers
  `OPTIONS` preflights and adds to every response:

  | Header | Value |
  | --- | --- |
  | `Access-Control-Allow-Origin` | the exact `WEB_ORIGIN` (no wildcard; `Vary: Origin`) |
  | `Access-Control-Allow-Methods` | `GET, POST, PUT, DELETE, OPTIONS` |
  | `Access-Control-Allow-Headers` | `Authorization, Content-Type, X-App-Version, X-Platform, If-None-Match` |
  | `Access-Control-Expose-Headers` | `ETag` |
  | `Access-Control-Max-Age` | `86400` |

  Requests from any other origin get no CORS headers (the browser blocks
  them). No credentials mode: the token travels in `Authorization`.
  `WEB_ORIGIN` unset (mobile-only deployments, tests) means no CORS headers
  and preflights answer `404` as any unknown route does.

## `GET /v1/content/manifest` (new, no sign-in)

The current bank version and its tracks. Not versioned in the URL.

Request headers: none required; `If-None-Match` honoured.

Response 200:

```json
{
  "bank_version": "cs-20260929-1645-import",
  "tracks": [
    { "slug": "go", "cards": 396, "bytes": 468943, "sha256": "…64 hex…" },
    { "slug": "kubernetes", "cards": 402, "bytes": 507165, "sha256": "…" }
  ]
}
```

- `tracks` are the non-held tracks with a bundle row, sorted by slug;
  `cards` and `bytes` come from the row.
- Headers: `ETag: "<bank_version>"`, `Cache-Control: no-cache`,
  `Content-Type: application/json`.
- `304 Not Modified` when `If-None-Match` equals the current `bank_version`.
- `503 {"error":"content_unpublished"}` when `content.bundle` is empty or
  holds more than one `bank_version` (never inside a healthy publish; a
  guard). The client treats it like "API down".

## `GET /v1/content/{bank_version}/tracks/{slug}` (new, no sign-in)

One track's bundle at one version. Immutable when it answers 200.

Response 200: the row's `body`, byte for byte. A **track bundle** is the 001
`Bundle` shape with one track:

```jsonc
{
  "version": "cs-20260929-1645-import",       // equals bank_version for API bundles (spec Decision 8)
  "bank_version": "cs-20260929-1645-import",
  "tracks": ["go"],
  "lessons": [ /* every lesson of the track with a card, in the 001 order */ ],
  "cards": [ /* every card of the track, in the 001 order */ ]
}
```

Headers: `ETag: "<sha256>"`, `Cache-Control: public, max-age=31536000,
immutable`, `Content-Type: application/json`, `Content-Encoding: gzip` when
the request's `Accept-Encoding` includes `gzip` (else identity), `Vary:
Accept-Encoding`.

| Status | Body | When | Client does |
| --- | --- | --- | --- |
| 200 | the bundle | `{bank_version}` is current and `{slug}` has a row | caches by URL |
| 304 | — | `If-None-Match` matches | keeps its copy |
| 404 | `{"error":"not_found"}` | `{slug}` unknown, held, or has no row at the current version | drops the track from its active set for this load (a retired track, 002 `effectiveTracks`) |
| 410 | `{"error":"version_gone","bank_version":"<current>"}` | `{bank_version}` is not the current one | re-reads the manifest once and fetches at the current version |
| 503 | `{"error":"content_unpublished"}` | as the manifest | as "API down" |

Validation: `{bank_version}` must match `^(cs-[0-9]{8}-[0-9]{4}-[a-z0-9-]+|draft-[0-9]+)$`
and `{slug}` `^[a-z][a-z0-9-]*$`; anything else is `404`.

## Why the manifest and bundles carry no token

Content is the same for every learner and is public on the static site's
question card already (007 FR-003). A token would put every learner's
account on the content path and defeat CDN caching; the routes are read-only
and rate-limited by the host, not by the API.

## `bank.py` (010 tooling, extended)

| Command | Change |
| --- | --- |
| `publish <id>` | in step 8, after `build_bundle`, splits `lessons` and `cards` by track and rewrites `content.bundle` (delete all, insert one row per track with `bank_version` = the change set id) in the same transaction; a rollback removes the rows with everything else |
| `bundle [--draft]` (new) | builds the same rows from the draft copy (`DRAFT_URL`) with `bank_version` `draft-<epoch seconds of the newest updated_at>`; `--draft` is the only mode in 012 (production rows come from publish alone) |
| `check` | also asserts: `content.bundle` rows exist, share one `bank_version` equal to `content.json`'s, and their concatenated cards (slug order) deep-equal `content.json`'s `cards`, and their concatenated lessons its `lessons` |

The per-track body is `bank_bundle.bundle_text({version: bank_version,
bank_version, tracks: [slug], lessons: track_lessons, cards: track_cards})` without the trailing
newline, so `bytes` and `sha256` describe the served bytes.

## Config (env, API)

| Variable | Used by | Value |
| --- | --- | --- |
| `WEB_ORIGIN` | CORS | `https://app.<domain>` in production; `http://localhost:5173` (vite dev) or `http://localhost:4173` (vite preview) locally; unset = no CORS |
| `MIN_WEB_VERSION` | version check for `X-Platform: web` | dotted version, optional |

## 003 contract amendment (in place, by the API task)

`003 contracts/api.md` "Every request except `GET /healthz`": `X-Platform`
is `ios`, `android` or `web`; the content routes and the CORS preflight are
added to the route list with "no auth". `learner.platform` in 003
data-model.md gains `web`.
