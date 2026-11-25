# Telemetry Platform for Customer Fleets: Go angle

Shared notes: [README.md](README.md)

## How to test the design here

- Go prototype: in-memory TSDB head block + ingester with per-tenant series limits.
  - `TestCardinalityLimitPerTenant`: tenant A pushes 2× its series limit; excess rejected with a clear error; tenant B unaffected.
  - `TestOutOfOrderSamplesWithinWindow`: samples up to 1 h late (the agent buffer) accepted; older rejected and counted.
  - `TestTailSamplingKeepsErrorTraces`: 10 K traces, 1% with an error span; 100% of error traces kept, ~10% of the rest.
  - `TestPercentileMergeAccuracy`: merge sketches from 10 hosts; p99 within 1% of the exact p99 over raw values (average of p99s is wrong).
  - `TestAlertFiresWithinTwoMinutes`: fake clock, 60 s evaluation interval, `for` of 60 s; the alert fires within 120 s of the condition becoming true, and a single flapping evaluation does not page.

- Load: Kafka + ingester with a synthetic agent fleet (10 K series/s per goroutine); measure ingester memory per active series.
