# Atomic Commit Across Services: 2PC: Node.js angle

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

## Node.js angle

- node-postgres just sends SQL, so `PREPARE TRANSACTION 'gid'` / `COMMIT PREPARED 'gid'` work on a checked-out client, but Postgres ships with `max_prepared_transactions = 0` (see Mechanics) and a crashed coordinator leaves in-doubt transactions holding locks until someone resolves them.
- Never hold a `pg` client (and its row locks) open across a remote HTTP call; a slow downstream turns into pool exhaustion for unrelated requests.
- In Node microservices the practical answer is a saga with an outbox table and a poller/CDC; durable-execution engines (Temporal's TypeScript SDK, `@temporalio/workflow`) make the saga's state machine explicit.
- A process that crashes between steps must be able to resume: persist the step state before each side effect, keyed by an id that downstream calls use as their idempotency key.
