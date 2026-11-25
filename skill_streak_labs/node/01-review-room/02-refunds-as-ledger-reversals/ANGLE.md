# Record refunds as reversing ledger entries: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/refund.ts`: new `RefundService.refund`: load charge, check the refundable amount, call the PSP, insert a ledger entry, update the charge.
- `pr/memory.ts`: in-memory `MemCharges` and `MemLedger` for local dev and tests.
- `pr/refund.test.ts`: happy-path and over-refund tests.

## Run

Run `node --test "01-review-room/02-*/**/*.test.ts"` from `skill_streak_labs/node/` to see the author's tests pass.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> Finance flagged that month-end reconciliation between our internal ledger and the PSP settlement report has drifted every month since refunds went live: the PSP shows refunds our ledger never recorded. Until now the refund handler only called the PSP and bumped `refunded` on the charge. With this PR, every refund also writes a reversing entry against the customer account, tagged with the charge id in the memo, so finance can match it. I kept the flow linear and easy to follow with plain `async`/`await`. Added tests for the happy path and the over-refund guard; both pass.
- **payments-api** (Node.js 22, TypeScript), 12 instances. Refunds come from the support tool and from the merchant dashboard, about 4,000 per day, with spikes after promotions.
- Assume the Postgres implementations behave like `memory.ts` but are backed by real tables; you may propose schema constraints.
