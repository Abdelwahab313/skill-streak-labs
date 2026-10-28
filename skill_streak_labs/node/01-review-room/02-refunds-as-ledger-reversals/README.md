# Record refunds as reversing ledger entries

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · payments · 10 min · 6 issues_

## Scenario
Monthly reconciliation between the internal ledger and the PSP settlement report drifts since refunds launched. The PR makes the refund handler write a reversing ledger entry after the PSP refund.

## Issues planted in `pr/`
1. **PSP call and DB writes are not atomic** — `refund` awaits the PSP, then `ledger.insert`, then `charges.setRefunded`, with nothing tying them together. If the process dies (deploy, OOM) or `insert` rejects after the PSP succeeded, money has left and the ledger is silent: the exact drift finance reported. If `insert` succeeds but `setRefunded` rejects, the ledger has the entry while `refunded` is unchanged, so the next attempt passes the guard again.
2. **No idempotency, and clients retry** — no `Idempotency-Key` is sent to the PSP and nothing in the ledger is unique per refund. The support tool and dashboard retry on 5xx and after a 10 s timeout; the PSP's p99 alone is 6 s. A PSP timeout is an ambiguous outcome (the refund may have gone through), yet it comes back as an error, the client retries, and the customer is refunded twice. The same happens after any failure in #1.
3. **Single-sided entry** — one row on `customer:<id>` with a fresh `txnId`. Every other movement is a debit/credit pair under one `txn_id`, and finance's check is that each `txn_id` sums to zero. Every refund now fails that check.
4. **Money as `number`** — amounts are IEEE-754 doubles. Refunding a 0.30 charge as 0.10 then 0.20 is rejected, because `0.3 - 0.1` is `0.19999999999999998` and `0.2 > 0.19999999999999998`. JPY has no minor unit, so "amount" means different things per currency. Use integer minor units (or `bigint`) plus the currency's exponent.
5. **The refundable guard doesn't hold** —
   - *Race across `await`*: the check reads the charge, then awaits the PSP (900 ms p50) before writing. Two concurrent requests for 60 of a 100 charge both pass the check before either writes, and both refunds go out: 120 refunded. One process is enough; with 12 instances an in-process lock wouldn't help either.
   - *Lost update*: `setRefunded(ch.refunded + amount)` writes a value computed from the stale read, so both requests write 60. The charge row says 60 refunded while 120 left, which hides the over-refund and leaves room for more.
   - *Negative or zero amounts*: `refund('ch_1', -50)` passes `amount > captured - refunded`, sends -50 to the PSP, writes +50 to the customer's account and lowers `refunded`, which opens room for a later over-refund.
6. **Wrong amounts and nothing to match on** — the entry uses the requested `amount`, not `res.settledAmount`, and ignores `res.fee`; for cross-currency charges those differ. The memo carries only the charge id, never `res.id`, yet the nightly job matches by PSP reference and amount. Reconciliation still can't line up, even when nothing else goes wrong.

## How to test it here
Write `pr/review.test.ts` (`node:test`, reusing `MemCharges` and `MemLedger`) and run `node --test "01-review-room/02-*/**/*.test.ts"` from `skill_streak_labs/node/`. Each test below fails on the PR as submitted.
- `concurrent refunds never over-refund` — PSP fake does `await setImmediate()` (from `node:timers/promises`) before returning, so both calls are past the guard before either writes. `Promise.allSettled` of two refunds of 60 on a 100 charge. Assert the PSP refunded ≤ 100 and the charge row's `refunded` equals what the PSP refunded (the PR gives 120 and 60).
- `rejects non-positive amount before the PSP` — `refund('ch_1', -50)` rejects and the PSP is never called.
- `retry after ledger failure refunds once` — ledger fake rejects the first `insert`, then succeeds; call `refund` twice for 40, as the client's retry would. Assert the PSP refunded 40 in total (the PR refunds 80).
- `entries balance per txn` — after one refund, entries grouped by `txnId` each sum to 0.
- `full remaining amount in two parts` — charge captured 0.30; refund 0.10, then 0.20 — the second must succeed (the PR throws `ExceedsRefundableError`). After the fix the same test is written in minor units (30, 10, 20).
- `entry uses the PSP result` — PSP fake returns `settledAmount = amount - 1` and `id: 're_1'` — the entries carry `re_1` and the settled amount.

## What a good fix looks like
- Validate `amount > 0`, in integer minor units.
- **Transaction 1**: `SELECT … FOR UPDATE` on the charge, check `captured - refunded >= amount`, insert a `refunds` row (`status = 'pending'`, unique client idempotency key), add the amount to `refunded` to reserve it, commit. Constraints back it up: `CHECK (refunded <= captured)`, `CHECK (amount > 0)`.
- **PSP call** outside any transaction (don't hold a row lock and a pooled connection for 6 s), with `Idempotency-Key` = the refund row's id.
- **Transaction 2**: mark the refund `succeeded` with `psp_refund_id`, settled amount and fee (unique on `psp_refund_id`), and insert the balanced entries under one `txn_id`: customer, merchant/revenue and fee accounts summing to zero.
- A definite decline releases the reservation. An ambiguous failure (timeout, 5xx) leaves the refund `pending`; a reconciler retries it with the same key (safe because the PSP deduplicates) and finishes or fails it. Make sure the reconciler runs inside the PSP's key-retention window.
- A repeated client request with the same idempotency key returns the stored result instead of refunding again.

## Review comment drafts
- **blocker**: the PSP refund and the ledger/charge writes aren't atomic; a crash or a failed insert between them is exactly the drift finance reported. Record a pending refund first, then call the PSP, then finalise; sweep stuck pendings.
- **blocker**: no `Idempotency-Key` to the PSP and nothing unique per refund. Clients retry after 10 s and the PSP's p99 is 6 s, so retries will double-refund.
- **blocker**: the guard and the write are separated by an `await` on the PSP, and `setRefunded(ch.refunded + amount)` writes from a stale read. Two concurrent refunds of 60 on a 100 charge both go out, and the row then says 60. Lock the row or use `UPDATE … SET refunded = refunded + $1 WHERE refunded + $1 <= captured`.
- **major**: negative amounts pass the guard and reverse the refund direction. Reject `amount <= 0`.
- **major**: single-row entry; every `txn_id` must balance to zero like captures and payouts do.
- **major**: `number` money. A full refund in two parts (0.10 + 0.20 of 0.30) is rejected today. Switch to integer minor units.
- **major**: post `res.settledAmount` and `res.fee` and store `res.id`; the nightly matcher joins on the PSP reference.

Verdict: block. The PR is meant to fix reconciliation, and as written it keeps the drift and adds double refunds.

## Interview follow-ups
- How do you make an external call and a DB write consistent? Record intent first, make the external call idempotent, then finalise; a reconciler finishes anything stuck. There is no distributed transaction with a PSP.
- Node is single-threaded — how can two refunds race? Each `await` yields the event loop; any read-check-await-write sequence can interleave. Races in Node happen between awaits, not between instructions.
- Why double entry? Every movement balances, so drift is detectable locally, per transaction, without waiting for the PSP file.
- How do you reconcile against PSP reports? Match on PSP reference; report missing, extra and amount mismatches separately.
- Partial refund with FX? Store the requested amount in the charge currency and the PSP-reported settled amount and fee separately.
