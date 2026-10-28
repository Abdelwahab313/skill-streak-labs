# Charge Once, Answer Twice

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · payments · 4 stages · 100 min_

## Problem
An idempotent payment processor in four stages: payment state machine, then response replay on retry, then safety under concurrent duplicates, then a transactional outbox. Each stage closes one specific double-charge path.

## Stages
### Stage 1: Payment state machine
- Constraint: payments move `created -> authorized -> captured`, with `failed`, `voided`, `refunded` branches.
- Naive pitfalls: free-form status strings; capture without authorize; refund more than captured.
- Design: explicit transition table; `Transition(from, event) -> (to, error)`; amounts in minor units; refund ≤ captured − refunded.

### Stage 2: Response replay on retry
- Constraint: a client retries with the same `Idempotency-Key`; it must get the original response, and the PSP is not called again.
- Naive violations: key stored only after success (a retry during processing charges again); key not scoped to the merchant/customer (cross-tenant leak); a retry with the same key but a different body silently returns the old response.
- Design: idempotency record `{request_hash, payment_id, state (in_progress | unknown | done), response or decline}` keyed by `(merchant_id, key)`. Same key with a different hash → `ErrIdempotencyMismatch` (an HTTP API would map it to 422). An unknown PSP outcome leaves the record `unknown`, so the next attempt calls `Lookup` before charging.

### Stage 3: Safe under concurrent duplicates
- Constraint: two identical requests arrive at the same instant (double tap, retrying gateway).
- Naive violations: check-then-insert race, both see "no record" and both charge; one mutex held across the PSP call, so every key waits behind one slow charge; a duplicate that finds the record but no result yet takes the recovery path and charges again.
- Design: atomic insert-if-absent of the `in_progress` record (short mutex around the map, `sync.Map.LoadOrStore`, or a unique constraint in a DB), then release the lock before calling the PSP. The record carries a `done` channel; duplicates wait on it and return the same successful response (the brief requires waiting, not a 409). A different body for an in-flight key fails at once with `ErrIdempotencyMismatch`. Across processes the record lives in the shared store with a lease, and a crashed `in_progress` record is recovered by `Lookup` once the lease expires.

### Stage 4: Transactional outbox
- Constraint: after a capture, emit a `payment.captured` event exactly when the state change commits.
- Naive violations: publish then commit (event for a payment that rolled back), or commit then publish (crash in between loses the event).
- Design: write the state change and an outbox row in the same transaction; a relay polls the outbox, publishes, marks sent; consumers deduplicate by event ID (relay is at-least-once).

## How to test it here
`starter/stage1_test.go` … `stage4_test.go` (package `payments`) with a fake PSP that does not deduplicate, can script outcomes per call, and can hold one key's charge open. Run `go test -race -count=20 ./04-workbench/05-charge-once-processor/...` from `skill_streak_labs/go/`.
- Stage 1: happy path with partial and full refund, void and fail, 10 illegal transitions, bounded refunds, validation.
- Stage 2: retry replays the response (PSP called once), different keys are different payments, same key with a different body rejected, key scoped per merchant, decline replayed not retried, lost response recovered by `Lookup`, timeout before charge retries the charge, validation.
- Stage 3: 100 concurrent duplicates → 1 PSP call and identical responses; 100 distinct keys complete while another key's PSP call is held open; a mismatched body for a held key fails right away; 100 concurrent retries after a lost response → 1 charge, recovered by `Lookup`.
- Stage 4: events written with each state change, a failed commit leaves no state and no event, a failed capture commit after the PSP charged recovers without a double charge, relay publishes and marks sent, relay is at-least-once, per-payment order under concurrent charges and a relay loop.

## Interview follow-ups
- Where does idempotency live, gateway or service? Service, next to the data it protects; gateways cannot see business scope.
- How long do you keep keys? At least the client retry window (Stripe API v1 may prune keys once they are at least 24h old — verified docs.stripe.com/api/idempotent_requests, 2026-10-27); then expire.
- Why not publish directly to Kafka in the transaction? No distributed transaction between DB and broker; the outbox (or CDC) is the standard fix.
- PSP timeout: did it charge? Unknown; query the PSP with the same idempotency key before retrying.

## Verification
- acceptance tests pass against reference (go test -race), 2026-10-27
- 23 (stage 1: 5, 2: 8, 3: 4, 4: 6) acceptance tests in `starter/stage*_test.go`; all fail against the stubs with "not implemented"; `go vet` clean
- reference solution: `starter/reference.go.txt` (not compiled; copy over the stub file to run it)
- reference passes stage 3 500/500 with `-race`; a variant with one mutex around all of `Charge` fails the distinct-keys and in-flight-mismatch tests, 2026-10-28
