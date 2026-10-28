# Serve per-user daily activity totals

_Review Room · distributed · 9 min · 7 issues_

## The PR
**metrics: GET /metrics/users/:id/daily**

> Product wants a per-user "your day" activity panel in the customer dashboard: sessions, event counts by type, and a recent activity list. This adds `GET /metrics/users/:id/daily`, which aggregates the last day of activity from the `events` table with three small queries and returns one JSON document. The handler is mounted behind our standard API auth. A test seeds events for two users and checks the counts. Customer-data endpoints have a stricter review checklist, so tagging you.

## System context
- **Product**: B2B SaaS. Each customer org has many end users, and org admins open the dashboard to view their own users. Dashboard tiles auto-refresh every 30 s while open; about 9,000 dashboards are open at peak.
- **Service**: Node.js 22, TypeScript, `node:http`, `pg` pool of 20 connections per process.
- **Auth middleware** resolves the API token or session to `(orgId, userId, role)` and attaches it to the request. It does not check path parameters.
- **`events` table**: on the OLTP primary. 2.4 B rows, ~6 k inserts/s. Columns: id, user_id, type, ip, user_agent, payload (JSONB, may contain form inputs), created_at. Indexes: primary key and `(created_at)`. A read replica exists with < 2 s lag.
- **Users** span 40 countries; each user has an IANA timezone in `users.tz`. Product's spec says "today so far, in the user's local day".
- **Privacy policy**: dashboards may show aggregate activity; raw IP and user agent are restricted to the security team.
- **SLO**: dashboard API p99 < 500 ms; primary DB CPU must stay < 60 %.

## Files changed
- `pr/daily.ts`: event and summary types, the `Store` interface, and the handler.
- `pr/memory.ts`: in-memory `Store` that mirrors the three SQL queries.
- `pr/daily.test.ts`: author test.

## Your task
Timebox: 9 minutes. Leave review comments. For each, give:
- severity;
- the failure scenario: whose data leaks or is wrong, or what happens to the primary;
- a test that proves it.

Then propose the target design in 3 lines.

## Rules of the round
- Assume the SQL behind each `Store` method runs as a separate statement on the primary.
- You may ask about the dashboard's freshness needs; "within 5 minutes is fine" is the answer.
- Run `node --test "01-review-room/09-*/**/*.test.ts"` from `skill_streak_labs/node/`.
