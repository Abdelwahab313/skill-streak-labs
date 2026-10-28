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

```bash
docker run -d --name ledger-pg -e POSTGRES_PASSWORD=pw -p 5440:5432 postgres:18
```

```sql
CREATE TABLE accounts (id text PRIMARY KEY, currency char(3) NOT NULL);
CREATE TABLE ledger_tx (id bigserial PRIMARY KEY, idempotency_key text UNIQUE NOT NULL,
                        kind text NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE entries (id bigserial PRIMARY KEY, tx_id bigint NOT NULL REFERENCES ledger_tx(id),
                      account_id text NOT NULL REFERENCES accounts(id),
                      amount_minor bigint NOT NULL, currency char(3) NOT NULL);

CREATE FUNCTION check_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM entries WHERE tx_id = NEW.tx_id
             GROUP BY currency HAVING SUM(amount_minor) <> 0) THEN
    RAISE EXCEPTION 'ledger_tx % unbalanced', NEW.tx_id;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER balanced AFTER INSERT ON entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_balanced();

INSERT INTO accounts VALUES ('psp_receivable','USD'),('merchant_payable','USD'),
                            ('bank_cash','USD'),('psp_fees','USD'),('suspense','USD');
```

Tests:
1. **Unbalanced rejected:** `BEGIN; INSERT ledger_tx ... RETURNING id; INSERT one entry of +100; COMMIT;`. Expect `ERROR: ledger_tx N unbalanced` at COMMIT.
2. **Idempotent refund under concurrency (Node):** 20 concurrent requests (`Promise.all`, each on its own `pool.connect()` client) each run the following, with the same key `refund:rf_1`:

```sql
BEGIN;
INSERT INTO ledger_tx (idempotency_key, kind) VALUES ($1, 'refund') ON CONFLICT DO NOTHING RETURNING id;
-- if no row returned: ROLLBACK; fetch existing; return it
INSERT INTO entries ... (+2500 merchant_payable, -2500 psp_receivable);
COMMIT;
```

   Expect `SELECT count(*) FROM ledger_tx WHERE idempotency_key = 'refund:rf_1'` = 1 and exactly 2 entries.
3. **Recon:**
   - Load a fake PSP charge-settlement CSV into `psp_report(ref, amount_minor)` with 100 rows, and post matching `kind = 'charge'` ledger transactions (`+amount psp_receivable`, `-amount merchant_payable`, `idempotency_key` = the PSP ref). Seed breaks: one PSP row with no ledger charge, one ledger charge with no PSP row, one with the amount off by 1.
   - Run:

```sql
SELECT coalesce(l.ref, p.ref) ref, l.amount_minor ours, p.amount_minor theirs,
       CASE WHEN l.ref IS NULL THEN 'missing_internal'
            WHEN p.ref IS NULL THEN 'missing_external'
            WHEN l.amount_minor <> p.amount_minor THEN 'amount_mismatch' END AS break
FROM (SELECT t.idempotency_key ref, SUM(e.amount_minor) FILTER (WHERE e.account_id='psp_receivable') amount_minor
      FROM ledger_tx t JOIN entries e ON e.tx_id = t.id
      WHERE t.kind = 'charge' GROUP BY 1) l
FULL OUTER JOIN psp_report p ON p.ref = l.ref
WHERE l.ref IS NULL OR p.ref IS NULL OR l.amount_minor <> p.amount_minor;
```

   Expect exactly the 3 seeded breaks. The `kind = 'charge'` filter matters: the refund from test 2 is not in a charge settlement file, and without the filter it shows up as a fourth `missing_external` break. Match refunds against the PSP's refund report the same way.

## Node.js angle

- Never hold money in JS `number` floats: `0.1 + 0.2 !== 0.3`. Keep integer minor units, and use `BigInt` once values can exceed 2^53.
- node-postgres returns `bigint` (int8) and `numeric` columns as strings by default, because they can exceed a JS number's 53-bit precision. That is safe; do not `parseFloat` them. Convert with `BigInt(row.amount_minor)` or a decimal library.
- A ledger transaction must run on one client from `pool.connect()`; separate `pool.query` calls are separate connections and separate transactions.
- Under `SERIALIZABLE`, wrap the transaction in a retry on SQLSTATE `40001` (`err.code === '40001'`), with an idempotency key so a retry never double-posts.

## Further reading

- Martin Fowler, "Accounting Patterns" (Account, Accounting Entry, Posting Rule)
- Modern Treasury, "Accounting for Developers" (blog series)
- Square engineering, "Books: an immutable double-entry accounting database service" (blog)
- TigerBeetle docs, "Financial accounting" concepts: https://docs.tigerbeetle.com/
- Stripe docs, Balance transactions and payout reconciliation report
