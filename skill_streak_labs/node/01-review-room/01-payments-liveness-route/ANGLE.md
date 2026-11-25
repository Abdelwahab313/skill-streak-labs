# Expose a liveness route for payments: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/health.ts`: new `Checker` handler that checks Postgres and the PSP and returns JSON status.
- `pr/router.ts`: mounts `GET /health` on the public router next to the charge routes.
- `pr/health.test.ts`: unit tests for the handler and the router.

## Run

Run `node --test "01-review-room/01-*/**/*.test.ts"` from `skill_streak_labs/node/`. The author's tests pass; your job is to find what they don't cover.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **payments-api**: Node.js 22 service (`node:http`, TypeScript), 12 instances behind an AWS ALB in two AZs, ~1,800 charge requests/s at peak.
- **Postgres**: one primary (RDS, Multi-AZ) plus one read replica, reached through a `pg` pool; failover takes 30–60 s.
- **Auth**: every route on the public listener sits behind `requireToken` (service bearer tokens). The ALB health checker sends no headers.
- a `node:test` test that would fail on this code and pass once fixed.
