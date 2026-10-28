# Batches and Streams
_Field Note · Streaming, Distributed Systems · ~28 min_

## Mental model

Batch and stream processing compute the same kinds of answers (counts, joins, aggregates) over data in two different modes.
- **Batch** sees a bounded, complete input. It can recompute from scratch, so it's simple to reason about, easy to correct and easy to backfill, but results are only as fresh as the last run.
- **Streaming** sees an unbounded input that arrives late and out of order. It must keep state between events, decide when a window is "done enough" to emit, and survive crashes without losing or double-counting that state. In exchange it answers "what is happening now?"

The deepest idea in streaming is that **time has two meanings**:
- *event time*: when it happened;
- *processing time*: when we saw it.

Correct results come from event time plus a policy for lateness.

```
 event time  ─────────────▶
 12:00:00  12:00:30  12:01:00  12:01:30
   e1(12:00:10)  e2(12:00:50)  e3(12:00:40, arrives 12:01:20 → late)  e4(12:01:05)
 window [12:00,12:01)  holds e1,e2 … watermark passes 12:01 at ~12:01:05 (max_seen − 5s)
   emit count=2 ─▶ e3 arrives: within allowed lateness → emit UPDATE count=3; beyond → side output
 batch (tomorrow, all data present): count=3   ← the "truth" streaming converges to
```

## Mechanics

1. **Batch model.**
   - Input: files or partitions for a time range (e.g. `dt=2026-10-27/`).
   - Job: read everything, compute, overwrite the output partition. Spark, SQL on a warehouse, MapReduce.
   - Idempotent by construction: rerun the day and you replace the output.
   - Late data: rerun the affected partitions.
   - Latency: minutes to hours, plus scheduling.
2. **Stream model.**
   - Input: a log (Kafka, Kinesis, Pub/Sub).
   - Operators: map/filter (stateless), keyed aggregations and joins (stateful).
   - State is partitioned by key across parallel tasks and stored locally (RocksDB in Flink and Kafka Streams), backed by checkpoints or changelog topics.
