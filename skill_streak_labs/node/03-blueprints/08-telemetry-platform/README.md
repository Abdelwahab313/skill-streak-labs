# Telemetry Platform for Customer Fleets

Practice brief: [PROBLEM.md](PROBLEM.md)

_Blueprint · observability · senior · 7 parts · 60 min_

## Prompt
APM platform like New Relic or Datadog: agents on customer hosts ship metrics, traces, and logs; the platform ingests, stores, and lets customers query and alert on them.

## Requirements to pin down
Functional
- Ingest metrics, traces (agent samples 10% by default, customer-configurable) and opt-in logs from agents on 2M hosts.
- Query: dashboards over time ranges, trace lookup and search, log search.
- Alert rules evaluated every 60 s; an alert fires within 2 minutes of its condition becoming true.
- Billing per host per month plus per GB of logs ingested.

Non-functional
- Freshness: metrics queryable within 30 s; traces and logs within 60 s.
- Retention: metrics raw for 15 days and rolled up for 15 months; traces and logs 15 days by default.
- Dashboards: p95 under 2 s for a 1-day window, under 5 s for 30 days.
- Strict isolation between 20,000 customer organisations, with per-customer quotas; high-cardinality tags (user IDs, request IDs) must not hurt anyone else.
- Agents buffer up to 1 hour on disk when the backend is unreachable, so late data up to an hour old is normal.
- US and EU regions; EU customer data stays in the EU.

Questions to ask (each has an answer in the facts table)
- Hosts, series per host, and reporting interval?
- Trace sampling and log volume?
- Freshness, retention and dashboard latency targets?
- Alert evaluation interval and firing deadline?
- What does the agent do when we're down?

## Back-of-envelope numbers
- Active series: 2M hosts × 500 series = 1B. At one point per 10 s, that is 100M points/s.
- Metrics bytes: at 16 B per raw point (timestamp + value), about 1.6 GB/s before compression. Gorilla-style compression (about 1.37 B per point) brings it to about 137 MB/s, about 12 TB/day, so 15 days of raw data is about 180 TB.
- Rollups: one hourly point per series for 15 months is 1B × 24 × ~456 days ≈ 1.1 × 10^13 points; at ~8 B per compressed aggregate (count, sum, min, max), about 88 TB. Add 1-minute rollups for the first weeks so 30-day dashboards stay under 5 s.
- Logs: 20% of 2M hosts = 400,000 hosts × 200 MB/day = 80 TB/day ≈ 930 MB/s, about six times the compressed metrics bytes. Fifteen days is 1.2 PB raw (roughly an order of magnitude less after columnar compression). Logs dominate storage and cost, which is why they are billed per GB.
- Traces: the facts give no span rate; ask for spans per host. Sampling at 10% at the agent caps the volume, and tail sampling decides which of those to keep beyond a short window.
- Largest customer: 50,000 hosts × 500 = 25M series, which alone needs several ingesters.
- Replay after a 20-minute outage: 100M points/s × 1,200 s = 120B points waiting in agent buffers. With 2× ingest headroom, draining takes about another 20 minutes, provided the agents back off and spread their replay.

## API + data model sketch
- Ingest: OTLP over HTTP or gRPC (`/v1/metrics`, `/v1/traces`, `/v1/logs`), API key → tenant, compressed batches; the response can carry a retry-after hint so 2M agents don't replay at once.
- Metric series: `(tenant, metric_name, sorted labels) -> series_id`; samples `(series_id, ts, value)`; an inverted index from label pairs to series IDs.
- Span: `(tenant, trace_id, span_id, parent_id, service, name, start, duration, status, attrs)`; indexed by trace_id and by (service, time).
- Log record: `(tenant, ts, host, service, severity, body, attrs)`, columnar, partitioned by tenant and time.
- Alert rule: `(tenant, query, condition, for_duration ≤ 60 s, channels)`.

