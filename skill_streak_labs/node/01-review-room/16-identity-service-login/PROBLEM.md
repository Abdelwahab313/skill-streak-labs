# Delegate login lookups to the identity service

_Review Room · api · 25 min · 6 issues_

## The PR

**Login: look users up in identity-service (#3378)**

> The auth team's identity-service client is finally stable, and they own the user lifecycle now, so this moves our login lookup onto it and deletes our own `userstore.ts` bookkeeping (-212 lines). Login now fetches the user by email from identity-service, checks the password hash, and creates a session. I kept lockout (5 failures) since that's ours. Tests cover success, a wrong password and lockout. This is the last review I want before merging; we'd like to drop write access to the local `users` table next sprint.

## System context

- **Service:** `storefront-api` (Node 22). Login gets 60 req/s normally and 600 req/s during marketing pushes; 12 pods behind a load balancer, one Node process each. Deploys happen several times a day.
- **Local `users` table:** `id bigint` primary key. Sessions, orders, addresses and carts all reference it, and a backfilled `identity_id uuid` column maps each row to identity-service.
- **identity-service** (owned by the auth team): p50 8 ms, p99 120 ms. It had two 10–20 minute incidents in the last quarter, where calls hung until the client gave up. Emails are stored exactly as the user typed them at signup. Its status values: `active`, `suspended`, `pending_verification`, `deleted`. It does not enforce lockout or record audit events; the auth team's docs say "callers own login policy".
- **Security:** login is a top credential-stuffing target. Trust & Safety suspends about 200 fraud accounts a week. Audit logs of login events are a SOC 2 control.
- **SLA:** login availability is 99.95%.

## Files changed

- `pr/login.ts`: the new login handler on top of identity-service.
- `pr/identity.ts`: the identity-service client and types (from the auth team's package, inlined).
- `pr/userstore.ts.deleted`: the previous login path, deleted by this PR, shown in full for comparison.
- `pr/login.test.ts`: the author's tests.

## Your task

Timebox: **25 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete failure scenario: which user, attacker or incident triggers it, and what happens.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix.

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/16-*/**/*.test.ts"
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- A refactor that deletes code is a behaviour change until proven otherwise. Diff the old behaviour against the new behaviour line by line.
- Consider what happens when the new dependency is slow and when it is down.
- Propose a rollout plan, not only code fixes.
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
