# Selling Limited Seats Safely

Full notes: [NOTES.md](NOTES.md)

_Field Note · Concurrency, Payments · ~25 min_

## What it covers
Two people click the same seat in the same millisecond. One must lose, and neither may be charged for a seat they don't get. The same problem sits under concert tickets, hotel rooms, flights and limited-stock drops.

## Core ideas to own
- Flow: hold (with expiry) → pay → confirm. Release on expiry or cancel.
- The database is the final arbiter, using either:
  - a conditional update: `UPDATE seats SET status='held', holder=$u, hold_until=now()+'10 min' WHERE id=$s AND (status='available' OR (status='held' AND hold_until < now()))`, then check that the rowcount is 1. The `status='held'` guard matters: a sold seat keeps its old `hold_until`, so without it the seat could be held and sold again; or
  - `UNIQUE(event_id, seat_id)` on bookings.
- Counted stock: `UPDATE stock SET available = available - $n WHERE id=$i AND available >= $n`.
- Pessimistic locking (`SELECT ... FOR UPDATE`) vs optimistic (version column, retry on conflict). Under heavy contention, optimistic locking means lots of retries.
- Flash-sale hot rows:
  - A virtual waiting room admits users at a sustainable rate.
  - Pre-load inventory tokens into Redis (`DECR`) as a front gate, but the DB stays authoritative.
  - Shard counted stock into N sub-rows.
- Expiry: treat expired holds as free at read time, and have a sweeper clean them up. At confirm, re-check that the hold is still yours and still valid.
- Payment interplay:
  - Never hold DB locks during the PSP call.
  - Idempotency key on confirm.
  - Authorize at hold, capture at sold: take a card authorization during the hold, flip the seat to `sold` with a conditional update, then capture. On 0 rows (hold lost), void the authorization, so nobody is charged for a seat they didn't get.
  - If you charged up front and payment succeeds after the hold expired, either honour it if the seat is still free or refund automatically.
- The seat map can be cached or stale. Correctness lives only in the write.

## Classic traps interviewers probe
- Check-then-insert (`SELECT` available, then `INSERT`) without a lock or constraint.
- Holds that never expire.
- A Redis counter treated as the truth.
- A long transaction wrapping the payment call.
- An expiry predicate without `status='held'`, which re-sells sold seats.
- Charging at hold and refunding later, instead of authorize-then-capture.

## How to test your understanding here
1. Self-quiz
   1. Why is SELECT-then-UPDATE broken under concurrency?
   2. Write the single statement that safely holds a seat.
   3. Where do you put a Redis pre-check, and what's the risk?
   4. Payment came back after the hold expired. What now?
   5. Pessimistic or optimistic lock for a 50k-person drop on 500 seats?
   <details><summary>Answers</summary>

   1. Both transactions read "available" before either writes, and both write.
   2. The conditional `UPDATE ... WHERE id=? AND (status='available' OR (status='held' AND hold_until<now()))`, then check the rowcount. Without `status='held'`, a sold seat whose old hold time has passed matches too.
   3. Before the DB, as an admission filter. Risk: drift from the DB on crashes, so reconcile, and let the DB stay final.
   4. With authorize-then-capture, only an authorization exists: if the seat is still free, take it atomically and capture; otherwise void the authorization and tell the user. If you charged up front, the fallback is the same check with an automatic refund.
   5. Neither at the row. Put a queue or waiting room in front and admit users at the DB's sustainable rate. Then a conditional update is enough.
   </details>
2. Hands-on: `node lab/booking.ts` (no Docker), then a Postgres `seats` table and Node (`pg`) with 500 concurrent buyers booking seat 42.
   - Version A, `SELECT status` then `UPDATE`: expect more than one "success".
   - Version B, conditional `UPDATE` plus rowcount check: expect exactly one.
   - Set `hold_until` in the past and check that another user can now hold the seat.

## Links to practice items
- Blueprints: Seat Sale Rush
- Workbench: Stock Holds and Releases; Charge Once, Answer Twice; Concurrent Wallet
- Field Notes: Transactions, Isolation and Indexes (04); One Worker at a Time: Distributed Locks (25)
