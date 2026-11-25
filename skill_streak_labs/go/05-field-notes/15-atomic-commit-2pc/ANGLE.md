# Atomic Commit Across Services: 2PC: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

```bash
for p in 5450 5451; do
  docker run -d --name tpc$p -e POSTGRES_PASSWORD=x -p $p:5432 postgres:18 -c max_prepared_transactions=10
done
export PGPASSWORD=x
for p in 5450 5451; do psql -h localhost -p $p -U postgres -c "CREATE TABLE acct(id int primary key, bal int); INSERT INTO acct VALUES (1,100);"; done
```

Session on each DB (two terminals):

```sql
BEGIN;
UPDATE acct SET bal = bal - 10 WHERE id = 1;   -- on 5450;  use + 10 on 5451
PREPARE TRANSACTION 't1';                       -- the session is now free; the txn persists
```

Third session on 5450:

```sql
SELECT bal FROM acct WHERE id = 1 FOR UPDATE NOWAIT;
-- ERROR: could not obtain lock on row in relation "acct": the prepared txn holds the row lock
SELECT bal FROM acct WHERE id = 1;   -- returns 100: plain reads aren't blocked, and the prepared change isn't visible yet
```

Fourth session on 5450:

```sql
SELECT gid, prepared, owner FROM pg_prepared_xacts;  -- shows t1
```

Restart while prepared: `docker restart tpc5450`, reconnect, and query `pg_prepared_xacts` again. Expected: `t1` is still there (durable), and the `FOR UPDATE NOWAIT` query still fails, so the lock survived the restart. Then run `COMMIT PREPARED 't1';` on both databases. The `FOR UPDATE NOWAIT` query now succeeds, and the balances are 90 on 5450 and 110 on 5451.

Experiment the in-doubt case: prepare on both, then `COMMIT PREPARED` only on 5450 and "crash" the coordinator (just stop). 5451 stays prepared with its lock held until you decide.
