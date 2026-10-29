# Expose a liveness route for payments

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · payments · 10 min · 6 issues_

## Scenario
Platform wants every service to expose `/health` so the load balancer can eject unhealthy instances and on-call has one URL to hit. This PR adds it to the payments service.

## Issues planted in `pr/`
1. **The probe is behind auth** — `newRouter` wraps the whole mux, `/health` included, in `requireToken`. The ALB checker sends no headers, so every probe gets 401, which fails the default `200` success matcher. Every target is unhealthy from the moment the new target group goes live. AWS documents what happens next: when all targets in a target group are unhealthy, the ALB **fails open** and routes to all of them. So traffic still flows, but health checking is switched off in practice: a truly dead or wedged instance is never ejected. The author's router test passes only because it sends a token.
2. **Wrong status code** — `handle` never sets `res.statusCode`, so it always returns 200, even with `"status":"down"`. The ALB reads only the status code. Once #1 is fixed, a broken instance still looks healthy.
3. **Shared dependencies in the only probe** — `/health` fails when Postgres or the PSP fails, and both are shared by all 12 instances. A full outage makes every target fail together (the ALB fails open, so ejection buys nothing). A partial or flapping failure (a slow AZ, PSP 429s on some instances, see #4) ejects some instances and pushes their share of 1,800 req/s onto the rest, which can cascade. Liveness should reflect only this process; readiness may check local hard dependencies, with care.
4. **Every probe calls the PSP** — each ALB node checks each target. With 2 AZs there are at least 2 ALB nodes, so probes alone send at least 12 instances × 2 nodes × 12/min = 288 `getBalance` calls a minute against a 100/min quota shared with real traffic. Account endpoints start returning 429, which marks instances down at random (#3). Today the 401 from #1 hides this; it bites as soon as #1 is fixed. If #1 is "fixed" by making the route public, anyone on the internet can also burn the PSP quota.
5. **No deadline** — `ping()` and `getBalance()` are called with no `AbortSignal`. During a 30–60 s RDS failover the promise never settles; the ALB gives up after 2 s, but the pending promise and its socket stay until the driver's own timeout, and every probe adds another. The two checks are also awaited one after the other, so their latencies add up.
6. **Leaks internals on a public route** — `err.message` is returned in the body (DSNs, hostnames, PSP error text), and `version` helps an attacker match known CVEs. Detail belongs in logs or behind auth on an admin port.

## How to test it here
Write `pr/review.test.ts` (`node:test`, a real `node:http` server on port 0 and `fetch`, as in the author's tests; fakes are plain objects) and run `node --test "01-review-room/01-*/**/*.test.ts"` from `skill_streak_labs/node/`. Each test below fails on the PR as submitted.
- `dependency down returns 503` — pinger rejects — expect status 503 (gets 200).
- `hanging dependency responds within budget` — pinger returns a promise that only settles when its `signal` aborts — fetch with `AbortSignal.timeout(1500)` — expect a 503 instead of the fetch aborting (the PR never passes a signal, so it hangs). Close the server with `server.closeAllConnections()` so the hung request doesn't keep the test alive.
- `body has no secrets` — pinger rejects with `connect ECONNREFUSED postgres://payments:pw@db:5432` — assert the body does not contain `postgres://`.
- `reachable without a token` — real `newRouter` with `requireToken`, request with no `Authorization` header — expect anything but 401.
- `does not call PSP` — counting PSP fake — 100 probes — expect 0 calls.
- After the fix (not a failing test: `Checker.handle` ignores the path, so on the PR any `GET /livez` served by it already returns 200): `livez ignores dependencies` — DB fake down — `GET /livez` through the fixed router — expect 200.

## What a good fix looks like
- `/livez`: process-only, no I/O, always 200 while the process can serve. This is what the ALB checks.
- `/readyz` (optional, for deploy gates): Postgres only, `ping(AbortSignal.timeout(500))`, result cached for a few seconds so probes don't fan out to the DB.
- 200 / 503 status codes; body is `{"status":"ok"}` or `{"status":"unavailable"}`. Errors go to logs.
- Probe routes mounted outside `requireToken`, ideally on a separate internal port or listener rule so they are not internet-facing.
- No third-party calls from probes. PSP health comes from real traffic metrics (error rate, latency) and alerts, not from a probe.
- The detailed dependency breakdown on-call wants lives on an authenticated admin endpoint.

## Review comment drafts
- **blocker**: `/health` is inside `requireToken`, and the ALB sends no headers. Every probe gets 401, every target is unhealthy, and the ALB fails open, so it will never eject a dead instance. Mount probes outside auth, on an internal listener.
- **blocker**: once auth is fixed, every probe calls `getBalance`: at least 288 calls/min from 12 instances × 2 ALB nodes against a 100/min shared quota. Real PSP account calls will get 429s. Remove the PSP from the probe.
- **major**: always returns 200, even when down. The ALB reads only the status code. Return 503.
- **major**: one probe checks shared dependencies. A partial DB or PSP problem ejects some instances and overloads the rest. Split `/livez` (process only, used by the ALB) from `/readyz`.
- **major**: no deadline. During a failover each probe leaves a pending promise and a socket behind. Pass `AbortSignal.timeout(500)` and treat the abort as down.
- **minor**: drop `err.message` and `version` from the public body; log them.

Verdict: request changes. The first two comments block the ALB migration this PR exists for.

## Interview follow-ups
- What does an ALB do when every target is unhealthy? It fails open and routes to all targets. Design so a shared dependency outage doesn't mark everything unhealthy in the first place; fail-open is a safety net, not a plan.
- Liveness vs readiness in Kubernetes? A liveness failure restarts the container; a readiness failure removes the pod from Service endpoints. A dependency check in liveness turns a DB blip into a restart storm.
- Should readiness check downstream services? Only hard, local dependencies without which the instance cannot serve anything, and never a shared third party.
- How do you avoid probe storms? Cache dependency results for a few seconds, use one cheap check, and remember probe volume is instances × LB nodes × rate.
- Node-specific: what if the event loop is blocked? A probe that can't be answered in time is a real signal, so a process-only liveness check already catches it. Event-loop delay (`perf_hooks.monitorEventLoopDelay`) is a good metric to alert on alongside it.
