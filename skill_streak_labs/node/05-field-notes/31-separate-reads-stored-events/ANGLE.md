# Separate Reads, Stored Events: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Optimistic concurrency in node-postgres: catch `err.code === '23505'` (unique violation on `(stream_id, version)`), reload the stream and retry the command a bounded number of times.
- Run the projector as one long-lived async loop; on SIGTERM let the current batch commit before exiting, so the checkpoint and the read model stay in step.
- Wake the projector with Postgres `LISTEN`/`NOTIFY` (node-postgres: a dedicated `Client` that runs `LISTEN events` and handles `client.on('notification', msg => ...)`; don't `LISTEN` on a pool client, because it goes back to the pool and the subscription goes with it) instead of polling tightly; keep a slow poll as a fallback because notifications are lost while disconnected.
- Event payloads are JSON: `BigInt` throws in `JSON.stringify` and `Date` becomes a string. Version the event schema and convert explicitly when folding.

## Hands-on lab
```bash
docker run -d --name es-pg -e POSTGRES_PASSWORD=pw -p 5441:5432 postgres:18
```

```sql
CREATE TABLE events (
  global_pos bigserial PRIMARY KEY,
  stream_id text NOT NULL, version int NOT NULL,
  type text NOT NULL, data jsonb NOT NULL,
  UNIQUE (stream_id, version)
);
CREATE TABLE balances (account text PRIMARY KEY, balance bigint NOT NULL);
CREATE TABLE checkpoints (projector text PRIMARY KEY, last_pos bigint NOT NULL);
INSERT INTO checkpoints VALUES ('balances', 0);
```

Node tests (`node:test` + `pg`, i.e. node-postgres):

1. **Concurrency conflict:**
   - Seed `acct-1` with versions 1..4.
   - Two concurrent clients (`Promise.all`) each load (v4), fold, then `INSERT ... VALUES ('acct-1', 5, 'Withdrawn', ...)`.
   - Expect exactly one `23505 unique_violation`. The loser retries at v6 after reloading.
2. **Idempotent, restartable projector.** Loop:

```sql
BEGIN;
SELECT last_pos FROM checkpoints WHERE projector='balances' FOR UPDATE;
SELECT global_pos, stream_id, type, data FROM events WHERE global_pos > $last ORDER BY global_pos LIMIT 100;
-- for each: INSERT INTO balances ... ON CONFLICT (account) DO UPDATE SET balance = balances.balance + EXCLUDED.balance
UPDATE checkpoints SET last_pos = $max WHERE projector='balances';
COMMIT;
```

   - Generate 10,000 random deposit/withdraw events across 50 accounts.
   - Run the projector, and `kill -9` it (or `process.exit` after a random number of batches) several times, restarting each time.
   - Expect the final `balances` to equal the full recompute: `SELECT stream_id, SUM(CASE type WHEN 'Deposited' THEN (data->>'amt')::bigint ELSE -(data->>'amt')::bigint END) FROM events GROUP BY 1`.
3. **Late-commit gap (optional):**
   - Session A: `BEGIN; INSERT event ... RETURNING global_pos` (call it N, the next value of the sequence); don't commit.
   - Session B: inserts and commits; it gets N+1.
   - Run the projector; it advances its checkpoint to N+1.
   - Commit A.
   - Expect pos N never projected, because the checkpoint is already past it. This is the gap problem: a `bigserial` value is taken at insert time, not at commit time.

## How to test your understanding here

2. Hands-on in Postgres:
   - Create `events(stream_id, version, type, data jsonb, global_pos bigserial)` with `UNIQUE(stream_id, version)`.
   - Two concurrent clients (`Promise.all`) append version 5 to the same stream. Expect exactly one unique violation.
   - Write a projector that stores `last_pos` in the same transaction as its update. Kill it with `kill -9` mid-batch and restart. Expect the totals to match a full recompute.
