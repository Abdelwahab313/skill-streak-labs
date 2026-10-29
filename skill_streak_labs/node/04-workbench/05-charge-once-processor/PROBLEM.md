# Charge Once, Answer Twice

_Workbench · payments · 4 stages · 100 min_

Practice brief written for this repo, mirrored from the Go version in `../../../go/04-workbench/05-charge-once-processor/`. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

Build the payment core that sits between merchants and a card processor (PSP), in TypeScript on Node. The interviewer gives you one stage at a time, and each stage closes one specific double-charge path. One rule drives everything: **a customer is never charged twice for one intent, and never charged without a record of it.**

- Implement `starter/payments.ts`. `types.ts`, `testkit.ts` and the tests are provided; don't change them.
- The PSP is injected. The test fake **does not** deduplicate: every successful `charge()` charges the card again. Its calls take real time (stage 3), so other requests run while yours awaits it.
- Money is an integer number of minor units.
- Time box: stage 1 ~20 min, stage 2 ~25 min, stage 3 ~30 min, stage 4 ~25 min.

```ts
interface Payment {
  id: string; merchantId: string; currency: string;
  amount: number; captured: number; refunded: number;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'voided' | 'failed';
  chargeId: string;
}
class PaymentProcessor { constructor(psp: PSP, config?: Config) }
```

## Stage 1: Payment state machine

```ts
create(merchantId: string, amount: number, currency: string): Promise<Payment>
get(id: string): Promise<Payment>
authorize(id: string): Promise<Payment> // created → authorized
capture(id: string): Promise<Payment>   // authorized → captured (captured = amount)
void(id: string): Promise<Payment>      // authorized → voided
fail(id: string): Promise<Payment>      // created → failed
refund(id: string, amount: number): Promise<Payment>
```

Rules:
- Only the transitions above are legal. Anything else → `InvalidTransitionError` and no change.
- `refund` works only on `captured`. Partial refunds add up in `refunded`. When `refunded === captured`, the status becomes `refunded`. You can never refund more than was captured.

| Case | Error |
|---|---|
| amount not a positive integer (create or refund) | `InvalidAmountError` |
| empty merchant or currency | `InvalidArgumentError` |
| unknown payment | `NotFoundError` |
| illegal transition | `InvalidTransitionError` |
| refund total > captured | `RefundExceedsCaptureError` |

Example: create 1000 → authorize → capture → refund 300 (still `captured`, refunded 300) → refund 700 → `refunded`. Then refund 1 more → `InvalidTransitionError`.

Hidden tests: 5 tests (one checks 10 illegal transitions).

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: Idempotent charge with response replay

The mobile app retries when the network flakes. Add one-shot charging that is safe to retry.

```ts
interface PSP {
  charge(req: PSPCharge): Promise<string>;                                   // resolves the charge ID
  lookup(merchantId: string, idempotencyKey: string): Promise<string | null>; // charge ID made for that key
}
interface ChargeRequest { merchantId: string; idempotencyKey: string; amount: number; currency: string }
interface ChargeResponse { paymentId: string; chargeId: string; status: Status; amount: number }

charge(req: ChargeRequest): Promise<ChargeResponse>
```

Requirements:
- A successful charge creates a payment, calls the PSP, and ends `captured` with the `chargeId`.
- The idempotency scope is **(merchant, key)**. Two merchants may use the same key.
- A retry with the same scope and same request returns a **deep-equal** response without calling the PSP.
- The same scope with a different amount or currency → `IdempotencyMismatchError`.
- A PSP decline (`DeclinedError`) is a final answer. The payment becomes `failed`, and `charge` rejects with a `DeclinedError` whose `.response` is the failed-payment response. Retries replay the same rejection.
- Any other PSP error means **the outcome is unknown**: the card may have been charged. Reject with `OutcomeUnknownError`. The next retry with that key must call `psp.lookup` before charging again.
- Empty key → `InvalidArgumentError`.

Examples:
- the PSP charges the card but the response is lost → the 1st call rejects; the retry calls `lookup`, finds the charge and resolves `captured` → the card is charged **once**
- the PSP times out before charging → the retry's `lookup` finds nothing, so it charges → 1 charge, 2 `charge` calls

Hidden tests: 8 tests.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: Concurrent duplicates

A double tap, or a gateway retrying before the first attempt finished: identical requests arrive **at the same time**. Node runs them one callback at a time, but your `await psp.charge(...)` lets every other duplicate run its check first.

No new methods. Requirements:
- 100 concurrent identical requests → exactly one PSP `charge` call. **All 100 callers get the same successful response.** Callers that arrive while the first is in flight wait for its result; they don't get an error.
- A different body for a key that's in flight → `IdempotencyMismatchError` right away.
- After an unknown outcome, 100 concurrent retries → exactly one recovery (one lookup path) and still exactly one charge.
- Different keys don't wait for each other: while one key's PSP call is stuck, charges on other keys still complete. Don't funnel every key through one lock or one queue.

Hidden tests: 4 tests. The PSP fake adds 20 ms latency to the duplicate burst, and two tests hold one key's PSP call open until the test releases it: one checks that a mismatched body for that key fails right away, the other that 100 other keys complete meanwhile.

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: Transactional outbox

Downstream services (ledger, email, analytics) need an event for each state change, exactly when that change is committed.

```ts
interface PaymentEvent { id: string; paymentId: string; type: EventType; seq: number }
// type: payment.authorized | payment.captured | payment.refunded | payment.voided | payment.failed
interface Config { commitHook?: (next: Payment) => void } // test hook: runs inside each commit; throwing aborts it

pending(): PaymentEvent[]                                       // not yet published, in commit order
relay(publish: (e: PaymentEvent) => Promise<void>): Promise<number>
```

Requirements:
- Every state change writes its events **in the same commit**. A successful `charge` writes `payment.authorized` then `payment.captured`. `seq` strictly increases. A replayed retry writes nothing.
- If `commitHook` throws, the whole commit is void: no state change and no event. A direct state change (`authorize`, `capture`, `refund`, ...) rejects with the hook's error itself. The capture commit inside `charge`, after the PSP has charged the card, is an unknown outcome instead: `charge` rejects with `OutcomeUnknownError` whose `.cause` is the hook's error, and the retry recovers via `lookup` without charging twice.
- `relay` publishes pending events in order and marks each sent only after `publish` resolves. If `publish` rejects, stop and reject with `RelayError` (`.sent` = how many were sent). The failed event stays pending (**at-least-once** delivery; consumers dedup by `event.id`).
- Relaying while charges run concurrently must keep the per-payment order: `authorized` is published before `captured`.

Hidden tests: 6 tests. The last runs 100 concurrent charges against a relay loop.

</details>

## How to run

From `skill_streak_labs/node/`:

```sh
node --test "04-workbench/05-charge-once-processor/starter/*.test.ts"
node --test "04-workbench/05-charge-once-processor/starter/stage3.test.ts"
npm run typecheck
```

A reference solution is in `starter/reference.ts.txt`. It's a spoiler, so read it only after you finish.
