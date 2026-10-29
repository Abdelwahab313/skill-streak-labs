# Refund Retries and the Drifting Ledger

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · payments · 18 min_

## Symptom
A retried refund sometimes leaves two refund entries in the ledger while the wallet was credited only once. The ledger and the balance disagree.

## Likely root causes
1. **Ledger write and wallet update are not in one transaction.** Attempt 1 writes the ledger entry and credits the wallet, then times out or errors before it can respond. The retry writes the ledger entry again, but the wallet path is guarded (or fails), so the wallet is credited only once. Smell: two separate `db.Exec` calls, or two services, with no surrounding `tx`.
2. **Idempotency guard on only one side.** The wallet credit is keyed by `refund_id` (upsert or unique constraint), but the ledger insert is a plain `INSERT` with no unique key. Smell: `INSERT INTO ledger_entries` without `ON CONFLICT` and with no unique `(refund_id, entry_type)`.
3. **Check-then-act race.** `SELECT ... WHERE refund_id=?` returns nothing, then the code inserts. Two concurrent retries both pass the check. Smell: an existence check outside a lock or constraint.
4. **New id per attempt.** The retry generates a fresh UUID for the ledger entry instead of reusing the refund's idempotency key, so dedup never matches.

## How to reproduce and test it here
Go `testing` against the in-memory `Store` with a fake `PSP` (swap in Postgres if you want real constraints and transactions).

- **Fault injection:** a fake PSP whose first `ConfirmRefund` returns `ErrPSPUnavailable` and later calls succeed.
- `TestRefund_RetryAfterPartialFailureKeepsLedgerAndWalletInStep` (the shipped `app/solution_test.go.txt`): refund 4,000 via `RefundWithRetry`; assert exactly one ledger entry for the refund and `Drift == 0`.
- `TestRefund_ConcurrentDuplicates`: 20 goroutines call `Refund(sameReq)` after a shared `start` channel is closed; assert one ledger entry and one credit. Run with `go test -race -count=50`.
- `TestLedgerBalanceInvariant`: a loop of random refunds, retries and injected PSP failures; after each step assert `Drift == 0`.

## Fix
- In this app, `Store` stands in for both tables. Replace the separate `InsertLedgerEntry` and `CreditWallet` calls in `Refund` with one `Store.ApplyRefund(e LedgerEntry) bool` that, under `s.mu`, returns `false` when `e.RefundID` is already in `appliedRefunds`, and otherwise appends the ledger entry, marks the refund applied and credits the balance. That is the in-memory stand-in for one transaction plus `ON CONFLICT DO NOTHING`; the bullets below are the Postgres version.
- Write the ledger entry and update the wallet in **one DB transaction**. Commit or roll back both.
- Add a unique constraint on `(refund_id, entry_type)` and use `INSERT ... ON CONFLICT DO NOTHING RETURNING id`. No row back means a replay: skip the credit and return the stored result.
- Reuse the refund's idempotency key as the dedup key on every attempt.
- Derive the balance from the ledger (`SUM`), or update it in the same tx under `SELECT ... FOR UPDATE`.
- Call the PSP after the commit, with the refund id as the PSP idempotency key, so a retry repeats only the PSP step.
- Record the PSP outcome on the refund row (`pending_psp` → `confirmed`). Today the wallet is credited before the PSP confirms, so a PSP that fails on every attempt leaves a credit with no confirmed refund. A reconciler retries `pending_psp` refunds and, if the PSP rejects for good, posts a compensating ledger entry and debits the wallet in one transaction.
- Lock it with the partial-failure and concurrent-duplicate tests.
- Verified 2026-10-29 in a scratch copy: `ApplyRefund` as above makes the repro and a 20-goroutine concurrent-duplicates test pass, and the 3 existing tests stay green under `-race`.

## Debugging approach to narrate in the interview
1. Find the drifted accounts with a reconciliation query: `SUM(ledger)` vs `wallet.balance`, grouped by account.
2. For one account, list the ledger entries with timestamps and request ids. If there are two entries with different request ids for the same refund, it was a retry.
3. Check the logs for the first attempt's error: a timeout after commit means the client never saw success.
4. Read the code path: where does the transaction start and end, and which writes are inside it?

## Interview follow-ups
- Why not just lock in the app? App locks do not cover multiple instances. The DB constraint is the source of truth.
- Retry across services (ledger service ≠ wallet service)? Use the outbox pattern plus idempotent consumers keyed by refund id, or a saga with compensation.
- How do you detect drift in prod? Run a scheduled reconciliation job, alert on non-zero delta, and add double-entry so that every transaction sums to zero.
- Repair existing drift? Post a correcting entry. Never mutate or delete ledger rows.
- What should the retry return? The original response, replayed from the idempotency record.

## Verification
- Planted bug: ledger insert, wallet credit and PSP confirm are three separate steps; only the wallet credit is deduplicated by `refund_id`, so a retry after a PSP failure writes a second ledger row (hypotheses 1 and 2).
- `go vet` and `go test` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
