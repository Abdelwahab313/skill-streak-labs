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
Write `pr/review.test.ts` and run `node --test "01-review-room/14-*/**/*.test.ts"`. `node --test` runs each file in its own process, but within your file `orders_processed_total` registers in the module-level registry, so a second `new Processor` throws (issue 3). Harness that works on the PR as submitted:
- Build **one** `Processor` at module scope and share it across tests.
- Give it fakes whose behaviour a test can switch (`const fakes = { captureFails: false }`; `capture` throws when the flag is set).
- Give it a delegating logger (`{ debug: (m, f) => target.debug(m, f), … }`) and swap `target` per test for `createLogger({ level, sink: { write: (l) => lines.push(l) } })` with a fresh `lines` array.
- Assert on counter *deltas* (`processed.total()` before and after), because the shared counter accumulates.

Each test below fails on the PR for the reason it names:
- `test('label cardinality is bounded')` — 1,000 distinct orders — `processed.seriesCount()` ≤ 10 (the PR has 1,000).
- `test('failures are not counted as throughput')` — capture throws — `processed.total()` unchanged (the PR adds 1).
- `test('constructing twice does not throw')` — a second `new Processor(...)` — `assert.doesNotThrow` (the PR: "already been registered").
- `test('logs contain no PII')` — order with email, phone, address and BIN — no line contains them.
- `test('every record has order_id and trace_id fields')` — parse each JSON line.
- `test('error logged once per failure')` — failing capture plus a caller that logs the rejection — exactly one `level:"error"` line (the PR has 2).
- `test('debug serialization skipped when debug is off')` — logger at `warn` (so the `info` log of the full order, issue 2, doesn't serialize it too), order with a `toJSON` spy — spy not called.
- After the fix: `test('failures counted with a status label')` with a fresh injected `Registry` per test — series `{status: 'error'}` == 1; and `test('duration histogram observed per order')` — one observation per order.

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

Verdict: request changes. The two blockers would hurt every service sharing Prometheus and the log vendor; the counter as written would not have caught last week's outage.

## Interview follow-ups
- Logs vs metrics vs traces? Metrics for alerting/aggregates, logs for details, traces for causality across services.
- Why histograms over averages? Tail latency; SLOs are on percentiles.
- How do you keep log costs down? Levels, sampling, structured fields, retention tiers.
- How does trace context reach logs in Node? OTel stores the active span in AsyncLocalStorage; a logger mixin reads it per record.
- RED/USE methods? Rate/Errors/Duration for services; Utilization/Saturation/Errors for resources.
