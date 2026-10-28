# Instrument the order pipeline

_Review Room · observability · 22 min · 7 issues_

## The PR

**Instrument order processor (#2790)**

> The order processor has basically no instrumentation. Last week's capture outage took 50 minutes to notice because nothing alerted. This adds logs around each stage (reserve, capture, notify) and a counter for throughput so we can graph orders/s on the dashboard and alert when it drops. I followed the team's logging conventions doc and used our pino-style logger. The test checks that the counter moves and the completion log is written. Open to feedback, I haven't done much observability work before.

## System context

- **Service:** `order-processor` (Node 22). It processes 150 orders/s normally and 2,500/s at peak. It has 2 million active customers and creates about 400,000 new order ids a day.
- **Metrics:** a self-hosted Prometheus with a 15 s scrape interval and a hard limit of 2 million active series per instance, shared by 40 services. The Grafana dashboard and alerts are written in PromQL. In `pr/metrics.ts`, the team's `internal/metrics` package wraps `prom-client` with the same semantics.
- **Logs:** JSON on stdout (`pr/logger.ts`, pino-style), shipped to a SaaS log vendor that bills per ingested GB with 30-day retention. The production level is `info`, and `debug` is enabled per pod during incidents.
- **Tracing:** OpenTelemetry is already wired up; the active span is available through the OTel context (AsyncLocalStorage), and the conventions doc asks for `trace_id` on every log record.
- **Compliance:** PCI-DSS scope review is in Q3, and GDPR applies (EU customers).
- **Conventions doc (excerpt):** "Log with key-value fields, never interpolated strings. Metric names are snake_case; counters end in `_total`. Instrument at service boundaries."

## Files changed

- `pr/processor.ts`: adds the logging and the `orders_processed_total` counter to `process`.
- `pr/metrics.ts`: the existing `internal/metrics` package, inlined for context only (not changed).
- `pr/logger.ts`: the existing `internal/logger` package, inlined for context only (not changed).
- `pr/processor.test.ts`: the author's test.

## Your task

Timebox: **22 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete failure scenario: what happens to Prometheus, the log bill, compliance, or the on-call engineer at 3 am during the next outage.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix.

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/14-*/**/*.test.ts"
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- Judge the instrumentation by one question: would it have caught last week's outage within 5 minutes, and could on-call have found the failing orders?
- Rank by blast radius. Some issues hurt only this service; others hurt everyone sharing the infrastructure.
- Suggest the corrected metric and log shape, not just the problem.
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
