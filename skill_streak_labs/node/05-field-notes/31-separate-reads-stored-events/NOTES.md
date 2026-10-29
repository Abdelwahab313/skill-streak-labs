# Separate Reads, Stored Events
_Field Note · Patterns, Distributed Systems · ~30 min_

## Mental model

Two separate ideas that happen to fit together.
- **CQRS:** the model that decides whether a change is allowed (the write side, enforcing invariants) doesn't have to be the model that answers questions (the read side). Instead of one normalised schema that serves both badly, you keep a write model shaped around invariants and any number of read models shaped around screens and queries, kept in sync asynchronously.
- **Event sourcing:** the write side's source of truth is the sequence of events that happened (`MoneyDeposited`, `OrderShipped`), not current state. State is derived by folding over the events.

Event sourcing gives you a perfect audit log, time travel and the ability to build new read models from history. You pay for it with eventual consistency, schema evolution of immutable events, and more moving parts. CQRS without event sourcing is common and cheap. Event sourcing without CQRS is nearly impossible, because you can't query an event log for list screens.

```
 command: Withdraw(acct=7, 50)                         queries
      │                                                   ▲
      ▼                                                   │
 [aggregate: load events for acct 7 → fold → state]   [read model: balances table]
      │ check invariant (balance >= 50)                [read model: monthly statement]
      ▼                                                [read model: search index]
 append MoneyWithdrawn{v=13} expecting v=12  ──▶  event store (stream acct-7, global position)
      │ UNIQUE(stream, version) → conflict = retry          │
                                                            ▼
                                        projector(s): read from last_pos, upsert read model,
                                        store last_pos in same txn → idempotent, restartable
```

## Mechanics

1. **Commands, events, aggregates.**
   - A command is a request that may be rejected (`Withdraw`).
   - An event is an immutable fact in the past tense (`MoneyWithdrawn`).
   - An aggregate is the consistency boundary: one stream of events, invariants checked within it.
   - Keep aggregates small. One account, not "the bank".
2. **Handling a command.**
   1. Load the stream (or snapshot plus newer events).
   2. Fold into state.
   3. Validate.
   4. Produce new events.
   5. Append them with the expected version.
3. **Optimistic concurrency.**
   - The store enforces `UNIQUE(stream_id, version)`, or a conditional append (KurrentDB, formerly EventStoreDB: `appendToStream` with `streamState` set to the expected revision, called `expectedRevision` in older clients; DynamoDB condition expression).
   - Two concurrent withdrawals both read v12. One appends v13, the other gets a conflict, reloads and re-validates. The second may now fail the balance check, which is exactly the point.
4. **Event store schema (Postgres).** `events(global_pos bigserial, stream_id text, version int, type text, data jsonb, metadata jsonb, recorded_at timestamptz, UNIQUE(stream_id, version))`.
   - `metadata` carries causation id, correlation id, user and schema version.
   - Caveat: `bigserial` values are assigned at insert, not at commit. A projector reading by `global_pos` can skip an event whose transaction commits after a later position was already read. Fixes:
     - read only below the oldest in-flight transaction (`pg_snapshot_xmin`-based approaches);
     - serialise appends;
     - or use a store that provides a commit-ordered log; check which of these approaches your event-store library uses.
5. **Projections.**
   - Consume events in order from a checkpoint, update the read model, and store the checkpoint **in the same transaction** as the update.
   - Delivery is at least once (crash after update, before ack), so handlers are idempotent: upserts keyed by event id or position, or a stored checkpoint that makes replays skip.
   - Many projections, each with its own checkpoint, can live in different stores (Postgres tables, Elasticsearch, Redis).
6. **Read-your-writes.** The user saves, the list page queries the projection, and the projection is 300 ms behind. Options:
   - Return the new position/version from the command; the client or BFF waits until the projection's checkpoint ≥ that position (with a timeout).
   - Read the write model for the user's own just-changed item.
   - Optimistic UI.
   - Synchronous projection in the same transaction, for one critical read model only.
