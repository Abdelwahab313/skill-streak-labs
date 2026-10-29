# Charge Once, Answer Twice

_Workbench · payments · 4 stages · 100 min_

Practice brief written for this repo. Answer notes live in [README.md](README.md) — don't open them until you finish.

## Overview

Build the payment core that sits between merchants and a card processor (PSP). The interviewer gives you one stage at a time, and each stage closes one specific double-charge path. The rule that drives everything: **a customer is never charged twice for one intent, and never charged without a record of it.**

- Package: `starter/` (`package payments`). Implement the stubs in `starter/payments.go`; do not change the test files.
- The PSP is injected. The test fake **does not** deduplicate: every successful `Charge` call charges the card again.
- Money is `int64` minor units.
- Time box: stage 1 ~20 min, stage 2 ~25 min, stage 3 ~30 min, stage 4 ~25 min.

```go
type Payment struct {
	ID, MerchantID, Currency string
	Amount, Captured, Refunded int64
	Status Status // created | authorized | captured | refunded | voided | failed
	ChargeID string
}
func New(psp PSP, cfg Config) *Processor
```

## Stage 1 — Payment state machine

```go
func (p *Processor) Create(merchantID string, amount int64, currency string) (Payment, error)
func (p *Processor) Get(id string) (Payment, error)
func (p *Processor) Authorize(id string) (Payment, error) // created → authorized
func (p *Processor) Capture(id string) (Payment, error)   // authorized → captured (Captured = Amount)
func (p *Processor) Void(id string) (Payment, error)      // authorized → voided
func (p *Processor) Fail(id string) (Payment, error)      // created → failed
func (p *Processor) Refund(id string, amount int64) (Payment, error)
```

Rules:
- Only the transitions above are legal. Everything else → `ErrInvalidTransition` and no change.
- `Refund` works only on `captured`. Partial refunds add up in `Refunded`. When `Refunded == Captured`, the status becomes `refunded`. You can never refund more than was captured.

| Case | Error |
|---|---|
| amount ≤ 0 (create or refund) | `ErrInvalidAmount` |
| empty merchant or currency | `ErrInvalidArgument` |
| unknown payment | `ErrNotFound` |
| illegal transition | `ErrInvalidTransition` |
| refund total > captured | `ErrRefundExceedsCapture` |

Example: create 1000 → authorize → capture → refund 300 (still `captured`, Refunded 300) → refund 700 → `refunded`. Then refund 1 more → `ErrInvalidTransition`.

Hidden tests: 5 tests (one has 10 table cases of illegal transitions).

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2 — Idempotent charge with response replay

The mobile app retries when the network flakes. Add one-shot charging that is safe to retry.

```go
type PSP interface {
	Charge(ctx context.Context, req PSPCharge) (chargeID string, err error)
	Lookup(ctx context.Context, merchantID, idempotencyKey string) (chargeID string, found bool, err error)
}
type ChargeRequest struct { MerchantID, IdempotencyKey string; Amount int64; Currency string }
type ChargeResponse struct { PaymentID, ChargeID string; Status Status; Amount int64 }

func (p *Processor) Charge(ctx context.Context, req ChargeRequest) (ChargeResponse, error)
```

Requirements:
- A successful charge creates a payment, calls the PSP, and ends `captured` with the `ChargeID`.
- The idempotency scope is **(merchant, key)**. Two merchants may use the same key.
- A retry with the same scope and same request returns the **identical** response without calling the PSP.
- The same scope with a different amount or currency → `ErrIdempotencyMismatch`.
- A PSP decline (`errors.Is(err, ErrDeclined)`) is a final answer. The payment becomes `failed`, and retries replay the same response and error.
- Any other PSP error means **the outcome is unknown**: the card may have been charged. Return an error (not `ErrDeclined`). The next retry with that key must call `PSP.Lookup` before charging again.
- Empty key → `ErrInvalidArgument`.

Examples:
- the PSP charges the card but the response is lost → 1st call errors; the retry calls `Lookup`, finds the charge, returns `captured` → the card is charged **once**
- the PSP times out before charging → the retry's `Lookup` finds nothing, so it charges → 1 charge, 2 `Charge` calls

Hidden tests: 8 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3 — Concurrent duplicates

A double tap, or a gateway retrying before the first attempt finished: identical requests arrive **at the same time**.

No new methods. Requirements:
- 100 concurrent identical requests → exactly one PSP `Charge` call. **All 100 callers get the same successful response.** Callers that arrive while the first is in flight wait for its result; they don't get an error.
- A different body for a key that's in flight → `ErrIdempotencyMismatch` right away.
- After an unknown outcome, 100 concurrent retries → exactly one recovery (one `Lookup` path) and still exactly one charge.
- Different keys don't serialize behind each other: while one key's PSP call is stuck, charges on other keys still complete. Don't hold a lock across the PSP call that covers more than one key.

Hidden tests: 4 tests, run with `-race`. The PSP fake adds 20 ms latency to the duplicate burst, and two tests hold one key's PSP call open until the test releases it: one checks that a mismatched body for that key fails right away, the other that 100 other keys complete meanwhile.

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4 — Transactional outbox

Downstream services (ledger, email, analytics) need an event for each state change, exactly when that change is committed.

```go
type Event struct { ID, PaymentID, Type string; Seq int64 }
// Type: payment.authorized | payment.captured | payment.refunded | payment.voided | payment.failed
type Config struct { CommitHook func(next Payment) error } // test hook: runs inside each commit with the payment as it will be after the commit; error aborts it

func (p *Processor) Pending() []Event // not yet published, in commit order
func (p *Processor) Relay(ctx context.Context, publish func(Event) error) (int, error)
```

Requirements:
- Every state change writes its events **in the same commit**. A successful `Charge` writes `payment.authorized` then `payment.captured`. `Seq` strictly increases. A replayed retry writes nothing.
- If `CommitHook` returns an error, the whole commit is void: no state change and no event, and the call returns an error that wraps it (`errors.Is(err, hookErr)`). This also applies to the capture commit inside `Charge`, after the PSP has charged the card. Treat that as an unknown outcome (an error that wraps the hook's error and is not `ErrDeclined`), so the retry recovers via `Lookup` without charging twice.
- `Relay` publishes pending events in order and marks each sent only after `publish` returns nil. If `publish` fails, stop and return how many were sent plus the error. The failed event stays pending (**at-least-once** delivery; consumers dedup by `Event.ID`).
- Relaying while charges run concurrently must keep the per-payment order: `authorized` is published before `captured`.

Hidden tests: 6 tests; the last runs 100 concurrent charges against a relay loop.

</details>

## How to run

From `skill_streak_labs/go/`:

```sh
go test -race ./04-workbench/05-charge-once-processor/...
go test -race -count=20 -run 'TestStage3' ./04-workbench/05-charge-once-processor/...
```

A reference solution is in `starter/reference.go.txt`. It's a spoiler; read it only after you finish.
