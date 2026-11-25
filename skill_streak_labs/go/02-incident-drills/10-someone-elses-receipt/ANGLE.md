# Someone Else's Receipt: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Code

- Code: [`app/idempotency.go`](app/idempotency.go), [`app/charges.go`](app/charges.go). Existing tests: [`app/app_test.go`](app/app_test.go) (all green).

## Run

From `skill_streak_labs/go/`:

```
go test -race ./02-incident-drills/10-someone-elses-receipt/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- `POST /charges` is wrapped as `Auth -> Idempotency -> handler`. `Auth` resolves `X-Api-Key` to a tenant before anything else runs.
