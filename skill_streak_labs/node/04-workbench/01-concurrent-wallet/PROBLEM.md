# Concurrent Wallet

_Workbench · concurrency · 4 stages · 90 min_

Practice brief written for this repo, mirrored from the Go version in `../../../go/04-workbench/01-concurrent-wallet/`. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

Build a wallet service in TypeScript on Node. The interviewer gives you one stage at a time. Each stage adds one constraint that a naive version of the previous stage breaks. Keep earlier stages green as you go.

- Implement `starter/wallet.ts`. `types.ts`, `store.ts`, `testkit.ts` and the tests are provided; don't change them.
- **All state lives in the injected `Store`** (an async key-value store, think Redis). Every store call yields to the event loop, like a network round trip. A second `WalletService` built on the same store must see the same data (stage 1 tests this).
- Money is an integer number of minor units (cents). No fractions, no floats.
- Errors are classes; tests check them with `instanceof` (via `assert.rejects`).
- Time box: stage 1 ~15 min, stage 2 ~15 min, stage 3 ~30 min, stage 4 ~30 min.

```ts
interface Store {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  entries<T>(prefix: string): Promise<Array<[string, T]>>;
}
class WalletService { constructor(store: Store) }
```

## Stage 1: Basic operations

Requirements:
- Create a wallet with a unique ID. It starts at balance 0.
- Deposit and withdraw positive integer amounts. A withdraw may never take the balance below 0.
- Read the balance.
- The single-currency API works in `USD`. This matters in stage 4.

```ts
create(id: string): Promise<void>
deposit(id: string, amount: number): Promise<void>
withdraw(id: string, amount: number): Promise<void>
balance(id: string): Promise<number>
```

| Case | Error |
|---|---|
| ID already exists | `WalletExistsError` |
| ID unknown | `WalletNotFoundError` |
| amount ≤ 0, fractional or NaN | `InvalidAmountError` |
| withdraw > balance | `InsufficientFundsError` |

Examples:
- `create('alice')`, `deposit('alice', 1000)`, `withdraw('alice', 300)` → `balance('alice') === 700`
- balance 100, `withdraw('alice', 101)` → `InsufficientFundsError`, balance still 100
- `deposit('alice', 1.5)` → `InvalidAmountError`

Hidden tests: 6 tests, sequential.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: Atomic transfer

Requirements:
- Move money from one wallet to another. The transfer is all-or-nothing: if any check fails, neither wallet changes.
- A wallet cannot transfer to itself.

```ts
transfer(from: string, to: string, amount: number): Promise<void>
```

| Case | Error |
|---|---|
| `from` or `to` unknown | `WalletNotFoundError` |
| `from === to` | `SameWalletError` |
| amount invalid | `InvalidAmountError` |
| `from` balance < amount | `InsufficientFundsError` |

Examples:
- a=500, b=0, `transfer('a','b',200)` → a=300, b=200
- a=500, `transfer('a','ghost',200)` → `WalletNotFoundError`, a still 500

Hidden tests: 6 tests, sequential. They check that failed transfers change nothing.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: Safe under concurrent requests

The same API is now called by many requests at once (`Promise.all`). Node runs one callback at a time, but **every `await` is a point where another request runs**. Your `await store.get(...)` and `await store.set(...)` have other requests' reads and writes between them.

Requirements:
- No lost updates: concurrent deposits all land.
- No overdraft: concurrent withdraws can't jointly overdraw one wallet.
- Money is conserved: under random concurrent transfers, the total across wallets never changes and no balance goes negative.
- No deadlock: transfers A→B and B→A running at the same time must finish.
- Don't serialize the whole service behind one lock. The hidden tests can't see your lock granularity, so this one is verbal: the interviewer will ask why yours scales.

No signature changes.

Hidden tests: 4 tests, 100+ concurrent async tasks each:
- 100 tasks × 100 deposits of 1 → balance exactly 10,000
- 200 concurrent withdraws of 10 against 1,000 → exactly 100 succeed
- 100 tasks × 100 random transfers across 10 wallets → total conserved, read back through a fresh service on the same store; a transfer may fail only with `InsufficientFundsError` or `SameWalletError`, and at least half succeed (contention is not an error)
- 100 tasks doing opposite-direction transfers → must finish within 10 s

If a test fails with `Promise resolution is still pending but the event loop has already resolved`, every task is waiting on a promise nobody will resolve. In async code, that's what a deadlock looks like.

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: Multi-currency

Wallets now hold a separate balance per currency. The stage 1–2 methods keep working and mean `USD`.

```ts
type Currency = 'USD' | 'EUR' | 'GBP' | string;
interface Money { amount: number; currency: Currency }

depositIn(id: string, m: Money): Promise<void>
withdrawIn(id: string, m: Money): Promise<void>
balanceIn(id: string, c: Currency): Promise<number>
transferIn(from: string, to: string, m: Money): Promise<void>
setRate(from: Currency, to: Currency, num: number, den: number): Promise<void> // 1 from = num/den to
convert(id: string, m: Money, to: Currency): Promise<Money>                    // inside one wallet
```

Rules:
- Balances in different currencies never mix. A transfer moves only its own currency.
- Rates are integer rationals (`num/den`), not floats. Conversion **floors** the credited amount. The wallet keeps nothing extra and loses nothing it didn't agree to.
- A conversion that would credit 0 is rejected (`InvalidAmountError`) and changes nothing.
- Watch `amount * num`: past `Number.MAX_SAFE_INTEGER` a `number` silently loses precision. Compute it exactly (`BigInt`); if a credited amount or the resulting balance is not a safe integer, reject with `InvalidAmountError`.

| Case | Error |
|---|---|
| empty currency | `InvalidCurrencyError` |
| no rate for the pair | `UnknownRateError` |
| `num` or `den` not a positive integer | `InvalidAmountError` |
| converted amount floors to 0 | `InvalidAmountError` |

Examples (rate USD→EUR = 9/10):
- `convert(a, {amount: 1000, currency: 'USD'}, 'EUR')` → `{amount: 900, currency: 'EUR'}`
- `convert(a, {amount: 15, currency: 'USD'}, 'EUR')` → `{amount: 13, currency: 'EUR'}` (13.5 floored)
- `convert(a, {amount: 1, currency: 'USD'}, 'EUR')` → `InvalidAmountError`

Hidden tests: 5 tests. The last runs 100 tasks × 50 random multi-currency transfers and checks that each currency's total is conserved, with the same rule: only `InsufficientFundsError` or `SameWalletError` failures, and at least half succeed.

</details>

## How to run

From `skill_streak_labs/node/`:

```sh
node --test "04-workbench/01-concurrent-wallet/starter/*.test.ts"                 # all stages
node --test "04-workbench/01-concurrent-wallet/starter/stage1.test.ts"            # one stage
npm run typecheck                                                                 # tsc --noEmit
```

A reference solution is in `starter/reference.ts.txt`. It's a spoiler, so read it only after you finish.
