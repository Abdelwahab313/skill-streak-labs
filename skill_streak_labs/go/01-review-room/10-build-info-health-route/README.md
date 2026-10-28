# Report build info on the health route

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · ops · 8 min · 0 issues_

## Scenario
Adds `/healthz` as a stable target for the LB and uptime checks, returning build SHA, version and uptime. Readiness comes later on `/readyz`. Served only on the internal listener. Author asks for API design and header review.

## What to verify (calibration item: nothing is planted)
This PR is correct. The senior move is to approve and say exactly what you checked, without inventing blockers. Each point below holds in `pr/`:
1. **Liveness touches no dependencies** — `Healthz.ServeHTTP` does no I/O; readiness with dependency checks is deliberately a separate PR (`/readyz`). A DB blip can't fail the ALB check.
2. **Internal listener only** — `NewInternalServer` mounts only `GET /healthz`, and port 9090 is reachable only from the ALB and the monitoring subnet, so exposing the SHA and version is acceptable. An ALB health check may use a different port from the traffic port.
3. **Build metadata** — `CurrentBuild` prefers the ldflags values and falls back to the `vcs.revision` that Go embeds, then to `"unknown"`, so the commit is never empty. CI sets both values, which is what the uptime monitor's SHA check needs.
4. **Headers** — `Content-Type: application/json` and `Cache-Control: no-store`, so nothing between the monitor and the service caches a stale answer.
5. **Uptime** — `time.Since(started)` uses the monotonic clock reading carried by `time.Now()`, so wall-clock steps can't make uptime jump or go negative. `since` is injectable for tests.
6. **Methods** — the Go 1.22+ pattern `GET /healthz` also matches `HEAD`, and `ServeMux` answers other methods with 405 and an `Allow` header; the author's tests cover both.
7. **Server timeouts** — `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout` and `IdleTimeout` are all set.

Things that are *not* findings here: suggesting `debug.ReadBuildInfo()` as a fallback (`CurrentBuild` already does it), asking for dependency checks in liveness (the opposite of correct), or flagging the SHA as an information leak on an internal-only port.

## How to test it here
Add tests to `pr/` in package `ops` and run `go test -race ./01-review-room/10-build-info-health-route/...` from `skill_streak_labs/go/`. All of these pass on the PR; if they do, approve.
- `TestHealthz_OnlyHealthzOnInternalMux` — through `NewInternalServer(...).Handler`: `/healthz` 200, `/v1/orders` 404, `POST /healthz` 405 with `Allow: GET, HEAD`, `HEAD /healthz` 200.
- `TestHealthz_UptimeFromInjectedClock` — set `h.since` to return 90.9 s — body has `"uptime_seconds":90` and `Cache-Control: no-store`.
- `TestHealthz_CommitFromLdflags` — the variable lives in package `pr`, so the flag needs the full import path:
  `go test -ldflags "-X skillstreaklabs/01-review-room/10-build-info-health-route/pr.commit=abc" ./01-review-room/10-build-info-health-route/...`
  and assert `CurrentBuild().Commit == "abc"`. With `-X main.commit=abc` the linker silently ignores the flag and the commit stays `unknown`.

## What a good fix looks like
Nothing to fix. Optional follow-ups: the `/readyz` PR, a short contract note for the uptime monitor, and a golden-JSON test for the response shape.

## Review comment drafts
- **approve**: LGTM. Verified: no dependency checks in liveness, internal listener only, commit from ldflags with a VCS fallback and never empty, `no-store`, monotonic uptime, HEAD and 405 handled by the mux, server timeouts set.
- **nit (optional, non-blocking)**: log a warning at startup when the commit resolves to `unknown`, so a build that skipped the ldflags is caught before the uptime monitor's 15-minute SHA alert.
- **nit (optional, non-blocking)**: `Version` stays `dev` when ldflags aren't set; `info.Main.Version` could fill it for local builds.

## Interview follow-ups
- Why not flag exposing the SHA? It's on an internal-only port; on a public route it would help attackers match versions to known CVEs.
- How do you avoid review noise? Separate blockers from preferences; approve with clearly labelled nits.
- What would make this a blocker? Dependency checks in liveness, mounting it on the public listener, or a status code that doesn't reflect health.
- How do you prove a "no issues" call? List what you verified, not just "LGTM".
