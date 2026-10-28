# Authenticate mobile clients with bearer tokens

_Review Room · security · 12 min · 5 issues_

## The PR

**Authenticate mobile clients with bearer tokens (#2214)**

> We're cutting over from session cookies to JWTs so the mobile apps can stop doing the cookie-jar dance. This adds a middleware that reads the bearer token, verifies it against the auth service's published keys, and puts the user on the request. I kept it dependency-free (no `jsonwebtoken`/`jose`) since we only need RS256 verification and `node:crypto` does it in a few lines. I also handled key rotation so nobody gets logged out mid-rotation. Tests cover the happy path, a missing token and an expired token. Plan is to put it in front of `/api/*` behind the `jwt_auth` flag next week.

## System context

- **Service:** `accounts-api` (Node 22, plain `node:http` handlers), serves profile, settings and admin endpoints for web and mobile. About 3,000 requests/s at peak, 8 pods behind an L7 load balancer, one Node process per pod.
- **Auth service** (owned by the identity team) issues access tokens signed RS256 with a 24-hour expiry. It publishes public keys as PEM by `kid` at `/.well-known/keys`. The same auth service issues tokens for three other products (`billing`, `partner-portal`, `internal-tools`) from the same keys, distinguished by `aud`.
- **Key cache:** `accounts-api` refreshes the key set every 10 minutes.
- **Roles:** `member`, `support` and `admin`. Admin endpoints can refund orders and impersonate users.
- **Other middleware:** a legacy session middleware still runs on some routes during the cutover.
- **SLA:** 99.95% availability, p99 under 150 ms. A security incident on admin endpoints is a P1.

## Files changed

- `pr/jwt.ts`: token parsing, signature check (RS256/HS256) and expiry check.
- `pr/middleware.ts`: the HTTP middleware, the `userFrom` accessor and a `requireRole` helper.
- `pr/respond.ts`: existing shared response helper, unchanged (context only).
- `pr/middleware.test.ts`: the author's tests.

## Your task

Timebox: **12 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete failure scenario: who does what, and what goes wrong.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix.

Then write `pr/review.test.ts` with those tests and run, from `skill_streak_labs/node/`:

```
node --test "01-review-room/11-*/**/*.test.ts"
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- Review the code as submitted; don't assume anything not on the page.
- Rank by impact. A real reviewer has limited attention, so the first two comments matter most.
- Separate "this is broken" from "I'd do it differently".
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
