# Charge Once, Answer Twice

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · payments · 4 stages · 100 min_

Node/TypeScript mirror of `../../../go/04-workbench/05-charge-once-processor/` (Go).

## Problem
An idempotent payment processor in four stages: payment state machine, then response replay on retry, then safety under concurrent duplicates, then a transactional outbox. Each stage closes one specific double-charge path.

## Stages
### Stage 1: Payment state machine
- Constraint: payments move `created → authorized → captured`, with `failed`, `voided` and `refunded` branches.
- Naive pitfalls: free-form status strings; capture without authorize; refunding more than was captured; mutating the stored object and returning the same reference, so callers can corrupt state.
- Design: explicit transitions (`from`, action, `to`); a string-literal union for `Status`; integer minor units; refund ≤ captured − refunded; return copies.

### Stage 2: Response replay on retry
- Constraint: a client retries with the same `Idempotency-Key`. It must get the original response, and the PSP must not be called again.
- Naive violations: the key stored only after success (a retry during processing charges again); the key not scoped to the merchant (cross-tenant leak); a retry with the same key but a different body silently returning the old response; treating a PSP timeout as a decline.
- Design: an idempotency record `{fingerprint, paymentId, state: 'unknown' | 'done', response | declineReason}` keyed by `(merchantId, key)`. A fingerprint mismatch → `IdempotencyMismatchError`. An unknown outcome leaves the record `'unknown'`, so the next attempt calls `lookup` first.

### Stage 3: Safe under concurrent duplicates
- Constraint: identical requests arrive at the same instant (double tap, retrying gateway).
- Naive violations:
  - Check-then-insert across an `await`: both duplicates see "no record", both `await psp.charge()`, the card is charged twice.
  - Even with the record inserted first, a second caller that finds the record without a result goes down the recovery path, finds nothing yet (the first charge is still in flight) and charges again. The reference with only the "await the in-flight promise" line removed fails exactly this way.
- Design: insert the record **synchronously, before the first `await`**. That is Node's insert-if-absent, because nothing else runs until you yield. Store the in-flight promise on the record; duplicates `await` it and get the same result. Clear it in `finally`. Across processes this becomes a unique constraint on `(merchant_id, key)` plus a row lock, or Redis `SET NX` with a lease.

### Stage 4: Transactional outbox
- Constraint: emit an event for each state change exactly when it commits.
- Naive violations: publish then commit (an event for a change that rolled back); commit then publish (a crash in between loses the event); writing `authorized` and `captured` in two commits, so a failure between them leaves a half-recorded charge.
- Design: the state change and its outbox rows in one commit (in the reference, synchronous code with no `await` inside, which is atomic in Node). The relay publishes in `seq` order and marks sent after `publish` resolves; relays are serialized; consumers dedup by event ID. A commit failure after the PSP charged is an unknown outcome, so the retry recovers via `lookup`.

## How to test it here
`starter/stage1.test.ts` … `stage4.test.ts` (node:test). Run `node --test "04-workbench/05-charge-once-processor/starter/*.test.ts"` from `skill_streak_labs/node/`.
- Stage 1: happy path with partial and full refund, void and fail, 10 illegal transitions, bounded refunds, validation.
- Stage 2: replay, distinct keys, body mismatch, per-merchant scope, decline replayed, lost response recovered by lookup, timeout before charge, validation.
- Stage 3: 100 concurrent duplicates → 1 PSP call and identical responses; 100 distinct keys complete while another key's PSP call is held open; a mismatched body for a held key fails right away; 100 concurrent retries after a lost response → 1 charge.
- Stage 4: events in the same commit, failed commit leaves nothing, failed capture commit recovers without a double charge, relay marks sent, relay at-least-once, per-payment order under a concurrent relay loop.

## Interview follow-ups
- Where does idempotency live, gateway or service? In the service, next to the data it protects; gateways can't see business scope.
- How long do you keep keys? At least the client retry window (Stripe API v1 may prune keys once they are at least 24h old — verified docs.stripe.com/api/idempotent_requests, 2026-10-27), then expire them.
- Why not publish to Kafka inside the transaction? There's no distributed transaction between the DB and the broker; the outbox (or CDC with Debezium) is the standard fix.
- PSP timeout: did it charge? Unknown. Query the PSP with the same idempotency key before retrying. In Node, set an explicit timeout on the HTTP call (`AbortSignal.timeout`) so "unknown" is bounded.
- Why is a single Node process not enough? Two instances behind a load balancer each have their own in-flight map, so the per-key guard must live in the shared store.

## Verification
- 23 acceptance tests (stage 1: 5, 2: 8, 3: 4, 4: 6) in `starter/stage*.test.ts`.
- Reference (`starter/reference.ts.txt`) copied over `payments.ts` in a scratch copy: 23/23 pass, 3 runs, Node 22.22.3, 2026-10-28.
- Naive reference that doesn't await the in-flight promise: the stage 3 concurrent-duplicates test fails (the card is charged more than once).
- Reference behind one promise queue for every charge: the distinct-keys and in-flight-mismatch tests fail.
- Stubs as shipped: 23/23 fail, each with "not implemented". `tsc --noEmit` clean for the starter and the reference.
