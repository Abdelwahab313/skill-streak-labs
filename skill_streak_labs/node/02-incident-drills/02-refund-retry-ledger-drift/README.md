# Refund Retries and the Drifting Ledger

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · payments · 18 min_

## Symptom
A retried refund sometimes leaves two refund entries in the ledger while the wallet was credited only once. The ledger and the balance disagree.

## Likely root causes
1. **Ledger write and wallet update are not in one transaction.** Attempt 1 writes the ledger entry and credits the wallet, then fails before it can respond. The retry writes the ledger entry again, but the wallet path is guarded, so the wallet is credited only once. Smell: separate `await pool.query(...)` calls, or two services, with no surrounding `BEGIN`/`COMMIT` on one client.
2. **Idempotency guard on only one side.** The wallet credit is keyed by `refundId`, but the ledger insert is a plain `INSERT` with no unique key. Smell: `INSERT INTO ledger_entries` without `ON CONFLICT` and no unique `(refund_id, entry_type)`.
3. **Check-then-act race across `await`.** `SELECT ... WHERE refund_id = $1` returns nothing, then the code inserts. Two concurrent retries both pass the check because the event loop interleaves them at each `await`.
4. **New id per attempt.** The retry generates a fresh id for the ledger entry instead of reusing the refund's idempotency key, so dedup never matches.

## How to reproduce and test it here
`node:test` against the in-memory store with a pluggable PSP (or Postgres via `pg` in docker so constraints and transactions are real).

- **Fault injection:** a PSP whose first `confirmRefund` rejects with `PSPUnavailableError`.
- `retry after partial failure keeps ledger and wallet in step`: refund 4,000 via `refundWithRetry`; assert exactly one ledger entry for the refund and `drift === 0`.
- `concurrent duplicates`: `await Promise.all(Array.from({ length: 20 }, () => svc.refund(sameReq)))`; assert one ledger entry and one credit. With a real DB, each call gets its own pool client.
- `invariant`: a loop of random refunds, retries and injected failures; after each step assert `SUM(ledger) === balance`.

## Fix
- In this app, `Store` stands in for both tables. Replace the separate `insertLedgerEntry` and `creditWallet` calls with one `Store.applyRefund(entry)` that returns `false` when `entry.refundId` is already applied, and otherwise pushes the ledger entry and credits the wallet with no `await` in between. That is the in-memory stand-in for one transaction plus `ON CONFLICT DO NOTHING`; the bullets below are the Postgres version.
- Write the ledger entry and update the wallet in **one DB transaction** on one client (`BEGIN` … `COMMIT`/`ROLLBACK` in `try/finally`, then `client.release()`).
- Unique constraint on `(refund_id, entry_type)`; `INSERT ... ON CONFLICT DO NOTHING RETURNING id`. No row back means a replay: skip the credit and return the stored result.
- Reuse the refund's idempotency key on every attempt.
- Derive the balance from the ledger, or update it in the same tx under `SELECT ... FOR UPDATE`.
- Call the PSP after commit, with the refund id as the PSP idempotency key, so retries only repeat the PSP step.
- Record the PSP outcome on the refund row (`pending_psp` → `confirmed`). Today the wallet is credited before the PSP confirms, so a PSP that fails on every attempt leaves a credit with no confirmed refund. A reconciler retries `pending_psp` refunds and, if the PSP rejects for good, posts a compensating ledger entry and debits the wallet in one transaction.

## Debugging approach to narrate in the interview
1. Find drifted accounts with a reconciliation query: `SUM(ledger)` vs `wallet.balance`, grouped by account.
2. For one account, list ledger entries with timestamps. Two entries for the same refund id, milliseconds apart, means a retry.
3. Match them to worker logs: attempt 1 failed after the writes landed.
4. Read the code path: which writes are inside a transaction, and which are deduplicated?

## Interview follow-ups
- Why not an in-process lock? Doesn't cover multiple instances or worker processes. The DB constraint is the source of truth.
- Ledger service ≠ wallet service? Outbox pattern plus idempotent consumers keyed by refund id, or a saga with compensation.
- Detect drift in prod? Scheduled reconciliation, alert on non-zero delta, double-entry so each transaction sums to zero.
- Repair existing drift? Post a correcting entry. Never mutate or delete ledger rows.
- What should the retry return? The original response, replayed from the idempotency record.

## Verification
- Planted bug: `refund` runs ledger insert, wallet credit and PSP confirm as three separate awaits; only `creditWallet` deduplicates by `refundId`, so a retry after a PSP failure writes a second ledger row (hypotheses 1 and 2).
- `node --test` passes on `app/` (3 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts` fails on the buggy code.
- repro verified failing: yes