3. **Windows.**
   - *Tumbling:* fixed, non-overlapping (per minute).
   - *Hopping / sliding:* fixed size, overlapping (5-minute window every 1 minute).
   - *Session:* gap-based per key (a user's activity until 30 minutes of silence).
   - *Global* with custom triggers.
4. **Watermarks.**
   - A watermark W(t) is the system's assertion that no more events with timestamp ≤ t are expected.
   - It's a heuristic, usually "max event time seen − allowed out-of-orderness" per source partition. The operator's watermark is the minimum across its inputs, so one idle partition holds back everything unless idleness detection is on.
   - When the watermark passes a window's end, the window fires.
5. **Late data policies.**
   - Drop.
   - **Allowed lateness:** keep window state for an extra period and emit updated results. Downstream must handle updates (upsert sinks).
   - **Side output** late events for a correction batch.
   - Trade-off: latency of the first result vs completeness vs state size.
6. **Fault tolerance.**
   - **Flink:** periodic distributed snapshots (Chandy-Lamport-style barriers flow with the data). On failure, restore all operator state from the last checkpoint and rewind sources to the matching offsets. State and offsets are consistent, so internal results are exactly-once.
   - **Kafka Streams:** state stores backed by compacted changelog topics, plus Kafka transactions (`processing.guarantee=exactly_once_v2`) committing output records, changelog writes and input offsets atomically.
7. **End-to-end exactly-once** needs one of:
   - a transactional sink coordinated with checkpoints (Flink two-phase-commit sink to Kafka; consumers must read with `isolation.level=read_committed`);
   - an idempotent sink (upsert by a deterministic key like `window_start + key`, or dedupe by event id).
   An HTTP call or email from inside the stream is at-least-once unless it's made idempotent.
8. **Joins.**
   - Stream–table (enrich clicks with a user profile kept as a changelog-backed table).
   - Stream–stream windowed join (impression joined to a click within 30 minutes; both sides buffered in state).
   - Temporal join (FX rate as of the event's time).
9. **Scaling and skew.**
   - Parallelism is bounded by source partitions.
   - A hot key (one huge tenant) pins one task. Fixes: pre-aggregate locally then combine (two-phase aggregation), or salt keys (`key#0..7`) and merge.
   - Rescaling redistributes key groups. Flink's max-parallelism sets the number of key groups, so choose it up front.
10. **State hygiene.** Set state TTL for keys that go inactive (sessions, dedupe sets). Monitor state size and checkpoint duration; growing checkpoints are the classic sign of a leak.
11. **Architectures.**
    - **Lambda:** a batch layer (truth, recomputed) plus a speed layer (approximate, recent), merged at query time. Two codebases must agree.
    - **Kappa:** stream only. Reprocessing means replaying the log with new code into a new output, then switching. Needs long retention or tiered storage.
    - Many teams now use stream processing for freshness, with periodic batch "true-up" jobs for billing-grade numbers.

## Trade-offs

| Dimension | Batch | Stream |
|---|---|---|
| Latency | Minutes–hours | Milliseconds–seconds |
| Correctness model | Complete input; recompute | Watermarks + lateness; incremental updates |
| Late data | Rerun partition | Allowed lateness / side outputs / upserts |
| State | Rebuilt each run | Long-lived, checkpointed, can leak |
| Failure recovery | Retry the job | Restore checkpoint + rewind offsets |
| Backfill | Natural | Replay requires retention and idempotent sinks |
| Cost | Bursty compute, cheap storage | Always-on compute |
| Debuggability | Inspect inputs and outputs | Harder: time, ordering, state |
| Good for | Billing, ML training, finance close | Alerting, fraud, live dashboards, CDC pipelines |

## Failure modes in production

- **Yesterday's dashboard total changes every time someone looks** → processing-time windows; replay or lag moved events between windows → event-time windows with watermarks.
- **Windows never fire on one partition** → idle source partition holds the watermark back → idleness detection / per-partition watermark config.
- **Job OOMs / checkpoint time grows daily** → keyed state without TTL (dedupe set, sessions) → state TTL, bounded dedupe windows.
- **Duplicate rows in the sink after restarts** → sink is append-only, delivery is at-least-once → upsert by deterministic key, or a transactional sink with `read_committed` consumers.
- **Can't fix a bug in last week's numbers** → Kafka retention 24 h, no raw archive → long retention / tiered storage, or archive raw events to object storage for batch recompute.
- **One task at 100% CPU, others idle** → key skew → two-phase aggregation, salting.
- **Late mobile events (offline for hours) lost** → watermark lateness of seconds → side output + periodic batch correction.

## Worked interview answer

*"Build per-minute click counts per campaign for a live dashboard that also feeds billing."*

"These are two consumers with different needs, so I'd say so up front. The dashboard wants freshness. Billing wants completeness and auditability.

Streaming path for the dashboard: clicks go to Kafka, keyed by campaign. A Flink or Kafka Streams job counts in tumbling one-minute windows on **event time**, with a watermark a few seconds behind the max event time and allowed lateness of, say, 10 minutes. It emits an early result when the watermark passes the window, then updated counts as late clicks arrive. The sink is an upsert keyed by `(campaign, window_start)`, so updates and replays overwrite rather than add. That's how at-least-once delivery still gives correct numbers. I'd set state TTL and idle-partition detection so watermarks don't stall.

Billing path: the same raw events are archived to object storage, partitioned by event date. A daily batch job recomputes exact counts per campaign per day, after a lateness cutoff such as 48 hours. Its output is the billing number of record, and it's reproducible from the archive.

The dashboard can show both: live streaming numbers, marked final once the batch true-up lands. For mobile clicks that arrive days late, the batch run picks them up, and we can record the stream's late side output to measure how far off the live numbers were."

## Hands-on lab

Pure Node, no infra: `node lab/windows.ts`. It generates 10k events over 10 minutes of event time; each is delivered 0-20 s late, and 10% are 20-60 s late. A seeded PRNG keeps runs reproducible, and events are processed in arrival order.

Compute per-minute counts three ways:
- **(a) Processing time:** bucket by `Math.floor(arrival / 60_000)`.
- **(b) Event time with watermark:**
  - Iterate in arrival order, tracking `wm = maxEventTime − lateness`.
  - Keep open windows in a map.
  - When `wm >= windowEnd`, emit and close the window.
  - An event for a closed window counts as dropped (late).
- **(c) Batch truth:** bucket all events by `Math.floor(eventTime / 60_000)` after all have arrived.

Print a table: minute, a, b, c, dropped.

Expected:
- (a) differs from (c) at every minute boundary, by roughly the fraction of events delayed across it.
- (b) with lateness = 5 s equals (c) minus the dropped events, all of them delayed more than 5 s.
- (b) with lateness = 60 s equals (c) exactly, but windows emit ~60 s later.

Then add a `Duplicate` flag (5% of events resent with the same ID). Show:
- an append sink (sum of emitted counts) overcounts;
- deduping by ID in a per-window set restores (c), at the cost of state you must TTL.

Output (Node 22.22.3, macOS, 2026-10-27):

```
min  (a)proc  (b)wm5s dropped  (b)wm60s  (c)truth
  0      763      854     122       976       976
  1     1031      928     113      1041      1041
  2     1019      878     146      1024      1024
  3     1028      878     138      1016      1016
  4     1008      882     135      1017      1017
  5     1013      874     136      1010      1010
  6     1044      930      97      1027      1027
  7      940      823     116       939       939
  8      972      845     134       979       979
  9      957      971       0       971       971
wm5s: 8863 counted + 1137 dropped = 10000; truth 10000
wm60s equals truth for every minute: true
avg emit lag after window end: wm5s 6.4 s, wm60s 61.6 s
with 5% duplicates: append sink total 10490, deduped total 10000, truth 10000
```

Minute 9 drops nothing at 5 s lateness because it is the last window: it is flushed at end of input rather than closed by the watermark.

## Node.js angle

- Node streams carry backpressure: `pipeline()` from `node:stream/promises` honours `highWaterMark`, and a `write()` that returns `false` means wait for `'drain'`. Ignoring that buffers the whole backlog in memory.
- Batch jobs over big tables should iterate a cursor (`pg-cursor` reading batches of, say, 1,000 rows, or keyset pages), never `SELECT *` into one array.
- Windowed aggregation state in a Node consumer is just Maps; bound it with TTLs and checkpoint it, or a restart replays from the last committed offset with empty state.
- CPU-heavy transforms belong in `worker_threads` so the consumer's event loop keeps heartbeating to the broker and is not kicked from the group.

## Further reading

- Tyler Akidau et al., "The Dataflow Model" (VLDB 2015) and the *Streaming Systems* book
- Apache Flink docs, "Timely Stream Processing" (event time, watermarks): https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/
- Carbone et al., "Lightweight Asynchronous Snapshots for Distributed Dataflows" (2015)
- Kafka Streams docs, processing guarantees: https://kafka.apache.org/documentation/streams/
- Jay Kreps, "Questioning the Lambda Architecture" (2014)
