# Expose a liveness route for payments

_Review Room · payments · 10 min · 6 issues_

## The PR
**Add /health to payments-api**

> Platform asked every service to expose a `/health` endpoint so the ALB can drop unhealthy instances and on-call has a single URL to hit at 2am. This adds `GET /health` to payments-api. It reports overall status, the deployed version, and a per-dependency breakdown (Postgres and our PSP) so whoever is paged can see at a glance what is broken. I wired it into the existing router so it gets the same middleware as everything else. Tested locally with `curl` against a running instance and added unit tests for the handler and the router. Platform wants this in before Thursday's ALB migration.

## System context
- **payments-api**: Node.js 22 service (`node:http`, TypeScript), 12 instances behind an AWS ALB in two AZs, ~1,800 charge requests/s at peak.
- **Postgres**: one primary (RDS, Multi-AZ) plus one read replica, reached through a `pg` pool; failover takes 30–60 s.
- **PSP**: external card processor reached over HTTPS. Its account endpoints are rate-limited to 100 requests/minute per API key, and every instance shares one key.
- **ALB target group** (planned config): health check path `/health`, every 5 s, timeout 2 s, unhealthy after 2 failures. The ALB looks at the HTTP status code only.
- **Auth**: every route on the public listener sits behind `requireToken` (service bearer tokens). The ALB health checker sends no headers.
- **SLO**: 99.95 % availability for `POST /v1/charges`, p99 < 400 ms.

## Files changed
- `pr/health.ts`: new `Checker` handler that checks Postgres and the PSP and returns JSON status.
- `pr/router.ts`: mounts `GET /health` on the public router next to the charge routes.
- `pr/health.test.ts`: unit tests for the handler and the router.

## Your task
Timebox: 10 minutes. Review the PR as the senior reviewer. For each comment, give:
- severity (blocker / major / minor / nit);
- the concrete failure scenario (what happens, to whom, when);
- a `node:test` test that would fail on this code and pass once fixed.

Then say whether you would approve, request changes, or block.

## Rules of the round
- You can read everything in `pr/`. The rest of payments-api is not shown; assume it is conventional.
- You may assume the ALB and PSP behave exactly as described in System context.
- Ask (or write down as an assumption) anything about deploy topology or Kubernetes vs ALB before relying on it.
- Run `node --test "01-review-room/01-*/**/*.test.ts"` from `skill_streak_labs/node/`. The author's tests pass; your job is to find what they don't cover.
