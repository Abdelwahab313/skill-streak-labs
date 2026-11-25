# Double-Entry Books and Reconciliation: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Never hold money in JS `number` floats: `0.1 + 0.2 !== 0.3`. Keep integer minor units, and use `BigInt` once values can exceed 2^53.
- node-postgres returns `bigint` (int8) and `numeric` columns as strings by default, because they can exceed a JS number's 53-bit precision. That is safe; do not `parseFloat` them. Convert with `BigInt(row.amount_minor)` or a decimal library.
- A ledger transaction must run on one client from `pool.connect()`; separate `pool.query` calls are separate connections and separate transactions.
- Under `SERIALIZABLE`, wrap the transaction in a retry on SQLSTATE `40001` (`err.code === '40001'`), with an idempotency key so a retry never double-posts.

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

## How to test your understanding here

2. Hands-on in Postgres:
   - Create `accounts`, `ledger_tx(idempotency_key UNIQUE)` and `entries(tx_id, account_id, amount bigint, currency)`.
   - Add a deferred constraint trigger that rejects a transaction whose entries don't sum to zero.
   - Fire the same refund from 20 concurrent requests (`Promise.all`). Expect exactly one `ledger_tx`.
   - Load a fake PSP CSV into a table and `FULL OUTER JOIN` on reference. Expect exactly the breaks you seeded.
