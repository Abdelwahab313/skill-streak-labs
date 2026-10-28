# Stock Holds and Releases

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · concurrency · 4 stages · 100 min_

Node/TypeScript mirror of `../../../go/04-workbench/03-stock-holds-and-releases/` (Go).

## Problem
An inventory reservation service in four stages: stock and reservations, then confirm/cancel with idempotent states, then no overselling under contention, then time-based expiry. Core invariant: supplied = available + reserved + sold, at all times.

## Stages
### Stage 1: Stock and reservations
- Constraint: add stock per SKU; reserve N units for an order; reject when there isn't enough.
- Naive pitfalls: decrementing a single "stock" number so reserved and sold can't be told apart; negative or fractional quantities; IDs from `Math.random()`.
- Design: one store record per SKU `{supplied, available, reserved, sold}`; one per reservation `{id, items, state, createdAt}`; IDs from `crypto.randomUUID()`.

### Stage 2: Confirm and cancel, idempotently
- Constraint: confirm moves reserved to sold; cancel moves reserved back to available; repeated calls are safe.
- Naive violations: a double cancel returns stock twice; confirm after cancel sells phantom units; no explicit state machine.
- Design: state machine `reserved → confirmed | cancelled | expired`. Terminal states absorb repeats (same result, no side effect); illegal transitions throw.

### Stage 3: No overselling under concurrent requests
- Constraint: many concurrent reserve/confirm/cancel calls on the same hot SKU.
- Naive violations:
  - Check-then-act across an `await`: `const st = await store.get(k); if (st.available >= n) { st.available -= n; await store.set(k, st) }`. 1,000 requests all read 100 and all succeed.
  - Confirm and cancel both read `state === 'reserved'` before either writes, so both win.
  - The reservation's state and the SKU counters updated under different locks.
- Design: a per-key async mutex. Every operation locks its reservation key and all its SKU keys in one global sorted order, then re-reads inside the lock. Multi-SKU orders check every SKU before writing any.
- Across processes the mutex must move into the store: a conditional `UPDATE stock SET available = available - $n WHERE sku = $1 AND available >= $n`, or a Redis Lua script.

### Stage 4: Time-based expiry
- Constraint: reservations expire after a TTL if not confirmed, and the stock returns to available.
- Naive violations: the sweeper and confirm racing so one reservation ends both expired and confirmed; `Date.now()` hard-coded so tests must sleep; a sweeper holding a global lock for the whole scan.
- Design: injected `Clock`; a lazy expiry check inside every locked transition, plus a sweeper that scans unlocked and then locks and re-checks each due reservation. Expiry goes through the same locks and state machine, so exactly one of confirm/expire wins.

## How to test it here
`starter/stage1.test.ts` … `stage4.test.ts` (node:test). Run `node --test "04-workbench/03-stock-holds-and-releases/starter/*.test.ts"` from `skill_streak_labs/node/`.
- Stage 1: reserve within and beyond stock, accumulation (read back through a second service on the same store), invalid quantities, unknown SKU, unique IDs.
- Stage 2: confirm, cancel, idempotent repeats, illegal transitions, unknown reservation.
- Stage 3: hot SKU 100/900, confirm-versus-cancel single winner, random ops keep the invariant, `reserveMany` all-or-nothing, `reserve('B')` completes while `reserve('A')` is paused in the store (catches one global lock), opposite-order orders finish within 10 s.
- Stage 4: inclusive TTL, lazy expiry, cancel after expiry, confirmed never expires, TTL 0, confirm racing a looping sweeper.

## Interview follow-ups
- How would this map to SQL? A conditional `UPDATE ... WHERE available >= $n` and the reservation row's state change in the same transaction; check the affected row count.
- Hot SKU at scale? Split stock into buckets (sharded counters), or pre-allocate quotas per node.
- Why lazy plus sweeper expiry? Lazy gives correctness on access; the sweeper reclaims stock nobody touches.
- Expiry while payment is in flight? Extend the hold when payment starts, or accept the race and refund a late success.
- Why is a `setInterval` sweeper risky in Node? It overlaps itself if one sweep takes longer than the interval. Chain `setTimeout` after each sweep instead.

## Verification
- 24 acceptance tests (stage 1: 6, 2: 6, 3: 6, 4: 6) in `starter/stage*.test.ts`.
- Reference (`starter/reference.ts.txt`) copied over `inventory.ts` in a scratch copy: 24/24 pass, Node 22.22.3, 2026-10-28.
- Naive reference with locking removed fails 4 of 6 stage 3 tests and the stage 4 sweeper race (the all-or-nothing and distinct-SKU checks need no locks to pass). A variant that takes one global lock fails the distinct-SKU test.
- Stubs as shipped: 24/24 fail, each with "not implemented". `tsc --noEmit` clean for this folder.
