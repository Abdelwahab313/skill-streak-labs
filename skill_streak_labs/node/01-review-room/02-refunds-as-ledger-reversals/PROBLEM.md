# Record refunds as reversing ledger entries

_Review Room · payments · 10 min · 6 issues_

## The PR
**Refunds: write reversing ledger entry**

> Finance flagged that month-end reconciliation between our internal ledger and the PSP settlement report has drifted every month since refunds went live: the PSP shows refunds our ledger never recorded. Until now the refund handler only called the PSP and bumped `refunded` on the charge. With this PR, every refund also writes a reversing entry against the customer account, tagged with the charge id in the memo, so finance can match it. I kept the flow linear and easy to follow with plain `async`/`await`. Added tests for the happy path and the over-refund guard; both pass.

## System context
- **payments-api** (Node.js 22, TypeScript), 12 instances. Refunds come from the support tool and from the merchant dashboard, about 4,000 per day, with spikes after promotions.
- **Clients retry**: the support tool and the dashboard both retry on 5xx or on a timeout after 10 s.
- **Postgres** holds `charges` and `ledger_entries`. Every other money movement in the ledger (captures, payouts) is posted as a debit/credit pair with the same `txn_id`. Finance's sanity check is that each `txn_id` sums to zero.
- **PSP refund API**: synchronous, p50 900 ms, p99 6 s. It accepts an optional `Idempotency-Key` header. It returns the refund id, the settled amount and the fee, which can differ from the requested amount for cross-currency charges.
- **Reconciliation**: a nightly job matches the PSP settlement file to `ledger_entries` by PSP reference and amount.
- Currencies in use: EUR, USD, GBP and JPY.

## Files changed
- `pr/refund.ts`: new `RefundService.refund`: load charge, check the refundable amount, call the PSP, insert a ledger entry, update the charge.
- `pr/memory.ts`: in-memory `MemCharges` and `MemLedger` for local dev and tests.
- `pr/refund.test.ts`: happy-path and over-refund tests.

## Your task
Timebox: 10 minutes. Leave review comments. For each, give:
- severity;
- the failure scenario (inputs, timing, what ends up wrong in money or in the ledger);
- a test that proves it.

End with your verdict.

## Rules of the round
- Assume the Postgres implementations behave like `memory.ts` but are backed by real tables; you may propose schema constraints.
- You may ask what the PSP guarantees on retries; the System context section is the answer.
- Run `node --test "01-review-room/02-*/**/*.test.ts"` from `skill_streak_labs/node/` to see the author's tests pass.
