# Instrument the order pipeline: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/processor.ts`: adds the logging and the `orders_processed_total` counter to `process`.
- `pr/metrics.ts`: the existing `internal/metrics` package, inlined for context only (not changed).
- `pr/logger.ts`: the existing `internal/logger` package, inlined for context only (not changed).
- `pr/processor.test.ts`: the author's test.

## Run

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/14-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> The order processor has basically no instrumentation. Last week's capture outage took 50 minutes to notice because nothing alerted. This adds logs around each stage (reserve, capture, notify) and a counter for throughput so we can graph orders/s on the dashboard and alert when it drops. I followed the team's logging conventions doc and used our pino-style logger. The test checks that the counter moves and the completion log is written. Open to feedback, I haven't done much observability work before.
- **Service:** `order-processor` (Node 22). It processes 150 orders/s normally and 2,500/s at peak. It has 2 million active customers and creates about 400,000 new order ids a day.
- **Metrics:** a self-hosted Prometheus with a 15 s scrape interval and a hard limit of 2 million active series per instance, shared by 40 services. The Grafana dashboard and alerts are written in PromQL. In `pr/metrics.ts`, the team's `internal/metrics` package wraps `prom-client` with the same semantics.
- **Logs:** JSON on stdout (`pr/logger.ts`, pino-style), shipped to a SaaS log vendor that bills per ingested GB with 30-day retention. The production level is `info`, and `debug` is enabled per pod during incidents.
- **Tracing:** OpenTelemetry is already wired up; the active span is available through the OTel context (AsyncLocalStorage), and the conventions doc asks for `trace_id` on every log record.
