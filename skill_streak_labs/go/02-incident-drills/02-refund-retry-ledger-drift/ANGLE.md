# Refund Retries and the Drifting Ledger: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Code

- Code: [`app/refunds.go`](app/refunds.go). Existing tests: [`app/app_test.go`](app/app_test.go) (all green).

## Run

From `skill_streak_labs/go/`:

```
go test ./02-incident-drills/02-refund-retry-ledger-drift/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- The refund worker takes refunds off a queue and calls `RefundWithRetry(ctx, req, 3)`.
