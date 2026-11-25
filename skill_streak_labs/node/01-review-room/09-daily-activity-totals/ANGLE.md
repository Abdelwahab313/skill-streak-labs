# Serve per-user daily activity totals: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/daily.ts`: event and summary types, the `Store` interface, and the handler.
- `pr/memory.ts`: in-memory `Store` that mirrors the three SQL queries.
- `pr/daily.test.ts`: author test.

## Run

Run `node --test "01-review-room/09-*/**/*.test.ts"` from `skill_streak_labs/node/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

**metrics: GET /metrics/users/:id/daily**
> Product wants a per-user "your day" activity panel in the customer dashboard: sessions, event counts by type, and a recent activity list. This adds `GET /metrics/users/:id/daily`, which aggregates the last day of activity from the `events` table with three small queries and returns one JSON document. The handler is mounted behind our standard API auth. A test seeds events for two users and checks the counts. Customer-data endpoints have a stricter review checklist, so tagging you.
- **Service**: Node.js 22, TypeScript, `node:http`, `pg` pool of 20 connections per process.
- **Auth middleware** resolves the API token or session to `(orgId, userId, role)` and attaches it to the request. It does not check path parameters.
