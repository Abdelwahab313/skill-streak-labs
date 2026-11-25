# Selling Limited Seats Safely: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Node removes thread races but not check-then-act races: anything between two `await`s can interleave with every other request. The atomic unit has to be one SQL statement, a transaction on one dedicated client, or a Redis Lua script.
- `pool.query` may run consecutive statements on *different* connections; `BEGIN`/`COMMIT` via `pool.query` is a silent bug. Use `const c = await pool.connect()` and `c.release()` in `finally`.
- Watch compound assignment across `await` (`x += await f()`), shown above — ESLint's core rule `require-atomic-updates` flags exactly this pattern; it is not in `eslint:recommended`, so enable it explicitly (checked in the ESLint repo, 2026-10-28).
- Hold expiry with `setTimeout` per hold dies with the process; store `hold_until` in the DB and let the conditional `UPDATE` (or a sweeper job) treat expired holds as free.
- Flash sales: put a waiting room/queue before the API so the pool (e.g. 50 connections) is not the queue; a 10k-deep `pg` pool wait queue is just unbounded latency.

## Hands-on lab
```bash
docker run -d --name booklab -e POSTGRES_PASSWORD=pw -p 55436:5432 postgres:18
psql postgres://postgres:pw@localhost:55436/postgres -c \
 "CREATE TABLE seats(seat_id int PRIMARY KEY, status text NOT NULL DEFAULT 'available', holder int, hold_until timestamptz);
  INSERT INTO seats(seat_id) SELECT generate_series(1,100);"
```

Node with `pg` (scratch dir: `npm i pg`; `new Pool({ max: 50 })`), 500 concurrent buyers, all for seat 42, started together with `Promise.all`:

Version A (racy):
```ts
const { rows } = await pool.query('SELECT status FROM seats WHERE seat_id=42');
if (rows[0].status === 'available') {
  await pool.query('UPDATE seats SET status=$2, holder=$1 WHERE seat_id=42', [user, 'held']);
  successes++;
}
```
Expected: `successes > 1` (often dozens) and the final holder is whichever committed last.

Version B (correct):
```ts
const { rowCount } = await pool.query(
  `UPDATE seats SET status='held', holder=$1, hold_until=now()+interval '10 minutes'
   WHERE seat_id=42 AND (status='available' OR (status='held' AND hold_until < now()))`, [user]);
if (rowCount === 1) successes++;
```
Expected: `successes == 1` on every run (run 20 times).

No-Docker version: `node lab/booking.ts` runs both versions against an in-memory fake where each statement is atomic but nothing holds between two statements. Output on Node v22.22.3, 2026-10-28; `first holder` is whichever buyer won that run, so it changes between runs, while every other value is fixed:

```
version A (SELECT then UPDATE), 500 buyers x 20 runs: successes per run min=500 max=500
version B (conditional UPDATE + rowCount), 500 buyers x 20 runs: successes per run min=1 max=1
expired hold: first holder=0, re-hold rowCount=1, new holder=9999
sold seat with past hold_until: re-hold rowCount=0, status=sold, holder=9999
```

The last line is the reason for `status='held'` in the predicate: a sold seat keeps its old `hold_until`, and `OR hold_until < now()` alone would hand it to a new buyer.

In the fake every buyer reads before anyone writes, so all 500 "succeed"; a real Postgres run spreads out more, but any count above 1 is the same bug.

A trap found while writing this lab: `successes += await db.conditionalHold(user)` produced **0** successes. `a += await f()` reads `a` *before* the await, so 500 concurrent continuations each write back `0 + rows`. Assign the awaited value to a local first.

Expiry: `UPDATE seats SET hold_until = now() - interval '1 second' WHERE seat_id=42;` then run Version B once with a new user → rowcount 1, holder changes.

Bonus: wrap Version A in `BEGIN ISOLATION LEVEL SERIALIZABLE` (one `pool.connect()` client per transaction, never `pool.query` across statements) and retry when `err.code === '40001'`: successes become exactly 1, with many serialization failures retried.

## How to test your understanding here

2. Hands-on: `node lab/booking.ts` (no Docker), then a Postgres `seats` table and Node (`pg`) with 500 concurrent buyers booking seat 42.
   - Version A, `SELECT status` then `UPDATE`: expect more than one "success".
   - Version B, conditional `UPDATE` plus rowcount check: expect exactly one.
   - Set `hold_until` in the past and check that another user can now hold the seat.
