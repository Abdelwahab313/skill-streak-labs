# Stock Holds and Releases

_Workbench · concurrency · 4 stages · 100 min_

Practice brief written for this repo, mirrored from the Go version in `../../../go/04-workbench/03-stock-holds-and-releases/`. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

Checkout holds stock for a customer while they pay. Build the reservation core in TypeScript on Node. The interviewer gives you one stage at a time.

One invariant holds for every SKU at every moment, under any interleaving:

```
supplied === available + reserved + sold      (and no counter is ever negative)
```

- Implement `starter/inventory.ts`. `types.ts`, `store.ts`, `testkit.ts` and the tests are provided; don't change them.
- **All state lives in the injected `Store`**, an async key-value store where every call yields to the event loop. Another service built on the same store must see the same data.
- Time comes from an injected `Clock` (`now()` in epoch ms). Tests use a fake clock.
- Time box: stage 1 ~15 min, stage 2 ~20 min, stage 3 ~35 min, stage 4 ~30 min.

```ts
interface Stock { supplied: number; available: number; reserved: number; sold: number }
class InventoryService { constructor(store: Store, clock: Clock, ttlMs = 0) } // ttlMs used from stage 4; 0 = never expires
```

## Stage 1: Stock and reservations

Requirements:
- Add stock to a SKU. The first `addStock` creates the SKU, and later calls add to it.
- Reserve `qty` units. A reservation moves units from `available` to `reserved` and returns a unique reservation ID.
- Reject a reservation larger than `available`, with no partial hold.

```ts
addStock(sku: string, qty: number): Promise<void>
stock(sku: string): Promise<Stock>
reserve(sku: string, qty: number): Promise<string>
```

| Case | Error |
|---|---|
| qty not a positive integer | `InvalidQuantityError` |
| SKU never stocked | `UnknownSKUError` |
| qty > available | `InsufficientStockError` |

Examples:
- `addStock('A',10)`, `reserve('A',3)` → `{supplied: 10, available: 7, reserved: 3, sold: 0}`
- then `reserve('A',8)` → `InsufficientStockError`, stock unchanged

Hidden tests: 6 tests.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: Confirm and cancel, idempotently

A reservation has a lifecycle: `reserved → confirmed | cancelled` (and `expired` in stage 4). Terminal states are final.

```ts
confirm(id: string): Promise<void> // reserved → confirmed: reserved -= q, sold += q
cancel(id: string): Promise<void>  // reserved → cancelled: reserved -= q, available += q
state(id: string): Promise<State>  // 'reserved' | 'confirmed' | 'cancelled' | 'expired'
```

Rules: clients retry, so repeats are safe.

| Call | on reserved | on confirmed | on cancelled | on expired (stage 4) |
|---|---|---|---|---|
| `confirm` | → confirmed | resolves, no effect | `InvalidTransitionError` | `ExpiredError` |
| `cancel` | → cancelled | `InvalidTransitionError` | resolves, no effect | resolves, no effect |

An unknown ID → `UnknownReservationError`.

Examples:
- reserve 3 of 10, cancel ×3 → `available` is 10, not 16
- reserve 3, confirm ×3 → `sold` is 3, not 9

Hidden tests: 6 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: No overselling under concurrent requests, multi-SKU orders

Everything is now called by many requests at once. A flash sale hammers one hot SKU. Orders also reserve several SKUs at once. Remember that every `await` on the store lets other requests run.

```ts
interface Item { sku: string; qty: number }
reserveMany(items: Item[]): Promise<string> // one reservation ID covering all items
```

Requirements:
- No oversell: the invariant holds no matter how calls interleave.
- `reserveMany` is all-or-nothing. Repeated SKUs in one call add up (`[{A,6},{A,6}]` needs 12). An empty list → `InvalidQuantityError`. `confirm`/`cancel` on that ID apply to every item.
- `confirm` and `cancel` racing on one reservation: exactly one wins, and the other gets `InvalidTransitionError`.
- No deadlock when orders lock the same SKUs in opposite order.
- Don't put the whole service behind one global lock: a reservation on one SKU must not wait for an unrelated SKU. Be ready to defend your lock granularity.

Hidden tests: 6 tests:
- stock 100, 1,000 concurrent `reserve(1)` → exactly 100 succeed, 900 `InsufficientStockError`
- 1,000 reservations, each hit by a concurrent `confirm` and `cancel` → exactly one winner each; the loser rejects with `InvalidTransitionError`
- 100 tasks × 50 random reserve/confirm/cancel/repeat ops on 3 SKUs → invariant holds, `sold` matches the successful confirms
- `reserveMany` all-or-nothing: insufficient stock, unknown SKU, a repeated SKU and an empty list each change nothing; a confirmed multi-SKU reservation sells every item
- `reserve('A')` is paused inside its first store call → `reserve('B')` still completes within 2 s
- 100 tasks doing `reserveMany` on {A,B} and {B,A} → finishes within 10 s

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: Time-based expiry

Unpaid holds must not lock stock forever. A reservation created at `t` expires at `t + ttlMs`. It is expired when `now >= t + ttlMs` (inclusive).

```ts
expireDue(): Promise<number> // sweeper: expire every due reservation, return how many it expired
```

Requirements:
- Expiry moves `reserved` back to `available` and sets the state to `'expired'`.
- **Lazy plus sweeper**: `confirm`, `cancel` and `state` notice a due reservation even if the sweeper hasn't run yet. `confirm` on it → `ExpiredError`.
- Confirmed or cancelled reservations never expire. `ttlMs === 0` never expires.
- Confirm racing the sweeper at the TTL boundary: each reservation ends in exactly one terminal state, and stock is released or sold exactly once.

Examples (ttl 10 min):
- reserve 4 of 10; advance 9 min → `expireDue()` is 0; advance 1 min → `expireDue()` is 1, `available` is 10
- reserve, advance past the TTL, `confirm` without any sweep → `ExpiredError`, `available` restored

Hidden tests: 6 tests. The last runs 100 confirming tasks and a looping sweeper while the fake clock jumps past the TTL halfway through.

</details>

## How to run

From `skill_streak_labs/node/`:

```sh
node --test "04-workbench/03-stock-holds-and-releases/starter/*.test.ts"
node --test "04-workbench/03-stock-holds-and-releases/starter/stage3.test.ts"
npm run typecheck
```

A reference solution is in `starter/reference.ts.txt`. It's a spoiler, so read it only after you finish.
