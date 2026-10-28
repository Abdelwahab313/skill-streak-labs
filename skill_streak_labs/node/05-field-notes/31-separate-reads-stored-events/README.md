# Separate Reads, Stored Events

Full notes: [NOTES.md](NOTES.md)

_Field Note · Patterns, Distributed Systems · ~30 min_

## What it covers
Two ideas that usually arrive together, so people treat them as one. CQRS splits the model that handles writes from the models that serve reads. Event sourcing stops storing current state and stores the events that produced it.

## Core ideas to own
- CQRS:
  - The write model enforces invariants and handles commands.
  - Read models are denormalized projections, one per query need.
  - CQRS works fine without event sourcing.
- Event sourcing: each aggregate has an append-only stream, and state is a fold over its events. Events are past-tense facts (`OrderPlaced`), not commands.
- Optimistic concurrency: append with an expected version, enforced by `UNIQUE(stream_id, version)`. On conflict, reload and retry the command.
- Projections are asynchronous, which breaks read-your-writes. Mitigations:
  - Return the new version and let the client wait for the projection to reach it.
  - Read the write model for the user's own data.
- Snapshots bound replay time for long streams.
- Schema evolution: versioned events and upcasters. History is never rewritten. For GDPR, use crypto-shredding (per-subject keys you can delete).
- Rebuilding a projection: replay from position 0 into a new table, then swap it in.
- Projection handlers must be idempotent, because delivery is at-least-once. Store the last processed position in the same transaction as the update.
- Keep internal domain events separate from published integration events. Publish through an outbox.

## Classic traps interviewers probe
- Event sourcing applied to plain CRUD domains, adding cost with no benefit.
- Querying the event store for list screens.
- Non-idempotent projections double-counting after a restart.
- Huge aggregates with millions of events and no snapshots.
- Changing event payload meaning in place.

## How to test your understanding here
1. Self-quiz
   1. Can you do CQRS without event sourcing? Example?
   2. How is a concurrent write conflict detected?
   3. A user saves and the list page doesn't show the change. Why, and what fixes it?
   4. How do you add a new read model a year in?
   5. How do you delete personal data from an immutable log?
   <details><summary>Answers</summary>

   1. Yes. For example, normal OLTP tables for writes plus an Elasticsearch or materialized view for reads.
   2. Append with an expected version. A unique `(stream, version)` violation means someone else wrote first.
   3. The projection lags behind the write. Wait for a version, read from the write side, or update the UI optimistically.
   4. Write the projection and replay all events from the start into it, then switch reads over.
   5. Encrypt personal fields with a per-subject key, then delete the key (crypto-shredding).
   </details>
2. Hands-on in Postgres:
   - Create `events(stream_id, version, type, data jsonb, global_pos bigserial)` with `UNIQUE(stream_id, version)`.
   - Two concurrent clients (`Promise.all`) append version 5 to the same stream. Expect exactly one unique violation.
   - Write a projector that stores `last_pos` in the same transaction as its update. Kill it with `kill -9` mid-batch and restart. Expect the totals to match a full recompute.

## Links to practice items
- Review Room: Record refunds as reversing ledger entries; Emit order.created when checkout completes
- Blueprints: Money Movement Ledger and Bank Matching
- Field Notes: Cross-Service Payment Flows: Sagas and Outbox (24); Order Books and Matching (44)
