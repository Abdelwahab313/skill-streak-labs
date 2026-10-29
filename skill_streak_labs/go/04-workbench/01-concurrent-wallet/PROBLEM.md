# Concurrent Wallet

_Workbench · concurrency · 4 stages · 90 min_

Practice brief written for this repo. Answer notes live in [README.md](README.md) — don't open them until you finish.

## Overview

Build an in-memory wallet service in Go. The interviewer gives you one stage at a time. Each stage adds one constraint that a naive version of the previous stage breaks. Keep earlier stages green as you go.

- Package: `starter/` (`package wallet`). Implement the stubs in `starter/wallet.go`; do not change the test files.
- Money is `int64` minor units (cents). No floats anywhere.
- Time box: stage 1 ~15 min, stage 2 ~15 min, stage 3 ~30 min, stage 4 ~30 min.

## Stage 1 — Basic operations

Requirements:
- Create a wallet with a unique ID. It starts at balance 0.
- Deposit and withdraw positive amounts. A withdraw may never take the balance below 0.
- Read the balance.
- The single-currency API works in `USD` (this matters in stage 4).

```go
func New() *Service
func (s *Service) Create(id string) error
func (s *Service) Deposit(id string, amount int64) error
func (s *Service) Withdraw(id string, amount int64) error
func (s *Service) Balance(id string) (int64, error)
```

Errors (sentinels, compare with `errors.Is`):

| Case | Error |
|---|---|
| ID already exists | `ErrWalletExists` |
| ID unknown | `ErrWalletNotFound` |
| amount ≤ 0 | `ErrInvalidAmount` |
| withdraw > balance | `ErrInsufficientFunds` |

Examples:
- `Create("alice")`, `Deposit("alice", 1000)`, `Withdraw("alice", 300)` → `Balance("alice") == 700`
- balance 100, `Withdraw("alice", 101)` → `ErrInsufficientFunds`, balance still 100
- `Deposit("alice", 0)` → `ErrInvalidAmount`

Hidden tests: 5 tests, single goroutine.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2 — Atomic transfer

Requirements:
- Move money from one wallet to another. The transfer is all-or-nothing: if any check fails, neither wallet changes.
- A wallet cannot transfer to itself.

```go
func (s *Service) Transfer(from, to string, amount int64) error
```

| Case | Error |
|---|---|
| `from` or `to` unknown | `ErrWalletNotFound` |
| `from == to` | `ErrSameWallet` |
| amount ≤ 0 | `ErrInvalidAmount` |
| `from` balance < amount | `ErrInsufficientFunds` |

Examples:
- a=500, b=0, `Transfer("a","b",200)` → a=300, b=200
- a=500, `Transfer("a","ghost",200)` → `ErrWalletNotFound`, a still 500

Hidden tests: 6 tests, single goroutine; they check that failed transfers change nothing.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3 — Thread-safe under contention

The same API is now called from many goroutines at once. No signature changes.

Requirements:
- No lost updates: concurrent deposits all land.
- No overdraft: concurrent withdraws can't jointly overdraw one wallet.
- Money is conserved: under random concurrent transfers, the total across wallets never changes and no balance goes negative.
- No deadlock: transfers A→B and B→A running at the same time must finish.
- Don't serialize the whole service behind one lock. The hidden tests can't see your lock granularity, so this one is verbal: the interviewer will ask why yours scales.

Hidden tests: 4 tests, run with `-race`, 100 goroutines each:
- 100 × 1,000 deposits of 1 → balance exactly 100,000
- 200 withdraws of 10 against a balance of 1,000 → exactly 100 succeed
- 100 goroutines × 500 random transfers across 10 wallets → total conserved; a transfer may fail only with `ErrInsufficientFunds` or `ErrSameWallet`, and at least half succeed (contention is not an error)
- 100 goroutines doing opposite-direction transfers → must finish within 10 s

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4 — Multi-currency

Wallets now hold a separate balance per currency. The stage 1–2 methods keep working and mean `USD`.

```go
type Currency string // USD, EUR, GBP provided
type Money struct { Amount int64; Currency Currency }

func (s *Service) DepositIn(id string, m Money) error
func (s *Service) WithdrawIn(id string, m Money) error
func (s *Service) BalanceIn(id string, c Currency) (int64, error)
func (s *Service) TransferIn(from, to string, m Money) error
func (s *Service) SetRate(from, to Currency, num, den int64) error // 1 unit of from = num/den units of to
func (s *Service) Convert(id string, m Money, to Currency) (Money, error) // inside one wallet
```

Rules:
- Balances in different currencies never mix. A transfer moves only its own currency.
- Rates are rationals (`num/den`), not floats. Conversion **floors** the credited amount. The wallet keeps nothing extra and loses nothing it didn't agree to.
- A conversion that would credit 0 is rejected (`ErrInvalidAmount`) and changes nothing.
- Watch `amount × num`: it can overflow `int64` and wrap silently. Compute it exactly; if the credited amount itself doesn't fit in `int64`, reject with `ErrInvalidAmount`.

| Case | Error |
|---|---|
| empty currency | `ErrInvalidCurrency` |
| no rate for the pair | `ErrUnknownRate` |
| `num ≤ 0` or `den ≤ 0` in `SetRate` | `ErrInvalidAmount` |
| converted amount floors to 0 | `ErrInvalidAmount` |

Examples (rate USD→EUR = 9/10):
- `Convert(a, {1000 USD}, EUR)` → `{900 EUR}`
- `Convert(a, {15 USD}, EUR)` → `{13 EUR}` (13.5 floored)
- `Convert(a, {1 USD}, EUR)` → `ErrInvalidAmount`

Hidden tests: 5 tests; the last runs 100 goroutines × 300 random multi-currency transfers and checks that each currency's total is conserved, with the same rule: only `ErrInsufficientFunds` or `ErrSameWallet` failures, and at least half succeed.

</details>

## How to run

From `skill_streak_labs/go/`:

```sh
go test -race ./04-workbench/01-concurrent-wallet/...              # all stages
go test -race -run 'TestStage1' ./04-workbench/01-concurrent-wallet/... # one stage
go test -race -count=20 -run 'TestStage3' ./04-workbench/01-concurrent-wallet/... # shake out races
```

A reference solution is in `starter/reference.go.txt`. It's a spoiler; read it only after you finish.
