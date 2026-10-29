# Serve per-user daily activity totals

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 9 min · 7 issues_

## Scenario
Product wants a per-user daily activity view in the customer dashboard. PR adds `GET /metrics/users/{id}/daily` aggregating 24 hours of activity from several DB queries. Customer-data endpoints have stricter review rules.

## Issues planted in `pr/`
1. **IDOR across customers** — the handler never reads the caller's `(org_id, user_id, role)`, and the auth middleware doesn't check path parameters. Any org admin (or any token) can request `/metrics/users/{id}/daily` for a user of another customer org.
2. **Raw PII in the response** — `Recent` returns full `Event` rows: `ip`, `user_agent` and `payload` (which may contain form inputs). The privacy policy restricts IP and user agent to the security team, and dashboards may show aggregates only. Every org admin now sees them.
3. **Wrong window** — `from := to.Add(-24 * time.Hour)` in UTC is a rolling 24 h, not "today so far, in the user's local day" (`users.tz`). At 15:00 UTC a UTC user's "today" includes yesterday evening's events; a user in Riyadh sees a day that starts at 03:00 local. Local midnight needs `time.LoadLocation(users.tz)` and `time.Date(y, m, d, 0, 0, 0, 0, loc)`; on DST days the local day is 23 or 25 h, so never add 24 h.
4. **Heavy aggregation on the OLTP primary** — three statements per request on a 2.4 B-row table with only a `(created_at)` index. Each query range-scans the last 24 h of the index, about 518 M entries at 6 k inserts/s, to find one user's rows. With 9,000 dashboards refreshing every 30 s that's ~300 requests and ~900 such scans per second against a primary that must stay under 60 % CPU. Needs a `(user_id, created_at)` index at least, the read replica, and precomputed rollups.
5. **Sections don't come from one snapshot** — the three statements run separately while 6 k rows/s arrive. A `session_start` inserted between `CountSessions` and `CountByType` makes `sessions` disagree with `events_by_type["session_start"]`, and `recent` can disagree with the counts. (`total_events` is computed from `events_by_type`, so that pair always agrees.) Use one read-only `REPEATABLE READ` transaction, or one query, or read a rollup.
6. **Sequential queries, request context ignored** — `ctx := context.Background()`, so when the tab closes or the tile refreshes, the queries keep running on the primary and hold pool connections. The three independent queries also run one after another, so their latencies add up against the 500 ms p99.
7. **Nothing caches a 30 s poll** — product accepts 5 minutes of staleness, yet every tile refresh recomputes everything. No `Cache-Control`/`ETag`, no server-side cache keyed by user and local day.

Target design in 3 lines: a rollup job (or incremental counter) writes `user_daily_activity(user_id, local_date, type, count)` from the event stream; the endpoint checks org ownership, computes the user's local date, reads one rollup row set from the replica, and returns aggregates only; responses carry `Cache-Control: private, max-age=60` (and a short server cache) within the 5-minute freshness budget.

## How to test it here
Write `pr/review_test.go` in package `metrics`, reusing `MemStore`, with `Now` pinned to 2026-10-14 15:00 UTC, and run `go test -race ./01-review-room/09-daily-activity-totals/...` from `skill_streak_labs/go/`. Each test below fails on the PR as submitted.
- `TestDaily_OtherOrgsUser_Forbidden` — needs the seam your fix introduces: the PR never reads a caller, so add a context key and `WithCaller(ctx, Caller{OrgID, UserID, Role})` (and an org lookup on the store) with the fix. Caller is an admin of org A, path names a user of org B — expect 403 or 404 (the PR returns 200 for any request).
- `TestDaily_TodaySoFar_NotRolling24h` — UTC user; events at 2026-10-13 20:00 UTC (yesterday) and 14:00 UTC today — `total_events` is 1 (the PR counts 2).
- `TestDaily_NoRawPII` — an event with an IP, a user agent and a payload — the response contains none of them.
- `TestDaily_SectionsFromOneSnapshot` — wrap `MemStore` so `CountSessions` appends a `session_start` event after counting — `sessions == events_by_type["session_start"]` and `len(recent) == total_events` (the PR gives 1 vs 2).
- `TestDaily_ClientGone_CancelsQueries` — a store whose `CountSessions` waits on `ctx.Done()` (1 s fallback); cancel the request context after 10 ms — the store sees the cancellation (the PR's `context.Background()` never cancels).
- `TestDaily_CacheableFor5Minutes` — `Cache-Control` has a `max-age`.
- After the fix adds the user's timezone: `TestDaily_UsesUserTimezone` — user in `Asia/Riyadh` (UTC+3, no DST), `Now` = 2026-10-14 21:30 UTC (00:30 local on the 15th); an event at 20:30 UTC (23:30 local, the 14th) is excluded and one at 21:10 UTC (00:10 local) is included. `TestDaily_DSTDay_Is23Hours` — `America/New_York` on 2026-03-08: the window is 05:00 UTC to 04:00 UTC the next day.

## What a good fix looks like
- Look up the target user's org and timezone; 404 unless it's the caller's org (and the caller's role may view it).
- Return aggregates only; never `ip`, `user_agent` or `payload`.
- Day bounds from the user's location; never `+24h`.
- Rollups maintained by a job or consumer, read from the replica; if querying raw events, a `(user_id, created_at)` index, one snapshot, and `r.Context()` with a statement timeout.
- `Cache-Control: private, max-age=60` plus a short per-user server cache.

## Review comment drafts
- **blocker**: no org check on `{id}`; any customer can read another customer's users' activity.
- **blocker**: `recent` returns raw IP, user agent and payload to org admins, which the privacy policy forbids. Return aggregates only.
- **major**: the window is a rolling UTC 24 h, not the user's local "today so far"; users in most of the 40 countries see the wrong day.
- **major**: three scans of the last 24 h (≈518 M index entries each, with only a `created_at` index) per tile refresh on the primary, ×300 req/s. Use rollups on the replica.
- **minor**: the three queries aren't one snapshot, run serially, and ignore `r.Context()`.
- **minor**: no caching, though 5 minutes of staleness is fine.

Verdict: block on the first two.

## Interview follow-ups
- Precompute vs on demand? Precompute for fixed windows like "today"; on demand only with tight indexes and caching.
- How do late-arriving events affect rollups? Recompute recent windows, or apply corrections as they arrive with a watermark.
- Why the replica? It isolates OLTP from read-heavy work; < 2 s lag is well inside the 5-minute freshness budget.
- How do you handle DST? Location-aware date math only: midnight to next midnight in the user's zone.
