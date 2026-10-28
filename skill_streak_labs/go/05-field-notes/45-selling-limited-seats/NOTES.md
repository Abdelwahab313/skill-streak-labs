# Selling Limited Seats Safely

_Field Note · Concurrency, Payments · ~25 min_

## Mental model

Booking is a **two-step state machine over a scarce resource**: `available → held (by user U until T) → sold`, with `held → available` on expiry or cancel. The hard constraint is "never sell one unit twice"; the soft constraint is "don't take money for a unit you can't deliver". Both reduce to doing every state transition as a **single atomic conditional write** — "set held where status is available" — and treating payment as a separate step that only proceeds while the hold is still valid, with a compensating refund if it isn't.

```
            hold(U, T)                    pay ok + hold valid
 available ───────────> held(U, until T) ────────────────────> sold
     ^                     │   │
     └──── expiry / cancel ┘   └── pay ok but hold expired ──> refund (compensate)

 SQL: UPDATE seats SET status='held', holder=$u, hold_until=now()+'10 min'
      WHERE seat_id=$s AND (status='available' OR (status='held' AND hold_until < now()))
      -- rowcount 1 = you got it, 0 = someone else did
```

## Mechanics

1. **Check-then-act is the bug.** `SELECT status` then `UPDATE` lets two transactions both see `available` under READ COMMITTED. Fix with one of:
   - *Conditional update* (above): the row lock taken by `UPDATE` serializes contenders; the second re-evaluates the `WHERE` after the first commits and matches 0 rows (Postgres READ COMMITTED behavior for UPDATE).
   - *Pessimistic lock*: `SELECT ... FOR UPDATE` then update in the same transaction.
   - *Optimistic version*: `UPDATE ... WHERE version = $v`; retry on 0 rows.
   - *Unique constraint*: `INSERT INTO bookings(seat_id, show_id)` with a unique index — the DB rejects the second.
2. **Counted inventory (GA tickets, SKU stock)**: `UPDATE stock SET available = available - $n WHERE sku=$s AND available >= $n`. One hot row becomes a contention point under flash sales; mitigations: split stock into N sub-buckets and pick randomly, or pre-allocate tokens into a queue (Redis list) and pop.
3. **Holds and expiry.** Holds have a deadline; expiry can be lazy (treat `hold_until < now()` as available in the WHERE clause, as above) plus a sweeper for cleanliness. Lazy expiry means no race between a sweeper and a payment.
4. **Payment: authorize at hold, capture at sold.** Order: hold → create a payment with manual capture and idempotency key = booking id, so the PSP only *authorizes* (reserves) the money → on authorization, `UPDATE seats SET status='sold' WHERE seat_id=$s AND holder=$u AND status='held'` (and hold not expired, or allow a grace window) → if 1 row, capture the authorization; if 0 rows, the hold was lost, so void the authorization. A void releases the customer's funds with no refund, no refund fees and no "charged but no ticket" window. Capture promptly: card authorizations expire after a few days. Charging immediately and refunding on 0 rows also works, but it is the worse answer. Payment and seat state live in different systems, so this is a saga, not a transaction; record each step so a crash between "sold" and "capture" is retried, not forgotten.
5. **Flash-sale front door.** Thousands of users for 500 seats: put a virtual waiting room in front (admit N users per second with signed tokens), rate-limit per user, and serve seat maps from cache (seat availability can be slightly stale; the write is authoritative).
6. **Fairness and bots.** Per-account limits, CAPTCHA/queue tokens, holds bound to session, max seats per hold.
7. **Idempotency everywhere.** Client retries of "hold" or "pay" with the same request id must return the same result.

## Trade-offs

| Technique | Throughput on hot item | Complexity | Failure behavior |
|---|---|---|---|
| Conditional UPDATE | Serialized on row lock | Low | Losers get clean "taken" |
| SELECT FOR UPDATE | Serialized, longer locks | Low | Lock waits, deadlocks if multi-seat unordered |
| Optimistic version | Retries under contention | Medium | Retry storms on hot rows |
| Redis atomic decrement / Lua | Very high | Medium | Must reconcile with DB, persistence risk |
| Pre-allocated token queue | Very high | Medium | Unused tokens must return on expiry |
| Serializable isolation | Correct by default | Low code, retries needed | Serialization failures to retry |

