# Expose a liveness route for payments

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · payments · 10 min · 6 issues_

## Scenario
Platform wants every service to expose `/health` so the load balancer can eject unhealthy instances and on-call has one URL to hit. This PR adds it to the payments service.

## Issues planted in `pr/`
1. **The probe is behind auth** — `NewRouter` wraps the whole mux, `/health` included, in `RequireToken`. The ALB checker sends no headers, so every probe gets 401, which fails the default `200` success matcher. Every target is unhealthy from the moment the new target group goes live. AWS documents what happens next: when all targets in a target group are unhealthy, the ALB **fails open** and routes to all of them. So traffic still flows, but health checking is switched off in practice: a truly dead or wedged instance is never ejected. The author's router test passes only because it sends a token.
2. **Wrong status code** — `ServeHTTP` never calls `WriteHeader`, so it always returns 200, even with `"status":"down"`. The ALB reads only the status code. Once #1 is fixed, a broken instance still looks healthy.
3. **Shared dependencies in the only probe** — `/health` fails when Postgres or the PSP fails, and both are shared by all 12 instances. A full outage makes every target fail together (the ALB fails open, so ejection buys nothing). A partial or flapping failure (a slow AZ, PSP 429s on some instances, see #4) ejects some instances and pushes their share of 1,800 req/s onto the rest, which can cascade. Liveness should reflect only this process; readiness may check local hard dependencies, with care.
4. **Every probe calls the PSP** — each ALB node checks each target. With 2 AZs there are at least 2 ALB nodes, so probes alone send at least 12 instances × 2 nodes × 12/min = 288 `GetBalance` calls a minute against a 100/min quota shared with real traffic. Account endpoints start returning 429, which marks instances down at random (#3). Today the 401 from #1 hides this; it bites as soon as #1 is fixed. If #1 is "fixed" by making the route public, anyone on the internet can also burn the PSP quota.
5. **No deadline, request context ignored** — `ServeHTTP` uses `context.Background()` instead of `r.Context()`, and neither check has a timeout. During a 30–60 s RDS failover, `Ping` blocks; the ALB gives up after 2 s, but the handler goroutine and its connection stay until the driver's own timeout. Every probe adds another. The checks also run one after another, so their latencies add up.
6. **Leaks internals on a public route** — `err.Error()` is returned in the body (DSNs, hostnames, PSP error text), and `Version` helps an attacker match known CVEs. Detail belongs in logs or behind auth on an admin port.

## How to test it here
Write `pr/review_test.go` in package `health`, reusing the author's `okPinger`, `okPSP` and `staticTokens` fakes, and run `go test -race ./01-review-room/01-payments-liveness-route/...` from `skill_streak_labs/go/`. Each test below fails on the PR as submitted.
- `TestHealth_DependencyDown_Returns503` — pinger returns an error — expect status 503 (gets 200).
- `TestHealth_HangingDependency_RespondsWithinBudget` — pinger blocks on `<-ctx.Done()`; call `ServeHTTP` in a goroutine with a request whose context has a 1 s deadline; `select` on the result and `time.After(1500*time.Millisecond)` — expect 503 before the timer (the PR blocks forever because it uses `context.Background()`).
- `TestHealth_BodyHasNoSecrets` — pinger error contains `postgres://payments:pw@db:5432` — assert the body does not contain `postgres://`.
- `TestHealth_ReachableWithoutToken` — real `NewRouter` with `RequireToken`, request with no `Authorization` header — expect anything but 401.
- `TestHealth_DoesNotCallPSP` — counting PSP fake (`atomic.Int64`) — 100 probes — expect 0 calls.
- After the fix (not a failing test: the PR has no `/livez` route): `TestLivez_IgnoresDependencies` — DB fake down — `GET /livez` through the fixed router — expect 200.

## What a good fix looks like
- `/livez`: process-only, no I/O, always 200 while the process can serve. This is what the ALB checks.
- `/readyz` (optional, for deploy gates): Postgres only, `context.WithTimeout(r.Context(), 500*time.Millisecond)`, result cached for a few seconds so probes don't fan out to the DB.
- 200 / 503 status codes; body is `{"status":"ok"}` or `{"status":"unavailable"}`. Errors go to logs.
- Probe routes mounted outside `RequireToken`, ideally on a separate internal port or listener rule so they are not internet-facing.
- No third-party calls from probes. PSP health comes from real traffic metrics (error rate, latency) and alerts, not from a probe.
- The detailed dependency breakdown on-call wants lives on an authenticated admin endpoint.

## Review comment drafts
- **blocker**: `/health` is inside `RequireToken`, and the ALB sends no headers. Every probe gets 401, every target is unhealthy, and the ALB fails open, so it will never eject a dead instance. Mount probes outside auth, on an internal listener.
- **blocker**: once auth is fixed, every probe calls `GetBalance`: at least 288 calls/min from 12 instances × 2 ALB nodes against a 100/min shared quota. Real PSP account calls will get 429s. Remove the PSP from the probe.
- **major**: always returns 200, even when down. The ALB reads only the status code. Return 503.
- **major**: one probe checks shared dependencies. A partial DB or PSP problem ejects some instances and overloads the rest. Split `/livez` (process only, used by the ALB) from `/readyz`.
- **major**: `context.Background()` and no timeout. During a failover each probe leaves a goroutine blocked on `Ping`. Use `r.Context()` with a 500 ms timeout.
- **minor**: drop `err.Error()` and `Version` from the public body; log them.

Verdict: request changes. The first two comments block the ALB migration this PR exists for.

## Interview follow-ups
- What does an ALB do when every target is unhealthy? It fails open and routes to all targets. Design so a shared dependency outage doesn't mark everything unhealthy in the first place; fail-open is a safety net, not a plan.
- Liveness vs readiness in Kubernetes? A liveness failure restarts the container; a readiness failure removes the pod from Service endpoints. A dependency check in liveness turns a DB blip into a restart storm.
- Should readiness check downstream services? Only hard, local dependencies without which the instance cannot serve anything, and never a shared third party.
- How do you avoid probe storms? Cache dependency results for a few seconds, use one cheap check, and remember probe volume is instances × LB nodes × rate.
- How would you test a probe during a failover? Fault-inject a hanging DB fake (or block the port) and assert the probe still answers within its timeout.