7. **Snapshots.** Every N events (say 100), persist the folded state with its version. Loading becomes snapshot + tail. Snapshots are a cache: discard and rebuild them freely, and version them with the aggregate code.
8. **Schema evolution.** Events are immutable, so old shapes live forever.
   - Add optional fields: weak schema, tolerant reader.
   - Version event types (`OrderPlaced.v2`).
   - Upcasters transform old events to the new shape at read time.
   - Never change what an existing event type means. For big changes, the rare option is copy-and-transform into a new stream.
9. **Personal data (GDPR erasure).** Don't put PII directly in events. Store it encrypted with a per-subject key, or reference a separate PII store. Deleting the key "crypto-shreds" every event about that person.
10. **Rebuilding a projection.** Create the new table, replay from position 0 with the new projector, catch up to live, then swap reads over (blue/green). The cost is proportional to history, so keep replay fast (batching, parallel by stream).
11. **Integration events.** Internal domain events are fine-grained and change with your model. Publish separate, stable integration events to other services through an outbox (or from a projection), so consumers aren't coupled to your internals.

## Trade-offs

| Approach | Audit / history | Query flexibility | Consistency for reads | Complexity | Fits |
|---|---|---|---|---|---|
| CRUD, one model | Audit table if added | SQL on one schema | Strong | Low | Most business apps |
| CQRS, state-stored write + async read models | Partial | High (per-screen models) | Eventual on read side | Medium | Heavy read/search, reporting |
| CQRS + event sourcing | Complete, replayable | High (rebuild any model) | Eventual on read side | High | Ledgers, workflows, domains where history is the product |
| Event sourcing + sync projection | Complete | Limited to sync model | Strong for that model | High + write latency | One must-be-consistent view |

## Failure modes in production

- **Totals double-counted after a deploy** → projector restarted from an old checkpoint and wasn't idempotent → checkpoint in the same transaction as updates; upsert by event id.
- **User saves and the item is missing from the list** → projection lag → wait-for-version, read from the write side for own data, or optimistic UI.
- **Projector silently skipped events** → gap in `global_pos` from a long-running transaction committing late → commit-ordered read strategy; gap detection with a wait.
- **Loading an aggregate takes seconds** → 2M events in one stream ("the tenant aggregate") → smaller aggregates, snapshots.
- **Can't deserialize events from 2024** → event class changed incompatibly → versioned types, upcasters, contract tests replaying a sample of historical events in CI.
- **Erasure request can't be satisfied** → PII written into immutable events → crypto-shredding / PII store reference.
- **Event sourcing for a settings page** → huge cost, no benefit → use CRUD for simple domains; event source only where history matters.

## Worked interview answer

*"Would you use event sourcing for our wallet service?"*

"For a wallet, event sourcing fits better than usual, because the history *is* the product. Every balance has to be explainable, auditors ask what the balance was on March 3rd, and disputes need the exact sequence. Here's how I'd shape it.

Each wallet is an aggregate with its own stream: `Deposited`, `Withdrawn`, `HoldPlaced`, `HoldReleased`. A command like `Withdraw(50)`:
1. loads the stream, or the latest snapshot plus the tail;
2. folds it into a balance and checks available funds;
3. appends `Withdrawn` with an expected version.

`UNIQUE(stream, version)` means two concurrent withdrawals can't both pass on the same balance. The loser reloads and re-checks.

Commands carry an idempotency key recorded in the event metadata, with a unique index, so retries don't double-withdraw.

Reads are CQRS projections: a balances table for the app, a statements table, a reconciliation feed. Each projector stores its checkpoint in the same transaction as its writes, so a restart is safe.

The app reads its own balance after a write by waiting for the projection to reach the returned version, or by using the version the command returned.

Costs I'd flag:
- events are forever, so versioning discipline matters;
- no PII in events; use a reference or crypto-shredding;
- we need tooling to rebuild projections.

