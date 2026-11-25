# Delegate login lookups to the identity service: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/login.go`: the new login handler on top of identity-service.
- `pr/identity.go`: the identity-service client and types (from the auth team's package, inlined).
- `pr/userstore.go.deleted`: the previous login path, deleted by this PR, shown in full for comparison.
- `pr/login_test.go`: the author's tests.

## Run

Then write `pr/review_test.go` and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/16-identity-service-login/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> The auth team's identity-service client is finally stable, and they own the user lifecycle now, so this moves our login lookup onto it and deletes our own `userstore.go` bookkeeping (-212 lines). Login now fetches the user by email from identity-service, checks the password hash, and creates a session. I kept lockout (5 failures) since that's ours. Tests cover success, a wrong password and lockout. This is the last review I want before merging; we'd like to drop write access to the local `users` table next sprint.
- **Service:** `storefront-api` (Go). Login gets 60 req/s normally and 600 req/s during marketing pushes; 12 pods behind a load balancer. Deploys happen several times a day.
