# Instrument the order pipeline: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/processor.go`: adds the logging and the `orders_processed_total` counter to `Process`.
- `pr/metrics.go`: the existing `internal/metrics` package, inlined for context only (not changed).
- `pr/processor_test.go`: the author's test.

## Run

Then write `pr/review_test.go` and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/14-instrument-order-pipeline/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> The order processor has basically no instrumentation. Last week's capture outage took 50 minutes to notice because nothing alerted. This adds logs around each stage (reserve, capture, notify) and a counter for throughput so we can graph orders/s on the dashboard and alert when it drops. I followed the team's logging conventions doc and used `slog`. The test checks that the counter moves and the completion log is written. Open to feedback, I haven't done much observability work before.
- **Service:** `order-processor` (Go). It processes 150 orders/s normally and 2,500/s at peak. It has 2 million active customers and creates about 400,000 new order ids a day.
- **Metrics:** a self-hosted Prometheus with a 15 s scrape interval and a hard limit of 2 million active series per instance, shared by 40 services. The Grafana dashboard and alerts are written in PromQL. In `pr/metrics.go`, the team's `internal/metrics` package wraps the Prometheus client with the same semantics.
- **Logs:** JSON on stdout, shipped to a SaaS log vendor that bills per ingested GB with 30-day retention. The production level is `INFO`, and `DEBUG` is enabled per pod during incidents.
- **Tracing:** OpenTelemetry is already wired up. The incoming `ctx` carries the trace and span, and the conventions doc asks for `trace_id` on every log record.
- **Conventions doc (excerpt):** "Use `log/slog` with key-value attributes. Metric names are snake_case; counters end in `_total`. Instrument at service boundaries."