If the team has never run event sourcing, a simpler alternative with most of the benefit is an append-only double-entry ledger table with a cached balance. Structurally it's almost the same thing."

## Hands-on lab

```bash
docker run -d --name es-pg -e POSTGRES_PASSWORD=pw -p 5441:5432 postgres:18
```

```sql
CREATE TABLE events (
  global_pos bigserial PRIMARY KEY,
  stream_id text NOT NULL, version int NOT NULL,
  type text NOT NULL, data jsonb NOT NULL,
  UNIQUE (stream_id, version)
);
CREATE TABLE balances (account text PRIMARY KEY, balance bigint NOT NULL);
CREATE TABLE checkpoints (projector text PRIMARY KEY, last_pos bigint NOT NULL);
INSERT INTO checkpoints VALUES ('balances', 0);
```

Node tests (`node:test` + `pg`, i.e. node-postgres):

1. **Concurrency conflict:**
   - Seed `acct-1` with versions 1..4.
   - Two concurrent clients (`Promise.all`) each load (v4), fold, then `INSERT ... VALUES ('acct-1', 5, 'Withdrawn', ...)`.
   - Expect exactly one `23505 unique_violation`. The loser retries at v6 after reloading.
2. **Idempotent, restartable projector.** Loop:

```sql
BEGIN;
SELECT last_pos FROM checkpoints WHERE projector='balances' FOR UPDATE;
SELECT global_pos, stream_id, type, data FROM events WHERE global_pos > $last ORDER BY global_pos LIMIT 100;
-- for each: INSERT INTO balances ... ON CONFLICT (account) DO UPDATE SET balance = balances.balance + EXCLUDED.balance
UPDATE checkpoints SET last_pos = $max WHERE projector='balances';
COMMIT;
```

   - Generate 10,000 random deposit/withdraw events across 50 accounts.
   - Run the projector, and `kill -9` it (or `process.exit` after a random number of batches) several times, restarting each time.
   - Expect the final `balances` to equal the full recompute: `SELECT stream_id, SUM(CASE type WHEN 'Deposited' THEN (data->>'amt')::bigint ELSE -(data->>'amt')::bigint END) FROM events GROUP BY 1`.
3. **Late-commit gap (optional):**
   - Session A: `BEGIN; INSERT event ... RETURNING global_pos` (call it N, the next value of the sequence); don't commit.
   - Session B: inserts and commits; it gets N+1.
   - Run the projector; it advances its checkpoint to N+1.
   - Commit A.
   - Expect pos N never projected, because the checkpoint is already past it. This is the gap problem: a `bigserial` value is taken at insert time, not at commit time.

## Node.js angle

- Optimistic concurrency in node-postgres: catch `err.code === '23505'` (unique violation on `(stream_id, version)`), reload the stream and retry the command a bounded number of times.
- Run the projector as one long-lived async loop; on SIGTERM let the current batch commit before exiting, so the checkpoint and the read model stay in step.
- Wake the projector with Postgres `LISTEN`/`NOTIFY` (node-postgres: a dedicated `Client` that runs `LISTEN events` and handles `client.on('notification', msg => ...)`; don't `LISTEN` on a pool client, because it goes back to the pool and the subscription goes with it) instead of polling tightly; keep a slow poll as a fallback because notifications are lost while disconnected.
- Event payloads are JSON: `BigInt` throws in `JSON.stringify` and `Date` becomes a string. Version the event schema and convert explicitly when folding.

## Further reading

- Greg Young, "CQRS Documents" (2010) and talks on event sourcing
- Martin Fowler, "Event Sourcing" and "CQRS" (bliki): https://martinfowler.com/eaaDev/EventSourcing.html
- Microsoft Azure Architecture Center, Event Sourcing pattern: https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing
- Vaughn Vernon, *Implementing Domain-Driven Design*, aggregates chapter
- KurrentDB (formerly EventStoreDB) docs, optimistic concurrency and projections: https://docs.kurrent.io/
