# Record refunds as reversing ledger entries

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · payments · 10 min · 6 issues_

## Scenario
Monthly reconciliation between the internal ledger and the PSP settlement report drifts since refunds launched. The PR makes the refund handler write a reversing ledger entry after the PSP refund.

## Issues planted in `pr/`
1. **PSP call and DB writes are not atomic** — `Refund` calls the PSP, then `Ledger.Insert`, then `Charges.SetRefunded`, with nothing tying them together. If the process dies (deploy, OOM) or `Insert` fails after the PSP succeeded, money has left and the ledger is silent: the exact drift finance reported. If `Insert` succeeds but `SetRefunded` fails, the ledger has the entry while `refunded` is unchanged, so the next attempt passes the guard again.
2. **No idempotency, and clients retry** — no `Idempotency-Key` is sent to the PSP and nothing in the ledger is unique per refund. The support tool and dashboard retry on 5xx and after a 10 s timeout; the PSP's p99 alone is 6 s. A PSP timeout is an ambiguous outcome (the refund may have gone through), yet it comes back as an error, the client retries, and the customer is refunded twice. The same happens after any failure in #1.
3. **Single-sided entry** — one row on `customer:<id>` with a fresh `TxnID`. Every other movement is a debit/credit pair under one `txn_id`, and finance's check is that each `txn_id` sums to zero. Every refund now fails that check.
4. **Money as `float64`** — `Captured`, `Refunded` and `Amount` are binary floats. Refunding a 0.30 charge as 0.10 then 0.20 is rejected, because `0.3 - 0.1` is `0.19999999999999998` and `0.2 > 0.19999999999999998`. JPY has no minor unit, so "amount" means different things per currency. Use `int64` minor units plus the currency's exponent.
5. **The refundable guard doesn't hold** —
   - *Race*: the check reads the charge, then waits up to 6 s on the PSP before writing. Two requests for 60 of a 100 charge (two goroutines, or two of the 12 instances) both pass the check, and both refunds go out: 120 refunded.
   - *Lost update*: `SetRefunded(ch.Refunded+amount)` writes a value computed from the stale read, so both requests write 60. The charge row says 60 refunded while 120 left, which hides the over-refund and leaves room for more.
   - *Negative or zero amounts*: `Refund(ch, -50)` passes `amount > captured - refunded`, sends -50 to the PSP, writes +50 to the customer's account and lowers `refunded`, which opens room for a later over-refund.
6. **Wrong amounts and nothing to match on** — the entry uses the requested `amount`, not `res.SettledAmount`, and ignores `res.Fee`; for cross-currency charges those differ. The memo carries only the charge id, never `res.ID`, yet the nightly job matches by PSP reference and amount. Reconciliation still can't line up, even when nothing else goes wrong.

## How to test it here
Write `pr/review_test.go` in package `refunds`, reusing `MemCharges`, `MemLedger` and the author's `newService`, and run `go test -race ./01-review-room/02-refunds-as-ledger-reversals/...` from `skill_streak_labs/go/`. The author's `fakePSP` increments `calls` without a lock, so write your own fake for the concurrent test. Each test below fails on the PR as submitted.
- `TestRefund_ConcurrentRefunds_NoOverRefund` — a barrier PSP fake: each call increments an `atomic.Int32` and blocks until 2 calls have arrived (with a 200 ms fallback so a fixed, serialised version doesn't deadlock). Two goroutines refund 60 of a 100 charge. Assert the PSP refunded ≤ 100 and the charge row's `Refunded` equals what the PSP refunded (the PR gives 120 and 60).
- `TestRefund_RejectsNonPositiveAmount` — `Refund(ctx, "ch_1", -50)` — expect an error and 0 PSP calls.
- `TestRefund_RetryAfterLedgerFailure_RefundsOnce` — ledger fake fails the first `Insert`, then succeeds; call `Refund` twice for 40, as the client's retry would. Assert the PSP refunded 40 in total (the PR refunds 80).
- `TestRefund_EntriesBalancePerTxn` — after one refund, sum `Amount` per `TxnID`: every sum is 0.
- `TestRefund_FullRemainingInTwoParts` — charge captured 0.30; refund 0.10, then 0.20 — the second must succeed (the PR returns `ErrExceedsRefundable`). After the fix the same test is written in minor units (30, 10, 20).
- `TestRefund_EntryUsesPSPResult` — PSP fake returns `SettledAmount = amount - 1` and `ID = "re_1"` — the entries carry `re_1` and the settled amount.

## What a good fix looks like
- Validate `amount > 0`, in `int64` minor units.
- **Transaction 1**: `SELECT … FOR UPDATE` on the charge, check `captured - refunded >= amount`, insert a `refunds` row (`status = 'pending'`, unique client idempotency key), add the amount to `refunded` to reserve it, commit. Constraints back it up: `CHECK (refunded <= captured)`, `CHECK (amount > 0)`.
- **PSP call** outside any transaction (don't hold a row lock for 6 s), with `Idempotency-Key` = the refund row's id.
- **Transaction 2**: mark the refund `succeeded` with `psp_refund_id`, settled amount and fee (unique on `psp_refund_id`), and insert the balanced entries under one `txn_id`: customer, merchant/revenue and fee accounts summing to zero.
- A definite decline releases the reservation. An ambiguous failure (timeout, 5xx) leaves the refund `pending`; a reconciler retries it with the same key (safe because the PSP deduplicates) and finishes or fails it. Make sure the reconciler runs inside the PSP's key-retention window.
- A repeated client request with the same idempotency key returns the stored result instead of refunding again.

## Review comment drafts
- **blocker**: the PSP refund and the ledger/charge writes aren't atomic; a crash or a failed insert between them is exactly the drift finance reported. Record a pending refund first, then call the PSP, then finalise; sweep stuck pendings.
- **blocker**: no `Idempotency-Key` to the PSP and nothing unique per refund. Clients retry after 10 s and the PSP's p99 is 6 s, so retries will double-refund.
- **blocker**: the guard and the write are 6 s apart, and `SetRefunded(ch.Refunded+amount)` writes from a stale read. Two concurrent refunds of 60 on a 100 charge both go out, and the row then says 60. Lock the row or use `UPDATE … SET refunded = refunded + $1 WHERE refunded + $1 <= captured`.
- **major**: negative amounts pass the guard and reverse the refund direction. Reject `amount <= 0`.
- **major**: single-row entry; every `txn_id` must balance to zero like captures and payouts do.
- **major**: `float64` money. A full refund in two parts (0.10 + 0.20 of 0.30) is rejected today. Switch to `int64` minor units.
- **major**: post `res.SettledAmount` and `res.Fee` and store `res.ID`; the nightly matcher joins on the PSP reference.

Verdict: block. The PR is meant to fix reconciliation, and as written it keeps the drift and adds double refunds.

## Interview follow-ups
- How do you make an external call and a DB write consistent? Record intent first, make the external call idempotent, then finalise; a reconciler finishes anything stuck. There is no distributed transaction with a PSP.
- Why double entry? Every movement balances, so drift is detectable locally, per transaction, without waiting for the PSP file.
- Why not hold `FOR UPDATE` across the PSP call? A 6 s lock per refund serialises refunds per charge and pins a connection; reserve the amount instead and release it on a definite failure.
- How do you reconcile against PSP reports? Match on PSP reference; report missing, extra and amount mismatches separately.
- Partial refund with FX? Store the requested amount in the charge currency and the PSP-reported settled amount and fee separately.
