# Double-Entry Books and Reconciliation

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fintech, Correctness · ~38 min_

## What it covers
A balance column updated in place is a number nobody can explain. A ledger stores every money movement as an immutable entry, so any balance can be rebuilt, audited, and checked against what the processor and the bank say happened.

## Core ideas to own
- Double entry: each transaction is a set of entries that sums to zero per currency. Accounts have normal debit or credit sides (assets, liabilities, revenue, fees, suspense).
- Append-only: never `UPDATE` or `DELETE` an entry. Corrections are reversing entries that reference the original.
- A balance is the sum of entries. A cached balance row is allowed only if it changes in the same DB transaction, with a version or lock, and can be rebuilt at any time.
- Money is integer minor units plus a currency code. FX goes through conversion accounts with one entry per currency. Decide rounding rules explicitly for splits and partial refunds.
- Idempotency: every external trigger (API request, PSP webhook) has a unique key, and a unique constraint guarantees at most one ledger transaction per key.
- Payment lifecycle: authorized → captured → settled. Settlement arrives T+N, net of fees, so fees need their own entries.
- Reconciliation:
  - Match internal entries to PSP settlement files and bank statements by reference (two- and three-way).
  - Classify breaks: missing internal, missing external, amount mismatch, timing.
  - Park unmatched amounts in a suspense account and age the breaks.
  - Run it daily, automated.
- Pending vs posted balances, and holds.

## Classic traps interviewers probe
- A refund retry writes two reversing entries.
- Using floats, or rounding each line item instead of the total.
- Daily recon cutoff computed in a different timezone from the PSP's report.
- Assuming webhooks arrive once and in order.
- "Fix" scripts that edit historical rows.

## How to test your understanding here
1. Self-quiz
   1. Why is an append-only ledger better than a balance column?
   2. Record a $100 charge with a $3 fee, settled later. Which entries?
   3. How do you guarantee one ledger transaction per refund request?
   4. What is a suspense account for?
   5. What break types does reconciliation report?
   <details><summary>Answers</summary>

   1. Every balance becomes explainable, auditable, rebuildable and diffable against external records.
   2. At capture: debit PSP receivable 100, credit customer liability or revenue 100. At settlement: debit cash 97, debit fees expense 3, credit PSP receivable 100.
   3. Unique idempotency key on the ledger transaction (or on the refund), inserted in the same DB transaction as the entries.
   4. Holding money you can't yet attribute, so the books still balance while the break is investigated.
   5. Missing on our side, missing on their side, amount or currency mismatch, timing difference (crosses a cutoff), duplicate.
   </details>
2. Hands-on in Postgres:
   - Create `accounts`, `ledger_tx(idempotency_key UNIQUE)` and `entries(tx_id, account_id, amount bigint, currency)`.
   - Add a deferred constraint trigger that rejects a transaction whose entries don't sum to zero.
   - Fire the same refund from 20 concurrent requests (`Promise.all`). Expect exactly one `ledger_tx`.
   - Load a fake PSP CSV into a table and `FULL OUTER JOIN` on reference. Expect exactly the breaks you seeded.

## Links to practice items
- Review Room: Record refunds as reversing ledger entries; Let support issue partial refunds via API
- Incident Drills: Refund Retries and the Drifting Ledger
- Blueprints: Money Movement Ledger and Bank Matching
- Workbench: Concurrent Wallet; Charge Once, Answer Twice