## Failure modes in production

1. **Same seat sold to two people** → read-then-write race → conditional update/unique constraint, rowcount check.
2. **Customer charged, no ticket** → payment captured before the seat was secured, and the hold expired meanwhile → authorize first, make the `sold` transition conditional on holder, capture only on 1 row and void on 0; if you charged up front, refund automatically on 0 rows.
3. **Deadlocks booking multiple seats** → rows locked in different orders → lock seats in sorted id order; single statement `UPDATE ... WHERE seat_id = ANY($ids)` and check rowcount = len.
4. **DB at 100% CPU during on-sale** → everyone polling seat map and hammering the hot row → waiting room, cached seat map, bucketed counters.
5. **Seats stuck "held" forever** → sweeper crashed; expiry only via sweeper → lazy expiry in the claim predicate.
6. **Oversell after Redis failover** → counter in Redis lost recent decrements → DB as authority, Redis only as a gate, reconcile.

## Worked interview answer

"Two users click the same seat at the same millisecond. Walk me through what your system does."

"Both requests try the same atomic transition: `UPDATE seats SET status='held', holder=me, hold_until=now()+10min WHERE seat_id=42 AND (status='available' OR hold expired)`. Postgres row-locks seat 42 for the first; the second waits, then re-checks the WHERE after the first commits and updates zero rows. So exactly one gets rowcount 1 and the other gets a clean 'seat just taken' — no one has paid yet. The winner goes to payment with the booking id as the idempotency key. The payment is an authorization, not a charge. When the PSP confirms it, I flip the seat to sold with another conditional update requiring that I'm still the holder, and only then capture. If that updates zero rows — the hold expired during a slow payment and someone else took it — I void the authorization, so the customer was never charged, and tell the user. Expiry is lazy, built into the claim predicate, so there's no sweeper race. For a big on-sale I add a waiting room that admits users at a rate the DB can absorb and serve the seat map from cache, because seat-map reads can be slightly stale but the claim write can't."

## Hands-on lab

```bash
docker run -d --name booklab -e POSTGRES_PASSWORD=pw -p 55436:5432 postgres:18
psql postgres://postgres:pw@localhost:55436/postgres -c \
 "CREATE TABLE seats(seat_id int PRIMARY KEY, status text NOT NULL DEFAULT 'available', holder int, hold_until timestamptz);
  INSERT INTO seats(seat_id) SELECT generate_series(1,100);"
```

Go in a scratch module (the labs module is stdlib-only; `go get github.com/jackc/pgx/v5`), `pgxpool` with `MaxConns` 50, 500 goroutines, all for seat 42, released together via a closed channel:

Version A (racy):
```go
var status string
tx.QueryRow(ctx, `SELECT status FROM seats WHERE seat_id=42`).Scan(&status)
if status == "available" {
    tx.Exec(ctx, `UPDATE seats SET status='held', holder=$1 WHERE seat_id=42`, user)
    successes.Add(1)
}
```
Expected: `successes > 1` (often dozens) and the final holder is whichever committed last.

Version B (correct):
```go
tag, _ := pool.Exec(ctx, `UPDATE seats SET status='held', holder=$1, hold_until=now()+interval '10 minutes'
   WHERE seat_id=42 AND (status='available' OR (status='held' AND hold_until < now()))`, user)
if tag.RowsAffected() == 1 { successes.Add(1) }
```
Expected: `successes == 1` on every run (run 20 times).

Expiry: `UPDATE seats SET hold_until = now() - interval '1 second' WHERE seat_id=42;` then run Version B once with a new user → rowcount 1, holder changes.

Bonus: wrap Version A in `BEGIN ISOLATION LEVEL SERIALIZABLE` and retry on SQLSTATE `40001`: successes become exactly 1, with many serialization failures retried.

## Further reading

- PostgreSQL docs, "Transaction Isolation" (READ COMMITTED UPDATE re-check behavior, SERIALIZABLE): https://www.postgresql.org/docs/current/transaction-iso.html
- PostgreSQL docs, "Explicit Locking" (row-level locks, deadlocks): https://www.postgresql.org/docs/current/explicit-locking.html
- Garcia-Molina & Salem, "Sagas", SIGMOD 1987.
- Martin Kleppmann, *Designing Data-Intensive Applications*, ch. 7 (write skew, phantoms).
