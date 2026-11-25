# Authenticate mobile clients with bearer tokens: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/jwt.go`: token parsing, signature check (RS256/HS256) and expiry check.
- `pr/middleware.go`: the HTTP middleware, the context accessor and a `RequireRole` helper.
- `pr/middleware_test.go`: the author's tests.

## Run

Then write `pr/review_test.go` with those tests and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/11-bearer-token-auth/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> We're cutting over from session cookies to JWTs so the mobile apps can stop doing the cookie-jar dance. This adds a middleware that reads the bearer token, verifies it against the auth service's published keys, and puts the user on the request context. I kept it dependency-free (no jwt library) since we only need RS256 verification and it's ~150 lines. I also handled key rotation so nobody gets logged out mid-rotation. Tests cover the happy path, a missing token and an expired token. Plan is to put it in front of `/api/*` behind the `jwt_auth` flag next week.
- **Service:** `accounts-api` (Go), serves profile, settings and admin endpoints for web and mobile. About 3,000 requests/s at peak, 8 pods behind an L7 load balancer.
