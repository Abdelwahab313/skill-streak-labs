# Serve per-user daily activity totals: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/daily.go`: event and summary types, the `Store` interface, and the handler.
- `pr/memory.go`: in-memory `Store` that mirrors the three SQL queries.
- `pr/daily_test.go`: author test.

## Run

Run `go test ./01-review-room/09-daily-activity-totals/...` from `skill_streak_labs/go/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

**metrics: GET /metrics/users/{id}/daily**
- **Auth middleware** resolves the API token or session to `(org_id, user_id, role)` and puts it on the context. It does not check path parameters.
