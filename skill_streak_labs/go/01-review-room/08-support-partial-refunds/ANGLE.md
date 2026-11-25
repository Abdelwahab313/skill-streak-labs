# Let support issue partial refunds via API: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/handler.go`: domain types, caller context, and the refund handler.
- `pr/memory.go`: in-memory store.
- `pr/handler_test.go`: author tests.

## Run

Run `go test ./01-review-room/08-support-partial-refunds/...` from `skill_streak_labs/go/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

**refunds: POST /charges/{id}/refunds**
- **payments-api** (Go). The support tool is a React SPA used by 140 agents, including outsourced vendors. The same API serves merchant dashboards: merchants authenticate with the same middleware and get role `merchant_admin`.
- Assume the auth middleware sets `Caller` correctly.
