# Report build info on the health route

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · ops · 8 min · 0 issues_

## Scenario
Adds `/healthz` as a stable target for the LB and uptime checks, returning build SHA, version and uptime. Readiness comes later on `/readyz`. Served only on the internal listener. Author asks for API design and header review.

## What to verify (calibration item: nothing is planted)
This PR is correct. The senior move is to approve and say exactly what you checked, without inventing blockers. Each point below holds in `pr/`:
1. **Liveness touches no dependencies** — the handler is synchronous and does no I/O; readiness with dependency checks is deliberately a separate PR (`/readyz`). A DB blip can't fail the ALB check.
2. **Internal listener only** — `newInternalServer` answers only `/healthz` (everything else is 404), and port 9090 is reachable only from the ALB and the monitoring subnet, so exposing the SHA and version is acceptable. An ALB health check may use a different port from the traffic port.
3. **Build metadata** — `currentBuild` reads `APP_VERSION`/`GIT_SHA` baked into the image from build args, with `dev`/`unknown` fallbacks, so the commit is never empty. CI sets both, which is what the uptime monitor's SHA check needs.
4. **Headers** — `Content-Type: application/json`, `Cache-Control: no-store` and an explicit `Content-Length`, so nothing between the monitor and the service caches a stale answer.
5. **Uptime** — computed from `performance.now()`, a monotonic clock, not `Date.now()`, so NTP steps can't make it jump or go negative. `elapsedMs` is injectable for tests.
6. **Methods** — `HEAD` gets the headers without a body; other methods get 405 with `Allow: GET, HEAD`.
7. **Server timeouts** — `headersTimeout`, `requestTimeout` and `keepAliveTimeout` are set. The 60 s keep-alive doesn't matter for health checks: the ALB closes the connection after each check.

Things that are *not* findings here: asking for dependency checks in liveness (the opposite of correct), flagging the SHA as an information leak on an internal-only port, or demanding a framework router for one route.

## How to test it here
Add a test to `pr/` (`node:test` against the real internal server on port 0) and run `node --test "01-review-room/10-*/**/*.test.ts"` from `skill_streak_labs/node/`. All of these pass on the PR; if they do, approve.
- `internal server serves only /healthz` — `/healthz` 200 with `cache-control: no-store`; `/v1/orders` 404; `POST /healthz` 405 with `Allow`; `HEAD /healthz` 200 with an empty body.
- `uptime from injected clock` — `healthz(build, () => ms)` with `ms = 90_900`, then `120_000` — `uptimeSeconds` is 90, then 120.
- `build info from env` — `currentBuild({ GIT_SHA: 'abc' })` has commit `abc`; `currentBuild({})` has commit `unknown`.

## What a good fix looks like
Nothing to fix. Optional follow-ups: the `/readyz` PR, a short contract note for the uptime monitor, and a golden-JSON test for the response shape.

## Review comment drafts
- **approve**: LGTM. Verified: no dependency checks in liveness, internal listener only, build info from image env with non-empty fallbacks, `no-store`, monotonic uptime, HEAD and 405 handled, server timeouts set.
- **nit (optional, non-blocking)**: log a warning at startup when `GIT_SHA` is missing, so an `unknown` in prod is caught before the uptime monitor's 15-minute SHA alert.

## Interview follow-ups
- Why not flag exposing the SHA? It's on an internal-only port; on a public route it would help attackers match versions to known CVEs.
- How do you avoid review noise? Separate blockers from preferences; approve with clearly labelled nits.
- What would make this a blocker? Dependency checks in liveness, mounting it on the public listener, or a status code that doesn't reflect health.
- How do you prove a "no issues" call? List what you verified, not just "LGTM".
- Node-specific: would a blocked event loop fail this probe? Yes, and that's the point: a process that can't answer in time is not live.
