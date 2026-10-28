# Concurrent Wallet

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · concurrency · 4 stages · 90 min_

Node/TypeScript mirror of `../../../go/04-workbench/01-concurrent-wallet/` (Go).

## Problem
A wallet service that grows over four stages. Each stage adds one constraint that the previous naive version breaks. State lives in an async store, so the concurrency problems are real even though Node runs JavaScript on one thread.

## Stages
### Stage 1: Basic ops
- Constraint: create a wallet, deposit, withdraw, read the balance. Reject negative, fractional and NaN amounts, and overdrafts.
- Naive pitfalls: float money (`0.1 + 0.2`), a withdraw that allows a negative balance, `typeof amount === 'number'` letting `NaN` and `1.5` through, state kept in a `Map` on the instance instead of the store.
- Design: integer minor units checked with `Number.isSafeInteger(n) && n > 0`; error classes; one store record per wallet (`wallet:<id>`).

### Stage 2: Atomic transfer
- Constraint: `transfer(from, to, amount)` must be all-or-nothing.
- Naive violation: the withdraw succeeds, then the deposit fails (unknown wallet), so money disappears. Self-transfer edge case.
- Design: load and validate both wallets and the funds first, then write both; reject `from === to`.

### Stage 3: Safe under concurrent requests
- Constraint: many requests deposit, withdraw and transfer at once.
- Naive violations:
  - **Read-await-write lost updates.** `const w = await store.get(k); w.balance += 1; await store.set(k, w)`. Every other request runs between the `get` and the `set`, so 100 concurrent deposits land as a handful.
  - "Node is single-threaded, so it's safe" is the trap: that's true only for code with no `await` between the check and the act.
  - One global lock (a single promise chain) is correct but serializes everything.
  - Per-wallet locks taken in argument order deadlock on A→B plus B→A. In Node this is a hang where every promise stays pending; the test runner reports `Promise resolution is still pending but the event loop has already resolved`.
- Design: a per-key async mutex (a promise chain per wallet key). A transfer locks both wallets in sorted key order, which breaks circular wait. Hold locks only around the read-check-write.
- Across processes (several Node instances or pods), an in-process mutex is not enough. Move atomicity into the store: a DB transaction with `SELECT ... FOR UPDATE` in ID order, a conditional `UPDATE ... WHERE balance >= $1`, or Redis `WATCH`/`MULTI` or a Lua script.

### Stage 4: Multi-currency
- Constraint: wallets hold balances in several currencies, and transfers are per currency. Conversion inside a wallet uses a rational rate.
- Naive violations: adding amounts across currencies; float FX rates; `Math.round` creating minor units; `amount * num` overflowing 2^53 silently.
- Design: `balances: Record<Currency, number>`; `Money {amount, currency}`; convert with BigInt `(amount * num) / den` (which floors); reject a zero credit; conservation is checked per currency.

## How to test it here
`starter/stage1.test.ts` … `stage4.test.ts` (node:test). Run `node --test "04-workbench/01-concurrent-wallet/starter/*.test.ts"` from `skill_streak_labs/node/`.
- Stage 1: create/balance, deposit/withdraw, overdraft, invalid amounts (0, -1, 1.5, NaN), unknown wallet, state survives a "restart" (new service on the same store).
- Stage 2: transfer, unknown destination/source, insufficient funds changes nothing, self transfer, invalid amount.
- Stage 3: 100×100 concurrent deposits = 10,000; 200 concurrent withdraws → exactly 100 succeed; random transfers conserve the total; opposite transfers finish within 10 s.
- Stage 4: currency isolation, USD default, per-currency transfer, convert floors and rejects dust, concurrent multi-currency conservation.
- Not covered by tests: lock granularity. A single global promise chain passes every stage; defend per-wallet locks verbally.

## Interview follow-ups
- Why can a single-threaded runtime lose updates? Because `await` splits the read-modify-write into two turns of the event loop, and other requests run in between.
- Why lock ordering? It breaks the circular-wait condition, so deadlock is impossible.
- Mutex vs optimistic concurrency? With a store that supports compare-and-set (a version column, Redis `WATCH`), retry on conflict instead of locking; that works across processes.
- When would `worker_threads` matter? Only for CPU-bound work. Shared memory then needs `Atomics`/`SharedArrayBuffer`, which is a different problem from the async interleaving here.
- How do you prove no money is lost? A conservation invariant checked under randomized concurrent load.

## Verification
- 21 acceptance tests (stage 1: 6, 2: 6, 3: 4, 4: 5) in `starter/stage*.test.ts`.
- Reference (`starter/reference.ts.txt`) copied over `wallet.ts` in a scratch copy: 21/21 pass, 3 runs, Node 22.22.3, 2026-10-27.
- Naive reference with locking removed: all 4 stage 3 tests fail (lost updates, overdraw, conservation). Locks taken without sorting: the random-transfer and opposite-transfer tests hang and Node reports a pending-promise deadlock.
- Stubs as shipped: 21/21 fail, each with "not implemented". `tsc --noEmit` clean for this folder.
