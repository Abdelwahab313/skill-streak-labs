# Make the charge endpoint safe to retry: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/middleware.go`: the middleware, a response-capturing writer, and an in-memory `Store`.
- `pr/middleware_test.go`: replay and pass-through tests.

## Run

Run `go test -race ./01-review-room/06-retry-safe-charge-endpoint/...` from `skill_streak_labs/go/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **payments-api** (Go): 12 instances behind a round-robin load balancer, no sticky sessions. Rolling deploys happen 3–5 times a day.
- **Multi-tenant API**: merchants call the same endpoint with their own API keys; the merchant id is on the request context after auth.
