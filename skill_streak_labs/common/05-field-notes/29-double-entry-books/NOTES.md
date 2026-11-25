# Double-Entry Books and Reconciliation
_Field Note · Fintech, Correctness · ~38 min_

## Mental model

A ledger is an append-only list of facts about money moving between accounts. Each fact is a balanced transaction: entries whose signed amounts sum to zero in each currency. A balance is never a stored truth. It's a query, the sum of entries for an account, which you may cache. Because nothing is ever edited, any balance at any past moment can be rebuilt and explained line by line.

Reconciliation is the daily proof that this internal story matches the external ones: the payment processor's settlement reports and the bank statement. Every mismatch becomes a tracked break with an owner and an age. A payments system is trustworthy when every cent is explainable, not when the numbers look right.

```
  charge $100, PSP fee $3, settles T+2

  T0 capture   ledger_tx #1 (idem: charge_ch_123)
     DR  psp_receivable        +10000
     CR  merchant_payable      -10000            sum = 0 ✓

  T+2 settle   ledger_tx #2 (idem: settlement_2026-10-27_line_77)
     DR  bank_cash             + 9700
     DR  psp_fees_expense      +  300
     CR  psp_receivable        -10000            sum = 0 ✓   psp_receivable back to 0

  recon:  ledger (ch_123, 10000)  ⟷  PSP report (ch_123, gross 10000, fee 300, net 9700)  ⟷  bank (+9700 batch)
```

## Mechanics

1. **Accounts.** Typed by normal balance:
   - Assets (cash, receivables) and expenses grow with debits.
   - Liabilities (customer balances, merchant payables), revenue and equity grow with credits.
   - In code, use one signed convention: debit = +, credit = − (or the reverse), and enforce that each transaction sums to 0 per currency.
   - Granularity: one account per merchant/customer wallet, plus system accounts (PSP receivable per processor, fees, FX, suspense, rounding).
2. **Schema.**
   - `ledger_tx(id, idempotency_key UNIQUE, kind, created_at, effective_date, reverses_tx_id NULL, metadata)`
   - `entries(id, tx_id, account_id, amount_minor bigint, currency char(3))`
   - Entries are never updated or deleted. Enforce with DB permissions (no `UPDATE`/`DELETE` grant) and/or triggers.
3. **Balancing invariant.** A deferred constraint trigger (fires at commit) or the application layer checks `SUM(amount) = 0 GROUP BY currency` for the transaction. Multi-currency transfers balance per currency through FX accounts: user pays 100 EUR and merchant gets 108 USD → entries in EUR against `fx_eur`, and entries in USD against `fx_usd`.
4. **Money representation.**
   - Integer minor units (`bigint` cents), never floats.
   - Currency exponent varies: JPY has 0 decimals, BHD/KWD have 3. Keep a currency table (ISO 4217).
   - Splitting (fees, partial refunds, installments): compute the total once, allocate with a deterministic largest-remainder rule, and post any leftover cent to an explicit rounding account. Never round each line independently.
5. **Balances.**
   - Derived: `SELECT SUM(amount_minor) FROM entries WHERE account_id = $1`. Correct but slow on hot accounts.
   - Cached: `account_balances(account_id, currency, balance, version)`, updated in the same DB transaction as the entries. Overdraft checks use `UPDATE ... SET balance = balance - $x WHERE account_id = $id AND balance >= $x` (an atomic conditional update) or `SELECT ... FOR UPDATE`.
   - Periodically verify the cache against the sum.
   - Hot accounts (platform fee account) become lock bottlenecks. Shard into sub-accounts, or don't cache them and sum lazily.
6. **Pending vs posted.** Authorizations create holds (reduce available balance), not posted entries. Capture posts. Expiry or void releases the hold. Model available = posted − holds.
7. **Idempotency.** Every trigger has a natural key:
   - API: client `Idempotency-Key` scoped by merchant.
   - PSP webhook: the PSP event id.
   - Settlement line: file id plus line number.
   Insert `ledger_tx` with that unique key in the same transaction as its entries. A retry hits the unique violation and returns the original result, so a retried refund can never post two reversals.
8. **Corrections.** A wrong posting is fixed by a reversing transaction (mirror entries, `reverses_tx_id` set) plus a new correct one. The audit trail shows the mistake and the fix. "Fix scripts" that `UPDATE` history destroy that.
9. **Payment lifecycle.**
   - authorize → capture (full or partial) → settle (T+1..T+N, net of fees) → payout to merchant.
   - Refunds and chargebacks are later reversals, potentially months later and in different settlement batches.
   - Webhooks arrive late, duplicated and out of order. Process idempotently and make state transitions monotonic, e.g. ignore `captured` after `refunded`.
