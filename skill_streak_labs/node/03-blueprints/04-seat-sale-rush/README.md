# Seat Sale Rush

Practice brief: [PROBLEM.md](PROBLEM.md)

_Blueprint · distributed · mid · 7 parts · 60 min_

## Prompt
Booking backend for an events platform where thousands of people compete for the same seats the moment a popular show goes on sale.

## Requirements to pin down
Functional
- Browse an event and its seat map; reserved seats by ID and general-admission (GA) sections by count.
- Hold seats for 8 minutes while the user pays; confirm on payment; release on expiry or cancel.
- At most 6 tickets per user per event.
- Organisers can release extra seats during a sale.

Non-functional
- Zero overselling and zero double charging. Correctness beats availability on the booking path.
- Hold p99 under 500 ms; the seat map may be up to 2 seconds stale.
- Survive the biggest on-sale: a 50,000-seat stadium with 2M users arriving in the first 10 minutes.
- A fair chance for humans; scalper bots are a known problem.
- Each event's inventory lives in one region.

Out of scope for v1: resale, refunds, dynamic pricing.

Questions to ask (each has an answer in the facts table)
- Hold time and per-user ticket limit?
- Payment provider latency, decline rate, and timeout behaviour?
- How stale may the seat map be?
- Can organisers add inventory mid-sale?

## Back-of-envelope numbers
- Arrivals: 2M users in 10 minutes ≈ 3,300/s on average, with a much sharper spike in the first seconds (the bot curveball is 100,000 sessions in one second).
- Seat-map reads: if each waiting user refreshes every 5 s, 2M users generate about 400K reads/s. That is a CDN/cache problem, not a database problem: the availability of 50,000 seats is a 6.25 KB bitmap, rebuilt at most every 1–2 s and served from the edge within the 2-second staleness budget.
- Supply: 50,000 seats at 2–6 per order is roughly 8,300–25,000 orders. Holds last 8 minutes, the payment provider takes up to 3 s, and about 2% decline, so the stadium sells out in minutes no matter how fast the backend is; the backend's job is to stay correct and protect the inventory store.
- Hold attempts: most of 2M users wanting the same few thousand best seats means most attempts fail on contention. Admit users from a waiting room at a rate the inventory store sustains comfortably (hundreds of holds/s per event), rather than letting thousands of contended row updates per second reach it.
- Inventory size: 50,000 seat rows × ~100 B ≈ 5 MB per event. Tiny; the problem is contention, not size.

## API + data model sketch
```
GET  /events/{id}/seatmap                               -> bitmap + sections (CDN, ≤2 s stale)
POST /events/{id}/holds {seat_ids | {section, qty}}      (Idempotency-Key header)
     -> 201 {hold_id, expires_at} | 409 seats taken | 422 over the 6-ticket limit
POST /holds/{id}/pay {payment_method}                   (idempotency key = hold_id)
     -> 200 order | 202 payment pending | 410 hold expired
DELETE /holds/{id}
```
```
seats(event_id, seat_id, status ENUM(available, held, paying, sold), hold_id, hold_until, PRIMARY KEY(event_id, seat_id))
ga_sections(event_id, section_id, remaining)
holds(id, user_id, event_id, status, expires_at)
user_event_tickets(user_id, event_id, count CHECK (count <= 6), PRIMARY KEY(user_id, event_id))
orders(id, hold_id UNIQUE, user_id, payment_ref UNIQUE, status)
```
Seat state machine: `available → held → paying → sold`, with `held → available` on expiry or cancel and `paying → available` only after the provider confirms the payment failed.

## High-level design
- Waiting room in front of on-sale events: users get a signed admission token bound to their account, and are admitted at the rate the inventory service can sustain. Bot defence happens here (verified accounts, CAPTCHA or device attestation, one token per account and payment instrument).
- Seat map: inventory changes publish to a bitmap per event, rebuilt at most every 1–2 s and served from the CDN.
- Hold, in one transaction:
  1. Lock the requested seats in a fixed order: `SELECT seat_id FROM seats WHERE event_id=$1 AND seat_id = ANY($2) ORDER BY seat_id FOR UPDATE`.
  2. `UPDATE seats SET status='held', hold_id=$3, hold_until=now() + interval '8 minutes' WHERE event_id=$1 AND seat_id = ANY($2) AND (status='available' OR (status='held' AND hold_until < now()))`. Succeed only if the row count equals the number requested; otherwise roll back (all-or-nothing).
  3. `UPDATE user_event_tickets SET count = count + $4 WHERE user_id=$5 AND event_id=$1 AND count + $4 <= 6` (insert the row first if absent). Zero rows means the 6-ticket limit is hit; roll back.
  The `status='held'` guard matters: a sold seat keeps its old `hold_until`, so a predicate without it would let an expired timestamp re-open a sold seat.
