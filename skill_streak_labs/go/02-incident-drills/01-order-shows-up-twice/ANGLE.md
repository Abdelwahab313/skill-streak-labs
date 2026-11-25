# The Order That Shows Up Twice: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Code

- Code: [`app/orders.go`](app/orders.go). Existing tests: [`app/app_test.go`](app/app_test.go) (all green).

## Run

From `skill_streak_labs/go/`:

```
go test ./02-incident-drills/01-order-shows-up-twice/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- `Store.List` mirrors the production SQL: `ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`.
