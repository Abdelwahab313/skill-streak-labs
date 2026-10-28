# Make the charge endpoint safe to retry

_Review Room · payments · 12 min · 6 issues_

## The PR
**charges: Idempotency-Key middleware**

> Last week support flagged three customers who were double-charged when the mobile app retried `POST /v1/charges` after a flaky network. The app already sends an `Idempotency-Key` header (a UUID per checkout attempt), but the server ignored it. This middleware stores the response the first time a key is seen and replays it on retries, so the charge handler runs once. Replays carry an `Idempotent-Replayed: true` header for debugging. Requests without a key behave exactly as before, so older app versions are unaffected. Tests cover replay and pass-through.

## System context
- **payments-api** (Node.js 22, TypeScript, `node:http`): 12 instances (one process each) behind a round-robin load balancer, no sticky sessions. Rolling deploys happen 3–5 times a day.
- **Mobile app retry policy**: timeout after 8 s, then up to 3 retries with 1 s / 2 s / 4 s backoff. Users also double-tap "Pay". Keys are generated per device, client-side.
- **Charge handler**: awaits the PSP (p99 5 s) and writes the charge row. On success it returns `201 Created` with a `Location` header; card declines return `402`; PSP outages return `503`.
- **Multi-tenant API**: merchants call the same endpoint with their own API keys; the merchant id is attached to the request after auth.
- **Redis** is available (the same cluster the rate limiter uses) if needed.
- Charges at peak: 1,800 req/s.

## Files changed
- `pr/middleware.ts`: the middleware (it wraps `res.write`/`res.end` to capture the response) and an in-memory `MemoryStore`.
- `pr/middleware.test.ts`: replay and pass-through tests.

## Your task
Timebox: 12 minutes. Leave review comments. For each, give:
- severity;
- the exact sequence of requests (timing, instance, key, body) that still double-charges, leaks data, or wedges a customer;
- a test that proves it.

End with your verdict and the minimum change set before this ships.

## Rules of the round
- Assume the middleware is mounted directly in front of the charge handler, after auth.
- You may ask about client behaviour; System context is the answer.
- Run `node --test "01-review-room/06-*/**/*.test.ts"` from `skill_streak_labs/node/`.
