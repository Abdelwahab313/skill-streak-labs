# Instrument the order pipeline

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · observability · 22 min · 7 issues_

## Scenario
Order processor gets basic instrumentation: logs around each stage and a Prometheus throughput counter, following the team's logging conventions doc.

## Issues planted in `pr/`
1. **High-cardinality labels** — `order_id` and `customer_id` as label names: one series per order (400k/day) and per customer (2M); blows the shared 2M-series Prometheus for all 40 services.
2. **PII in logs** — `log.info('processing order', { order: o })` ships email, phone, shipping address, card BIN + last 4 to a third-party vendor at `info` level. That is personal data under GDPR shipped to a processor without need. BIN + last 4 is the most of a PAN that PCI DSS allows to be shown, so it doesn't by itself pull the logs into PCI scope, but card fields reaching a log vendor is still what the Q3 scope review will ask about.
3. **Counter counts the wrong thing** — incremented at the top of `process`, before any work, with no `status` label: failures count as throughput, so last week's capture outage would show a flat, healthy graph. The counter is created in the constructor and auto-registers globally, so a second `new Processor(...)` (tests, a second consumer) throws "already been registered".
4. **No latency histogram** — only a counter; can't see p99 or SLO burn when capture slows down instead of failing.
5. **No correlation** — messages are template strings (`` `capture failed for order ${o.id}: ${err}` ``) instead of fields, so you can't filter by `order_id`; no `trace_id` on any record despite the conventions doc.
6. **Log volume / double logging** — 6 `info` lines per order at 2,500/s = 15,000 lines/s to a per-GB vendor; errors are logged *and* re-thrown, so the caller logs them again.
7. **Hot-path cost and lost failure signal** — `JSON.stringify(o, null, 2)` runs on every order even though `debug` is off (arguments are evaluated before the level check); notify failures are only a `warn` log — no metric, so they can't alert.

## How to test it here
Write `pr/review.test.ts` with a capture sink (`createLogger({ level: 'info', sink: { write: (l) => lines.push(l) } })`). Note `orders_processed_total` registers in the module-level default registry, so a second `new Processor` in the same file throws — that's issue 3; to test the rest, pass a fresh `Registry` once the fix allows injecting one. Run `node --test "01-review-room/14-*/**/*.test.ts"`.
- `test('label cardinality is bounded')` — 1,000 distinct orders — `processed.seriesCount()` stays ≤ a small constant.
- `test('failures counted with a status label')` — capture throws — series `{status: 'error'}` == 1 and success total unchanged.
- `test('duration histogram observed per order')` — once a histogram exists, one observation per order.
- `test('constructing twice does not throw')` — `new Processor(...)` twice — `assert.doesNotThrow` (fails today).
- `test('logs contain no PII')` — order with email/phone/card — no line contains them.
- `test('every record has order_id and trace_id fields')` — parse each JSON line.
- `test('error logged once')` — failing capture plus a caller that logs — exactly one `level:"error"` line per failure.
- `test('debug serialization skipped when debug is off')` — order with a `toJSON` spy, logger at `info` — spy not called. The `info` log of the full order (issue 2) also serializes it, so this test only goes green once both the PII log and the eager `JSON.stringify` are fixed; to isolate the debug path, run it with the logger at `warn`.

## What a good fix looks like
- Counter `orders_processed_total{stage,status}` with bounded label values; histogram `order_processing_seconds{status}`; increment after the outcome is known.
- Inject the `Registry` (or create metrics once at module scope); register once.
- Log with fields: a child logger per order `log.child({ order_id, trace_id })`; redact PII via a serializer/allowlist (pino `redact` paths); log at boundaries, not every step; log errors where they're handled, not where they're thrown.
- Guard expensive debug payloads (`if (log.isLevelEnabled('debug'))`) or drop them.

## Review comment drafts
- **blocker**: `order_id` / `customer_id` labels create a series per order and per customer — this takes down the shared Prometheus. Put ids in logs/traces.
- **blocker**: Logging the full order ships PII and card BIN+last4 to the log vendor.
- **major**: Counter increments before processing and has no status — the last outage would still be invisible.
- **major**: Add a duration histogram; throughput alone won't catch latency regressions.
- **minor**: Use fields, not template strings; add `trace_id`; don't log-and-throw.

## Interview follow-ups
- Logs vs metrics vs traces? Metrics for alerting/aggregates, logs for details, traces for causality across services.
- Why histograms over averages? Tail latency; SLOs are on percentiles.
- How do you keep log costs down? Levels, sampling, structured fields, retention tiers.
- How does trace context reach logs in Node? OTel stores the active span in AsyncLocalStorage; a logger mixin reads it per record.
- RED/USE methods? Rate/Errors/Duration for services; Utilization/Saturation/Errors for resources.
