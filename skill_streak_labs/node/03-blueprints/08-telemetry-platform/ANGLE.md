# Telemetry Platform for Customer Fleets: Node.js angle

Shared notes: [README.md](README.md)

## How to test the design here

- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('cardinality limit per tenant', ...)` titles in `node:test`.
- TypeScript prototype: in-memory TSDB head block + ingester with per-tenant series limits (watch V8 heap per active series with `process.memoryUsage()`: JS objects per sample are far heavier than Go structs, so real Node ingesters use typed arrays).
  - `TestCardinalityLimitPerTenant`: tenant A pushes 2× its series limit; excess rejected with a clear error; tenant B unaffected.
  - `TestOutOfOrderSamplesWithinWindow`: samples up to 1 h late (the agent buffer) accepted; older rejected and counted.
  - `TestTailSamplingKeepsErrorTraces`: 10 K traces, 1% with an error span; 100% of error traces kept, ~10% of the rest.
  - `TestPercentileMergeAccuracy`: merge sketches from 10 hosts; p99 within 1% of the exact p99 over raw values (average of p99s is wrong).
  - `TestAlertFiresWithinTwoMinutes`: fake clock, 60 s evaluation interval, `for` of 60 s; the alert fires within 120 s of the condition becoming true, and a single flapping evaluation does not page.

- Load: Kafka + ingester with a synthetic agent fleet (10 K series/s per `worker_threads` generator); measure ingester memory per active series.
