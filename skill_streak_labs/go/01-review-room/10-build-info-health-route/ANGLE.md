# Report build info on the health route: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/healthz.go`: build info resolution and the `/healthz` handler.
- `pr/server.go`: internal HTTP server with the ops mux and timeouts.
- `pr/healthz_test.go`: author tests.

## Run

Run `go test ./01-review-room/10-build-info-health-route/...` from `skill_streak_labs/go/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> Adding `/healthz` so the ALB and our uptime checks have a stable target. It returns status, build version, commit SHA and uptime in seconds. The version and SHA come from `-ldflags -X`, with a fallback to Go's embedded VCS info for local builds. The readiness probe (with dependency checks) goes on `/readyz` in a separate PR so this one stays small. It is served only on the internal listener (:9090), which the ALB health checker and Prometheus already reach; public routes are untouched. Tagging you for the API design and header choices. Tests cover the body, headers, HEAD and method handling.
- **orders-api** (Go), 8 instances on ECS behind an ALB. The ALB target group health check will be `GET :9090/healthz` every 10 s; the ALB judges on the status code.
- **CI** builds with `-ldflags "-X …version=$TAG -X …commit=$CI_COMMIT_SHA"`.
