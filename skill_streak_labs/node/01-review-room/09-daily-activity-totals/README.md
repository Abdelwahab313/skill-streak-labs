# Serve per-user daily activity totals

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 9 min · 7 issues_

## Scenario
Product wants a per-user daily activity view in the customer dashboard. PR adds `GET /metrics/users/:id/daily` aggregating 24 hours of activity from several DB queries. Customer-data endpoints have stricter review rules.

## Issues planted in `pr/`
1. **IDOR across customers** — the handler never reads the caller's `(orgId, userId, role)`, and the auth middleware doesn't check path parameters. Any org admin (or any token) can request `/metrics/users/:id/daily` for a user of another customer org.
2. **Raw PII in the response** — `recent` returns full event rows: `ip`, `userAgent` and `payload` (which may contain form inputs). The privacy policy restricts IP and user agent to the security team, and dashboards may show aggregates only. Every org admin now sees them.
3. **Wrong window** — `new Date(to.getTime() - DAY_MS)` is a rolling 24 h, not "today so far, in the user's local day" (`users.tz`). At 15:00 UTC a UTC user's "today" includes yesterday evening's events; a user in Riyadh sees a day that starts at 03:00 local. On DST days the local day is 23 or 25 h, so never add 24 h even after switching to local midnight.
4. **Heavy aggregation on the OLTP primary** — three statements per request on a 2.4 B-row table with only a `(created_at)` index. Each query range-scans the last 24 h of the index, about 518 M entries at 6 k inserts/s, to find one user's rows. With 9,000 dashboards refreshing every 30 s that's ~300 requests and ~900 such scans per second against a primary that must stay under 60 % CPU. Needs a `(user_id, created_at)` index at least, the read replica, and precomputed rollups.
5. **Sections don't come from one snapshot** — the three statements run separately while 6 k rows/s arrive. A `session_start` inserted between `countSessions` and `countByType` makes `sessions` disagree with `eventsByType.session_start`, and `recent` can disagree with the counts. (`totalEvents` is computed from `eventsByType`, so that pair always agrees.) Use one read-only `REPEATABLE READ` transaction, or one query, or read a rollup.
6. **Sequential queries, no cancellation** — the three independent queries are awaited one after another (latencies add up against the 500 ms p99), and no `AbortSignal` or statement timeout is passed down. When the tab closes or the tile refreshes (`req` emits `'close'`), the queries keep running on the primary and hold pool connections.
7. **Nothing caches a 30 s poll** — product accepts 5 minutes of staleness, yet every tile refresh recomputes everything. No `Cache-Control`/`ETag`, no server-side cache keyed by user and local day.

Target design in 3 lines: a rollup job (or incremental counter) writes `user_daily_activity(user_id, local_date, type, count)` from the event stream; the endpoint checks org ownership, computes the user's local date, reads one rollup row set from the replica, and returns aggregates only; responses carry `Cache-Control: private, max-age=60` (and a short server cache) within the 5-minute freshness budget.

## How to test it here
Write `pr/review.test.ts` (`node:test` against a real `node:http` server on port 0; `now` pinned to 2026-10-14 15:00 UTC; `MemStore` or small store fakes) and run `node --test "01-review-room/09-*/**/*.test.ts"` from `skill_streak_labs/node/`. Each test below fails on the PR as submitted.
- `other org's user is forbidden` — needs the seam your fix introduces: the PR never reads a caller, so add a `withCaller(req, { orgId, userId, role })` helper (and an org lookup on the store) with the fix. Caller is an admin of org A, path names a user of org B — expect 403 or 404 (the PR returns 200 for any request).
- `today so far, not a rolling 24 h` — UTC user; events at 2026-10-13 20:00 UTC (yesterday) and 14:00 UTC today — `totalEvents` is 1 (the PR counts 2).
- `no raw PII` — an event with an IP, a user agent and a payload — the response contains none of them.
- `sections come from one snapshot` — a store wrapper whose `countSessions` pushes a `session_start` event after counting — `sessions === eventsByType.session_start` and `recent.length === totalEvents`.
- `client disconnect cancels queries` — a store whose `countSessions` records the `AbortSignal` it receives and takes 300 ms; abort the fetch after 20 ms — the store's signal is aborted (the PR passes none).
- `cacheable for 5 minutes` — `cache-control` has a `max-age`.
- After the fix adds the user's timezone: `uses user timezone` — user in `Asia/Riyadh` (UTC+3, no DST), `now` = 2026-10-14 21:30 UTC (00:30 local on the 15th); an event at 20:30 UTC (23:30 local, the 14th) is excluded and one at 21:10 UTC (00:10 local) is included. `DST day is 23 hours` — `America/New_York` on 2026-03-08: the window is 05:00 UTC to 04:00 UTC the next day.

## What a good fix looks like
- Look up the target user's org and timezone; 404 unless it's the caller's org (and the caller's role may view it).
- Return aggregates only; never `ip`, `userAgent` or `payload`.
- Day bounds from the user's zone (compute local midnight with `Intl.DateTimeFormat` offsets or a timezone library; Node 22 has no `Temporal`); never `+ 24h`.
- Rollups maintained by a job or consumer, read from the replica; if querying raw events, a `(user_id, created_at)` index, one snapshot, `Promise.all` for independent reads, and an `AbortSignal` tied to `req` plus a statement timeout.
- `Cache-Control: private, max-age=60` plus a short per-user server cache.

## Review comment drafts
- **blocker**: no org check on `:id`; any customer can read another customer's users' activity.
- **blocker**: `recent` returns raw IP, user agent and payload to org admins, which the privacy policy forbids. Return aggregates only.
- **major**: the window is a rolling UTC 24 h, not the user's local "today so far"; users in most of the 40 countries see the wrong day.
- **major**: three scans of the last 24 h (≈518 M index entries each, with only a `created_at` index) per tile refresh on the primary, ×300 req/s. Use rollups on the replica.
- **minor**: the three queries aren't one snapshot, run serially, and can't be cancelled.
- **minor**: no caching, though 5 minutes of staleness is fine.

Verdict: block on the first two.

## Interview follow-ups
- Precompute vs on demand? Precompute for fixed windows like "today"; on demand only with tight indexes and caching.
- How do late-arriving events affect rollups? Recompute recent windows, or apply corrections as they arrive with a watermark.
- Why the replica? It isolates OLTP from read-heavy work; < 2 s lag is well inside the 5-minute freshness budget.
- How do you handle DST? Location-aware date math only: midnight to next midnight in the user's zone.
- Node-specific: why is a JS `Date` a trap here? It is a UTC instant with only host-local helpers; another zone's midnight needs `Intl` or a timezone library.