10. **Reconciliation pipeline (daily, automated).**
    1. Ingest external files: PSP settlement report, bank statement (CAMT.053 / MT940, or API).
    2. Normalise into a common shape `(source, ref, amount_minor, currency, date)`.
    3. Match:
       - one-to-one by reference;
       - one-to-many (one bank deposit = sum of a settlement batch);
       - fuzzy on amount + date window when references are missing.
    4. Classify breaks: missing internally, missing externally, amount mismatch, currency mismatch, duplicate, timing (crosses cutoff).
    5. Post adjustments only through ledger transactions, e.g. unexplained cash into `suspense`.
    6. Track break age. Escalate if older than N days.
    - Cutoffs: compute "the business day" in the PSP's report timezone, or every break near midnight is a false timing break.
11. **Three-way recon.** Internal ledger ⟷ PSP (did they capture what we think?) ⟷ bank (did the money arrive?). Fees and FX differences show up as amount mismatches unless they're modelled as entries.

## Trade-offs

| Decision | Option A | Option B | Notes |
|---|---|---|---|
| Balance | Derived on read | Cached in same txn | Cache for checks on hot paths; verify against sum nightly |
| Ledger store | Postgres (ACID, constraints) | Purpose-built (TigerBeetle, internal service) | Postgres is fine to high volumes; hot-account contention is the limit |
| Corrections | Reversing entries | In-place edits | Always reversing; edits break audit |
| Concurrency on balance | Conditional `UPDATE ... WHERE balance >= x` | `SELECT ... FOR UPDATE` | Conditional update holds the lock for less time |
| Recon matching | Exact reference | Fuzzy (amount + window) | Fuzzy only after exact; human review for fuzzy matches |
| Event model | Ledger as event log | Separate events + ledger projection | Ledger is the source of truth for money either way |

## Failure modes in production

- **Refund recorded twice, customer credited once** → retry after timeout created a second reversing transaction; no unique key → `UNIQUE(idempotency_key)` on `ledger_tx`, same DB transaction.
- **Monthly drift of a few cents** → per-line rounding on partial refunds and splits → allocate from the total with largest remainder; rounding account.
- **Hundreds of "timing" breaks every night** → internal day boundary in UTC, PSP reports in America/New_York → cutoff in the PSP's timezone; tolerate ±1 day for timing class.
- **Balance doesn't match sum of entries** → balance cache updated outside the entries' transaction, or by a backfill script → same-transaction update only; nightly verifier with alert.
- **Lock contention on the platform fee account at peak** → every transaction updates one balance row → sub-accounts (fees_0..fees_15) chosen by hash, summed for reporting.
- **Chargeback months later breaks the books** → no account for disputed funds; posted against revenue → model dispute lifecycle accounts (disputed, won, lost).
- **Suspense balance keeps growing** → breaks parked and never worked → aging SLA, ownership, dashboard.

## Worked interview answer

*"How would you implement refunds so finance's reconciliation stops drifting?"*

"Drift almost always means our internal record and the PSP disagree about what happened, so I'd make the ledger the single, append-only record and make refund posting idempotent and balanced.

A refund is a new ledger transaction that reverses the relevant part of the original charge. It debits the merchant payable and credits PSP receivable, in integer minor units. For partial refunds, the amount is allocated from the total with a deterministic rounding rule, never per line.

The transaction carries an idempotency key, the refund request id, with a unique constraint. Entries, the cached balance update and the key are inserted in one database transaction. A retried request or duplicated webhook hits the constraint and returns the original result.

We call the PSP with the same idempotency key, so their side can't double-refund either. If the PSP call is ambiguous, say it timed out, the refund stays `PENDING` and a reconciler asks the PSP for its status, rather than us retrying blindly.

Then the daily recon:
- ingest the PSP settlement report;
- match each refund line by PSP refund id to our ledger transaction;
- classify anything unmatched as a break and park unexplained amounts in suspense;
- use the PSP's timezone for cutoffs.

The nightly job also checks every transaction sums to zero and that cached balances equal the sum of entries. Any drift then shows up as a specific break with a reference, not a monthly total that's off."

## Hands-on lab

Stack-specific lab and notes: `ANGLE.md` in this folder.

## Further reading

- Martin Fowler, "Accounting Patterns" (Account, Accounting Entry, Posting Rule)
- Modern Treasury, "Accounting for Developers" (blog series)
- Square engineering, "Books: an immutable double-entry accounting database service" (blog)
- TigerBeetle docs, "Financial accounting" concepts: https://docs.tigerbeetle.com/
- Stripe docs, Balance transactions and payout reconciliation report
