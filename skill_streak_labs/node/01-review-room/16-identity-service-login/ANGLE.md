# Delegate login lookups to the identity service: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/login.ts`: the new login handler on top of identity-service.
- `pr/identity.ts`: the identity-service client and types (from the auth team's package, inlined).
- `pr/userstore.ts.deleted`: the previous login path, deleted by this PR, shown in full for comparison.
- `pr/login.test.ts`: the author's tests.

## Run

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/16-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> The auth team's identity-service client is finally stable, and they own the user lifecycle now, so this moves our login lookup onto it and deletes our own `userstore.ts` bookkeeping (-212 lines). Login now fetches the user by email from identity-service, checks the password hash, and creates a session. I kept lockout (5 failures) since that's ours. Tests cover success, a wrong password and lockout. This is the last review I want before merging; we'd like to drop write access to the local `users` table next sprint.
- **Service:** `storefront-api` (Node 22). Login gets 60 req/s normally and 600 req/s during marketing pushes; 12 pods behind a load balancer, one Node process each. Deploys happen several times a day.
