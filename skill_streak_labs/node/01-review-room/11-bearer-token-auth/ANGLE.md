# Authenticate mobile clients with bearer tokens: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/jwt.ts`: token parsing, signature check (RS256/HS256) and expiry check.
- `pr/middleware.ts`: the HTTP middleware, the `userFrom` accessor and a `requireRole` helper.
- `pr/respond.ts`: existing shared response helper, unchanged (context only).
- `pr/middleware.test.ts`: the author's tests.

## Run

Then write `pr/review.test.ts` with those tests and run, from `skill_streak_labs/node/`:

```
node --test "01-review-room/11-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> We're cutting over from session cookies to JWTs so the mobile apps can stop doing the cookie-jar dance. This adds a middleware that reads the bearer token, verifies it against the auth service's published keys, and puts the user on the request. I kept it dependency-free (no `jsonwebtoken`/`jose`) since we only need RS256 verification and `node:crypto` does it in a few lines. I also handled key rotation so nobody gets logged out mid-rotation. Tests cover the happy path, a missing token and an expired token. Plan is to put it in front of `/api/*` behind the `jwt_auth` flag next week.
- **Service:** `accounts-api` (Node 22, plain `node:http` handlers), serves profile, settings and admin endpoints for web and mobile. About 3,000 requests/s at peak, 8 pods behind an L7 load balancer, one Node process per pod.
- **Other middleware:** a legacy session middleware still runs on some routes during the cutover.
