# Tokens Nobody Signed: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Code

- Code: [`app/jwt.go`](app/jwt.go). Existing tests: [`app/app_test.go`](app/app_test.go) (all green, including a tampered-payload test).

## Run

From `skill_streak_labs/go/`:

```
go test ./02-incident-drills/06-tokens-nobody-signed/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- Tokens are HS256, minted by the login service with `Sign`.
- The auth middleware verifies the bearer token and puts the claims in the request context; `RequireRole("admin")` guards `/admin/*`.
1. Decode the attacker's token (`base64 -d` or a one-line Go program) and explain why it is accepted.
2. Write a failing test first. Build tokens by hand; do not rely on `Sign`.
