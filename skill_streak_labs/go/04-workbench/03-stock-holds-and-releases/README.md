# Stock Holds and Releases

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · concurrency · 4 stages · 100 min_

## Problem
An inventory reservation service in four stages: stock + reservations, then confirm/cancel with idempotent states, then no overselling under contention, then time-based expiry. Core invariant (from the listing): supplied = available + reserved + sold, at all times.

## Stages
### Stage 1: Stock + reservations
- Constraint: add stock per SKU; reserve N units for an order; reject when insufficient.
- Naive pitfalls: decrementing "stock" directly so reserved and sold cannot be told apart; negative quantities.
- Design: per SKU `{available, reserved, sold}`; reservation record `{id, sku, qty, state}`.

### Stage 2: Confirm/cancel with idempotent states
- Constraint: confirm moves reserved to sold; cancel moves reserved back to available; repeated calls are safe.
- Naive violations: double cancel returns stock twice; confirm after cancel sells phantom units; no state machine.
- Design: state machine `reserved -> confirmed | cancelled | expired`, terminal states absorb repeats (same result, no side effect); illegal transitions return an error.

### Stage 3: No overselling under contention
- Constraint: many concurrent reserve/confirm/cancel calls on the same hot SKU.
- Naive violations: check-then-act (`if available >= n { available -= n }`) across goroutines oversells; a reservation's state change and the counters updated under different locks.
- Design: per-SKU mutex covering both the counters and the reservation state transition. A reservation can span several SKUs (`ReserveMany`), so `ReserveMany`, `Confirm`, `Cancel` and expiry all lock every SKU of the reservation in one global sorted order; reserve is all-or-nothing. Don't call slow dependencies (even the clock) under a lock wider than the SKUs involved.

### Stage 4: Time-based expiry
- Constraint: reservations expire after a TTL if not confirmed; stock returns to available.
- Naive violations: expiry sweeper and confirm racing so the same reservation is both expired and confirmed; `time.Now()` hard-coded so tests sleep; a sweeper that holds a global lock.
- Design: injected `Clock`; lazy expiry check on every access plus a periodic sweeper; transition `reserved -> expired` goes through the same per-SKU lock and state machine, so exactly one of confirm/expire wins.

## How to test it here
`starter/stage1_test.go` … `stage4_test.go` (package `inventory`, fake `Clock`). Run `go test -race -count=20 ./04-workbench/03-stock-holds-and-releases/...` from `skill_streak_labs/go/`.
- Stage 1: reserve within stock, reserve beyond stock rejected with stock unchanged, `AddStock` accumulates, invalid quantity, unknown SKU, unique reservation IDs.
- Stage 2: confirm moves reserved to sold, cancel returns stock, double cancel and double confirm are idempotent, illegal transitions rejected, unknown reservation.
- Stage 3: hot SKU (100 stock, 1,000 goroutines → exactly 100 succeed); confirm racing cancel has exactly one winner; random ops on 3 SKUs keep the invariant; `ReserveMany` all-or-nothing; a `Reserve` on B completes while a `Reserve` on A is paused inside the clock (catches one global lock); opposite-order multi-SKU orders finish within 10 s.
- Stage 4: sweeper expires at the TTL (inclusive), lazy expiry on access, cancel after expiry releases nothing twice, confirmed never expires, `ttl == 0` never expires; confirm vs sweeper race with a barrier at the TTL jump (exactly 250 confirmed, 250 expired, invariant holds).

## Interview follow-ups
- How would this map to SQL? Conditional `UPDATE stock SET available = available - $n WHERE sku = $1 AND available >= $n`, plus reservation row state transitions in the same transaction.
- Hot SKU at scale? Split stock into buckets (sharded counters) or pre-allocate quotas per node.
- Why lazy plus sweeper expiry? Lazy gives correctness on access; sweeper reclaims stock nobody touches.
- Expiry while payment is in flight? Extend the hold on payment start, or accept and refund on late success.

## Verification
- acceptance tests pass against reference (go test -race), 2026-10-27
- 24 (stage 1: 6, 2: 6, 3: 6, 4: 6) acceptance tests in `starter/stage*_test.go`; all fail against the stubs with "not implemented"; `go vet` clean
- reference solution: `starter/reference.go.txt` (not compiled; copy over the stub file to run it)
- reference passes the confirm-vs-expire race 2,000/2,000 with `-cpu=1` and 200/200 with `-race`; a global-lock variant of the reference fails the distinct-SKU test, 2026-10-28
