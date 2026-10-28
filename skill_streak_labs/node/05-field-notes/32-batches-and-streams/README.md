# Batches and Streams

Full notes: [NOTES.md](NOTES.md)

_Field Note · Streaming, Distributed Systems · ~28 min_

## What it covers
The same data under two processing models with opposite failure modes. Batch gives up latency for simplicity. Streaming gives up simplicity to answer "what is happening right now".

## Core ideas to own
- Batch: bounded input and deterministic recompute. Corrections and backfills are easy, latency is minutes to hours.
- Stream: unbounded input and incremental results. You must manage state, time and late data.
- Event time vs processing time: aggregate on event time. Watermarks estimate "I've probably seen everything up to T". Handle late data with allowed lateness, side outputs, or updated results.
- Window types: tumbling, hopping/sliding, session.
- State: keyed state with TTL. Checkpoints (Flink-style barrier snapshots) make recovery consistent. Rescaling means redistributing key groups.
- Delivery semantics: at-least-once plus idempotent or upsert sinks is the usual answer. Exactly-once needs transactional sinks (for example, Kafka transactions plus read_committed).
- Lambda architecture is two code paths (batch + speed layer). Kappa is one streaming path, and reprocessing means replaying the log, which needs long retention.
- Joins: stream-table enrichment, and windowed stream-stream joins.
- Skewed keys create hot partitions. Pre-aggregate or salt the key.

## Classic traps interviewers probe
- Daily totals computed on processing time are wrong after any lag or replay.
- Claiming end-to-end exactly-once with a non-idempotent external sink.
- State without TTL grows until the job dies.
- No way to reprocess after a bug because log retention is 24 h.

## How to test your understanding here
1. Self-quiz
   1. What does a watermark promise, and what doesn't it?
   2. Why do processing-time windows give different answers on replay?
   3. When is batch the better choice?
   4. What makes an at-least-once pipeline produce correct counts?
   5. Lambda vs Kappa: main operational cost of each?
   <details><summary>Answers</summary>

   1. It's a heuristic claim that events older than T have mostly arrived. Late events can still come.
   2. Assignment depends on when the event was processed, which changes with lag and replay speed.
   3. When latency tolerance is hours, logic is complex or iterative, or data needs frequent full recompute (billing, ML training).
   4. Idempotent sinks (upsert by event ID or window key) or dedup by event ID.
   5. Lambda: two codebases that must agree. Kappa: long log retention, and full replays are expensive.
   </details>
2. Hands-on: run `node lab/windows.ts`, which emits 10k events with event timestamps and random delivery delay (0–20 s, 10% delayed 20–60 s). Compute per-minute counts three ways:
   - (a) processing-time windows;
   - (b) event-time windows with watermark = max event time − 5 s, dropping later events;
   - (c) batch truth after all events arrive.
   Expect (a) to deviate from (c). (b) should match (c) except for events delayed more than 5 s. Then raise allowed lateness to 60 s: (b) should equal (c), but windows emit ~60 s later.

## Links to practice items
- Incident Drills: Vanishing Clicks
- Review Room: Serve per-user daily activity totals
- Blueprints: Telemetry Platform for Customer Fleets
- Field Notes: Inside Kafka (36)