- Pay: move the hold to `paying` (the sweeper never expires `paying` seats), call the provider with idempotency key = hold_id, then `paying → sold` and create the order in one transaction.
- Payment timeout with unknown outcome is not a failure: the seats stay `paying`, and a reconciler queries the provider by idempotency key (or waits for the webhook) and then confirms or releases. A double-tapped "Pay" reuses the same idempotency key, so there is one charge.
- GA sections: `UPDATE ga_sections SET remaining = remaining - $n WHERE event_id=$1 AND section_id=$2 AND remaining >= $n`; split very hot sections into several counter rows.
- Durability: synchronous replication for the inventory database, so a failover never loses an acknowledged hold or sale. A post-sale reconciliation proves every seat has at most one order and every captured payment maps to a seat.

## Hard parts / where it breaks
- Check-then-act race (SELECT available, then UPDATE) double-sells; the conditional update is the atomic step.
- Deadlocks on multi-seat holds: a single `UPDATE ... seat_id = ANY($2)` locks rows in plan order, not array order, so two overlapping holds can deadlock. Lock with `ORDER BY seat_id FOR UPDATE` first, and still retry on a deadlock error.
- Hold expires at 8:00, payment succeeds at 8:01: avoided by moving to `paying` before calling the provider, so the seat cannot be resold while payment is in flight.
- Payment provider down mid-sale: stop admitting users to payment, keep their holds (or extend them by a fixed grace period), and show a clear message; do not release seats while outcomes are unknown.
- Inventory failover mid-sale: with synchronous replication, no acknowledged sale is lost; without it, a lost write re-opens a sold seat.
- Organiser releases 5,000 seats: insert them as `available`; the next bitmap rebuild shows them, and the waiting room raises its admission rate.
- Bots: identity-bound admission tokens, per-account and per-payment-instrument limits, rate limits per device.

## How to test the design here
- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('no double sell under contention', ...)` titles in `node:test`.
- Node (`pg`) + Postgres (local Docker) prototype of the hold path. Size the `pg.Pool` (`max`, default 10 — verified, node-postgres docs, 2026-10-27) to at least the test's concurrency, or the pool queues callers in-process and Postgres never sees the contention.
  - `TestNoDoubleSellUnderContention`: 500 concurrent callers (`Promise.all`) each try to hold the same 4 seats; exactly one hold succeeds, and the seats table shows 4 held rows with one hold_id.
  - `TestMultiSeatAllOrNothing`: user A holds seat 2; user B requests seats 1–3; B gets a 409 and seats 1 and 3 remain available.
  - `TestNoDeadlockOverlappingHolds`: random overlapping seat sets from 200 concurrent callers; zero deadlock errors (sorted `FOR UPDATE` locking).
  - `TestExpiredHoldReclaimable`: fake clock or `hold_until` in the past; a new hold succeeds; paying with the old hold returns 410.
  - `TestSoldSeatNeverReheld`: sell a seat, move its old `hold_until` into the past, try to hold it; zero rows updated.
  - `TestTicketLimit`: one user's concurrent holds totalling 8 seats; at most 6 succeed.
  - `TestGACounterNeverNegative`: 1000 concurrent buys of 1 against remaining=100; exactly 100 succeed.
- Load: k6 on-sale script ramping to 5 K holds/s on one event; watch lock waits (`pg_stat_activity`) with and without the waiting room.

## Interview follow-ups
- Pessimistic (`SELECT ... FOR UPDATE`) vs optimistic (version column / conditional update)? A conditional update is the shortest-lived; multi-seat holds add a sorted `FOR UPDATE` to fix the lock order.
- Why not Redis only? Fine as a hot-path filter if the database remains the source of truth and reconciliation exists; zero-oversell needs durable, replicated writes.
- Seat map consistency? Eventually consistent display; the booking write is the only exact check.
- Scale across many events? Partition by event_id; the hot event is the problem, not the total.
- How do you rehearse an on-sale? Replay a synthetic crowd against a staging copy at full scale, with kill switches for admission rate and payment.
