# Record refunds as reversing ledger entries: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/refund.go`: new `Service.Refund`: load charge, check the refundable amount, call the PSP, insert a ledger entry, update the charge.
- `pr/memory.go`: in-memory `Charges` and `Ledger` for local dev and tests.
- `pr/refund_test.go`: happy-path and over-refund tests.

## Run

Run `go test ./01-review-room/02-refunds-as-ledger-reversals/...` from `skill_streak_labs/go/` to see the author's tests pass.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **payments-api** (Go), 12 instances. Refunds come from the support tool and from the merchant dashboard, about 4,000 per day, with spikes after promotions.
- Assume the Postgres implementations behave like `memory.go` but are backed by real tables; you may propose schema constraints.
