# Expose a liveness route for payments: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/health.go`: new `Checker` handler that checks Postgres and the PSP and returns JSON status.
- `pr/router.go`: mounts `GET /health` on the public router next to the charge routes.
- `pr/health_test.go`: unit tests for the handler and the router.

## Run

Run `go test ./01-review-room/01-payments-liveness-route/...` from `skill_streak_labs/go/`. The author's tests pass; your job is to find what they don't cover.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **payments-api**: Go service, 12 instances behind an AWS ALB in two AZs, ~1,800 charge requests/s at peak.
- **Auth**: every route on the public listener sits behind `RequireToken` (service bearer tokens). The ALB health checker sends no headers.
- a Go test that would fail on this code and pass once fixed.
