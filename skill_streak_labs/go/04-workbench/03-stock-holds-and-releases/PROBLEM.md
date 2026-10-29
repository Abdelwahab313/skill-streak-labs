# Stock Holds and Releases

_Workbench · concurrency · 4 stages · 100 min_

Practice brief written for this repo. Answer notes live in [README.md](README.md) — don't open them until you finish.

## Overview

Checkout holds stock for a customer while they pay. Build the in-memory reservation core in Go. The interviewer gives you one stage at a time.

One invariant holds for every SKU at every moment, under any interleaving:

```
Supplied == Available + Reserved + Sold      (and no counter is ever negative)
```

- Package: `starter/` (`package inventory`). Implement the stubs in `starter/inventory.go`; do not change the test files.
- Time comes from an injected `Clock` (`Now() time.Time`). Tests use a fake clock.
- Time box: stage 1 ~15 min, stage 2 ~20 min, stage 3 ~35 min, stage 4 ~30 min.

```go
type Stock struct { Supplied, Available, Reserved, Sold int64 }
func New(clock Clock, ttl time.Duration) *Service // ttl used from stage 4; 0 = never expires
```

## Stage 1 — Stock and reservations

Requirements:
- Add stock to a SKU. The first `AddStock` creates the SKU, and later calls add to it.
- Reserve `qty` units. A reservation moves units from `Available` to `Reserved` and returns a unique reservation ID.
- Reject a reservation larger than `Available`, with no partial hold.

```go
func (s *Service) AddStock(sku string, qty int64) error
func (s *Service) Stock(sku string) (Stock, error)
func (s *Service) Reserve(sku string, qty int64) (string, error)
```

| Case | Error |
|---|---|
| qty ≤ 0 | `ErrInvalidQuantity` |
| SKU never stocked | `ErrUnknownSKU` |
| qty > available | `ErrInsufficientStock` |

Examples:
- `AddStock("A",10)`, `Reserve("A",3)` → `Stock{Supplied:10, Available:7, Reserved:3}`
- then `Reserve("A",8)` → `ErrInsufficientStock`, stock unchanged

Hidden tests: 6 tests.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2 — Confirm and cancel, idempotently

A reservation has a lifecycle: `reserved → confirmed | cancelled` (and `expired` in stage 4). Terminal states are final.

```go
func (s *Service) Confirm(id string) error        // reserved → confirmed: Reserved -= q, Sold += q
func (s *Service) Cancel(id string) error         // reserved → cancelled: Reserved -= q, Available += q
func (s *Service) State(id string) (State, error) // StateReserved, StateConfirmed, StateCancelled, StateExpired
```

Rules: clients retry, so repeats are safe.

| Call | on reserved | on confirmed | on cancelled | on expired (stage 4) |
|---|---|---|---|---|
| `Confirm` | → confirmed | `nil`, no effect | `ErrInvalidTransition` | `ErrExpired` |
| `Cancel` | → cancelled | `ErrInvalidTransition` | `nil`, no effect | `nil`, no effect |

An unknown ID → `ErrUnknownReservation`.

Examples:
- reserve 3 of 10, cancel ×3 → `Available` is 10, not 16
- reserve 3, confirm ×3 → `Sold` is 3, not 9

Hidden tests: 6 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3 — No overselling under contention, multi-SKU orders

Everything is now called from many goroutines. A flash sale hammers one hot SKU. Orders also reserve several SKUs at once.

```go
type Item struct { SKU string; Qty int64 }
func (s *Service) ReserveMany(items []Item) (string, error) // one reservation ID covering all items
```

Requirements:
- No oversell: the invariant holds no matter how calls interleave.
- `ReserveMany` is all-or-nothing. Repeated SKUs in one call add up (`[{A,6},{A,6}]` needs 12). An empty list → `ErrInvalidQuantity`. `Confirm`/`Cancel` on that ID apply to every item.
- `Confirm` and `Cancel` racing on one reservation: exactly one wins, and the other gets `ErrInvalidTransition`.
- No deadlock when orders lock the same SKUs in opposite order.
- Don't put the whole service behind one global lock: a reservation on one SKU must not wait for an unrelated SKU. Be ready to defend your lock granularity.

Hidden tests: 6 tests, run with `-race`:
- stock 100, 1,000 goroutines reserve 1 → exactly 100 succeed, 900 `ErrInsufficientStock`
- 1,000 reservations, each hit by a concurrent Confirm and Cancel → exactly one winner each; the loser returns `ErrInvalidTransition`
- 100 goroutines × 200 random reserve/confirm/cancel/repeat ops on 3 SKUs → invariant holds, `Sold` matches the successful confirms
- `ReserveMany` all-or-nothing: insufficient stock, unknown SKU, a repeated SKU and an empty list each change nothing; a confirmed multi-SKU reservation sells every item
- a `Reserve` on SKU A is paused inside its `Clock.Now()` call → a `Reserve` on SKU B still completes (skipped until your `Reserve` reads the clock, which it must once stage 4 records creation times)
- 100 goroutines doing `ReserveMany` on {A,B} and {B,A} → finishes within 10 s

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4 — Time-based expiry

Unpaid holds must not lock stock forever. A reservation created at `t` expires at `t + ttl`. A reservation is expired when `now >= t + ttl` (inclusive).

```go
func (s *Service) ExpireDue() int // sweeper: expire every due reservation, return how many it expired
```

Requirements:
- Expiry moves `Reserved` back to `Available` and sets `StateExpired`.
- **Lazy plus sweeper**: `Confirm`, `Cancel` and `State` notice a due reservation even if the sweeper hasn't run yet. `Confirm` on it → `ErrExpired`.
- Confirmed or cancelled reservations never expire. `ttl == 0` never expires.
- Confirm racing the sweeper at the TTL boundary: each reservation ends in exactly one terminal state, and stock is released or sold exactly once.

Examples (ttl 10 min):
- reserve 4 of 10; advance 9 min → `ExpireDue() == 0`; advance 1 min → `ExpireDue() == 1`, `Available == 10`
- reserve, advance past the TTL, `Confirm` without any sweep → `ErrExpired`, `Available` restored

Hidden tests: 6 tests. The last runs 100 confirming goroutines and a looping sweeper: half the confirms run before the TTL, then the fake clock jumps past it and the other half race the sweeper (exactly 250 confirmed, 250 expired).

</details>

## How to run

From `skill_streak_labs/go/`:

```sh
go test -race ./04-workbench/03-stock-holds-and-releases/...
go test -race -count=20 -run 'TestStage[34]' ./04-workbench/03-stock-holds-and-releases/...
```

A reference solution is in `starter/reference.go.txt`. It's a spoiler; read it only after you finish.