## High-level design
- Regional stacks (US, EU) with no customer data crossing between them.
- Edge collectors (stateless): authenticate, validate, enforce per-tenant rate limits and active-series limits, and write to Kafka partitioned by tenant and series hash; large tenants are spread over several partitions (shuffle sharding) so one tenant can't saturate a partition everyone shares.
- Metrics path: ingesters keep recent data in memory with a WAL and flush compressed blocks to object storage every couple of hours. Late data is accepted up to 1 hour old (the agent buffer), so the out-of-order window must be at least 1 hour. A compactor builds 1-minute and 1-hour rollups. The query frontend splits by time, caches results, and reads rollups for long ranges.
- Traces: route spans by trace_id to a tail-sampling tier (keep errors and slow traces, a share of the rest), then store in columnar or object storage keyed by trace_id, with a (service, time) index. Very large traces (50,000 spans) are capped or truncated with a marker.
- Logs: columnar store partitioned by tenant and time, with a small set of indexed fields and bloom filters on the rest.
- Alerting: evaluators sharded by rule read from the ingesters' recent in-memory data, not from the dashboard query path, so dashboard load can't delay alerts. With a 60 s evaluation interval and 30 s freshness, `for` durations must be at most about 60 s to fire within 2 minutes. Evaluator lag is itself a metric with an alert.
- Cardinality protection: when a tenant crosses its active-series limit, new series are rejected (existing ones keep working), and the tenant sees which metric and label caused it.
- Meta-monitoring: a separate, minimal stack in another region watches the platform, with a dead-man's switch (a heartbeat that pages through an external provider when it stops).

## Hard parts / where it breaks
- `request_id` as a tag: 10M new series per minute (about 170K/s) from one tenant. The edge rejects series beyond the tenant's limit, so ingesters for everyone else stay healthy.
- 2M agents replaying at once after an outage: ingest admits replay at a controlled rate, agents back off with jitter, live data gets priority over replayed data, and the 1-hour out-of-order window accepts the replay.
- Alert evaluator 5 minutes behind: every rule on the lagging shard is late; alert on evaluator lag and rebalance rules across shards.
- Querying p99 across 50,000 hosts for 13 months in under 5 s: only possible from pre-aggregated hourly rollups that store mergeable sketches (DDSketch or similar), since an average of p99s is wrong.
- Tail sampling needs all spans of a trace on one node: route by trace_id.
- Noisy tenants on shared partitions and ingesters: shuffle sharding and per-tenant limits.
- Monitoring the monitor: the platform can't alert on its own outage, hence the separate stack and dead-man's switch.

## How to test the design here
- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('cardinality limit per tenant', ...)` titles in `node:test`.
- TypeScript prototype: in-memory TSDB head block + ingester with per-tenant series limits (watch V8 heap per active series with `process.memoryUsage()`: JS objects per sample are far heavier than Go structs, so real Node ingesters use typed arrays).
  - `TestCardinalityLimitPerTenant`: tenant A pushes 2× its series limit; excess rejected with a clear error; tenant B unaffected.
  - `TestOutOfOrderSamplesWithinWindow`: samples up to 1 h late (the agent buffer) accepted; older rejected and counted.
  - `TestTailSamplingKeepsErrorTraces`: 10 K traces, 1% with an error span; 100% of error traces kept, ~10% of the rest.
  - `TestPercentileMergeAccuracy`: merge sketches from 10 hosts; p99 within 1% of the exact p99 over raw values (average of p99s is wrong).
  - `TestAlertFiresWithinTwoMinutes`: fake clock, 60 s evaluation interval, `for` of 60 s; the alert fires within 120 s of the condition becoming true, and a single flapping evaluation does not page.
- Load: Kafka + ingester with a synthetic agent fleet (10 K series/s per `worker_threads` generator); measure ingester memory per active series.

## Interview follow-ups
- Pull (Prometheus) vs push? Push suits SaaS behind customer firewalls; pull gives liveness for free.
- Why object storage? Cheapest durable bytes; compute and storage scale independently.
- How do you bill and protect against cardinality? Per-tenant active-series quotas and usage metering.
- Head vs tail sampling? Head is cheap but blind; tail keeps interesting traces but needs buffering.
- How do you degrade under overload? Shed replayed data before live data, sample traces harder, delay rollups, and tell customers on a status page which data is delayed.
