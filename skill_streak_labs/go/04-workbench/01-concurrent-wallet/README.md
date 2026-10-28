# Concurrent Wallet

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · concurrency · 4 stages · 90 min_

## Problem
An in-memory wallet that grows over four stages. Each stage adds one constraint that the previous naive version breaks.

## Stages
### Stage 1: Basic ops
- Constraint: create a wallet, deposit, withdraw, read the balance. Reject negative amounts and overdrafts.
- Naive pitfalls: float money, a withdraw that allows a negative balance, a zero/negative amount accepted.
- Design: `int64` minor units, typed errors (`ErrInsufficientFunds`, `ErrInvalidAmount`), wallet map keyed by ID.

### Stage 2: Atomic transfer
- Constraint: `Transfer(from, to, amount)` must be all-or-nothing.
- Naive violation: withdraw succeeds, deposit fails (unknown wallet), so money disappears. Self-transfer edge case.
- Design: validate both wallets and the funds first, then apply both mutations; reject `from == to`.

### Stage 3: Thread-safe under contention
- Constraint: many goroutines deposit, withdraw, and transfer concurrently.
- Naive violations: data race on the balance (lost updates); one global lock is correct but serializes everything; per-wallet locks taken in arbitrary order deadlock (A→B and B→A at once).
- Design: per-wallet `sync.Mutex`; lock two wallets in a consistent order (by ID); the map guarded by an `RWMutex` or `sync.Map` for wallet lookup; hold locks for the shortest time.

### Stage 4: Multi-currency
- Constraint: wallets hold balances in several currencies; transfers are per currency (maybe with conversion).
- Naive violations: adding amounts across currencies; float FX rates; rounding that creates or loses minor units.
- Design: `map[Currency]int64` per wallet; `Money{Amount int64, Currency}` type; conversion with a rational rate, floored, computed with a 128-bit product (`bits.Mul64`/`bits.Div64`) so `amount*num` can't wrap; reject a zero credit; the conservation invariant is per currency.

## How to test it here
`starter/stage1_test.go` … `stage4_test.go` (package `wallet`). Run `go test -race -count=20 ./04-workbench/01-concurrent-wallet/...` from `skill_streak_labs/go/`.
- Stage 1: create and balance, deposit/withdraw, overdraft rejected, non-positive amounts rejected, unknown wallet.
- Stage 2: transfer, unknown destination leaves the source untouched, unknown source, insufficient funds changes nothing, self transfer rejected, non-positive transfer rejected.
- Stage 3: 100 × 1,000 concurrent deposits = 100,000; 200 concurrent withdraws of 10 against 1,000 → exactly 100 succeed; 100 goroutines × 500 random transfers conserve the total with no negative balance; opposite-direction transfers finish within 10 s.
- Stage 4: currency isolation, single-currency API means USD, per-currency transfer, convert floors and rejects dust (the floored-away fraction is never credited), concurrent multi-currency conservation.
- Not covered by tests: lock granularity. A global mutex passes every stage; defend per-wallet locks verbally, or measure it with your own `b.RunParallel` benchmark of global vs per-wallet ordered locks.

## Interview follow-ups
- Why lock ordering? It breaks the circular-wait condition, so deadlock is impossible.
- Mutex vs atomic CAS? Atomics work for one counter; transfers touch two balances so need locks or a transaction.
- How would this look with a database? `SELECT ... FOR UPDATE` on both rows ordered by ID, or a single conditional `UPDATE` per side inside one transaction.
- How do you prove no money is lost? Conservation invariant checked under randomized concurrent load.

## Verification
- acceptance tests pass against reference (go test -race), 2026-10-27
- 20 (stage 1: 5, 2: 6, 3: 4, 4: 5) acceptance tests in `starter/stage*_test.go`; all fail against the stubs with "not implemented"; `go vet` clean
- reference solution: `starter/reference.go.txt` (not compiled; copy over the stub file to run it)
