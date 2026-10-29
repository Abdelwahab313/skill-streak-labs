# Instrument the order pipeline

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · observability · 22 min · 7 issues_

## Scenario
Order processor gets basic instrumentation: logs around each stage and a Prometheus throughput counter, following the team's logging conventions doc.

## Issues planted in `pr/`
1. **High-cardinality labels** — `NewCounterVec("orders_processed_total", "order_id", "customer_id")` creates one series per order (400,000 new ids a day) and per customer (2 million). Within days that alone exceeds the shared 2-million-series Prometheus limit, which takes metrics down for all 40 services.
2. **PII in logs** — `p.log.Info("processing order", "order", o)` makes the JSON handler marshal the whole `Order`: email, phone, shipping address, card BIN and last 4, at `INFO`, to a third-party vendor with 30-day retention. That is personal data under GDPR shipped to a processor without need. BIN + last 4 is the most of a PAN that PCI DSS allows to be shown, so it isn't a full PAN and doesn't by itself pull the logs into PCI scope; the real problem is personal data at a third party, and card fields reaching a log vendor is still what the Q3 scope review will ask about.
3. **Counter counts the wrong thing, and registers globally**
   - `p.processed.Inc(...)` runs at the top of `Process`, before any work, with no `status` label. Failures count as throughput, so last week's capture outage would still show a flat, healthy graph.
   - `New` calls `DefaultRegistry.MustRegister`, so a second `New` (a second consumer, any test) panics with `duplicate metrics collector registration attempted: orders_processed_total`.
4. **No latency histogram** — only a counter, so a capture step that slows from 200 ms to 8 s without failing is invisible; there's no p99 and no SLO burn rate.
5. **No correlation** — most records are `fmt.Sprintf` strings (`"capture failed for order %s: %v"`), so `order_id` isn't a field you can filter on. No record carries `trace_id`, and the calls use `p.log.Info`, not `InfoContext(ctx, …)`, so even a trace-aware handler never sees the span.
6. **Log volume and double logging** — six `INFO` lines per successful order; at 2,500/s that's 15,000 lines/s to a per-GB vendor. Reserve and capture errors are logged *and* returned wrapped, so the caller logs them again.
7. **Hot-path cost and lost failure signal**
   - `string(mustJSON(o))` is evaluated before `Debug` checks the level, so every order is `json.MarshalIndent`ed even with `DEBUG` off. Measured with a benchmark at `ERROR` level: 3.1 µs and 1.7 KB per call for a 1-item order vs 282 µs and 268 KB for a 2,000-item order.
   - `mustJSON` panics on a marshal error in the request path.
   - Notification failures are only a `Warn` line: no metric, so nothing can alert on them.

## How to test it here
Write `pr/review_test.go` in package `processor`. Capture logs with `slog.NewJSONHandler(&buf, …)` and parse each line.

**Registry gotcha:** the author's `TestProcessCountsAndLogs` already calls `New`, which registers `orders_processed_total` in the package-level `DefaultRegistry`. Every later `New` in the same test binary panics, so any test you add that calls `New` fails for that reason alone. Until the fix injects a `*Registry` into `New`, give each test a fresh registry through a helper:

```go
func newTestProcessor(t *testing.T, pay Payments, level slog.Level) (*Processor, *bytes.Buffer) {
	t.Helper()
	old := DefaultRegistry
	DefaultRegistry = NewRegistry()
	t.Cleanup(func() { DefaultRegistry = old })
	var buf bytes.Buffer
	return New(ok{}, pay, ok{}, slog.New(slog.NewJSONHandler(&buf, &slog.HandlerOptions{Level: level}))), &buf
}
```

(Not safe with `t.Parallel()`; that's one more reason to inject the registry.) Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/14-instrument-order-pipeline/...
```

- `TestConstructingTwiceDoesNotPanic` — after one `New`, call `New` again inside a `recover` — no panic. Today: duplicate registration panic.
- `TestLabelCardinalityBounded` — 1,000 distinct orders — `p.processed.SeriesCount() <= 10`. Today: 1,000.
- `TestFailedCaptureCountedWithStatusLabel` — `Capture` returns an error — some series has the label value `error`. Today the only series is `o1, c1`.
- `TestLogsContainNoPII` — an order with email, phone, address and card BIN — none of them appears in the output. Today all four do.
- `TestEveryRecordHasOrderIDAndTraceID` — wrap the JSON handler in a small `slog.Handler` that copies a trace id from `ctx` into the record; call `Process` with that `ctx` — every record has `order_id` and `trace_id`. Today none of the six records has both.
- `TestReturnedErrorIsNotAlsoLogged` — failing capture — `Process` returns the error and writes no `ERROR` record (the caller owns logging). Today it does both.
- `BenchmarkProcess1Item` vs `BenchmarkProcess2000Items` at `ERROR` level with `-benchmem` — bytes/op should not scale with order size once the debug payload is gone or guarded.

## What a good fix looks like
- `New(…, reg *Registry)`; register once at startup.
- `orders_processed_total{stage, status}` with bounded values (`reserve|capture|notify`, `ok|error`), incremented after the outcome is known; a histogram such as `order_processing_seconds{stage}`; `order_notify_failures_total`. Ids go in logs and traces, never labels.
- One child logger per order: `log := p.log.With("order_id", o.ID)`, and `log.InfoContext(ctx, …)` with a handler that adds `trace_id`/`span_id` from the OTel span in `ctx` (the otelslog bridge does this).
- Never log the `Order`. Log an allowlist, or give `Order` a `LogValue() slog.Value` method (`slog.LogValuer`) that returns only `id`, item count and total.
- Log at the boundary: one line per order outcome, errors logged where they're handled, not where they're returned.
- Drop the debug dump, or guard it with `if p.log.Enabled(ctx, slog.LevelDebug)`.

## Review comment drafts
- **blocker**: `order_id` / `customer_id` labels create a series per order and per customer; this takes down the Prometheus shared by 40 services. Put ids in logs and traces.
- **blocker**: logging the whole `Order` ships email, phone, address and card fields to the log vendor.
- **major**: the counter increments before processing and has no status; the last outage would still be invisible.
- **major**: `MustRegister` on the global registry in `New` panics on the second construction; inject the registry.
- **major**: add a duration histogram; throughput alone won't catch latency regressions.
- **minor**: fields, not `Sprintf`; `InfoContext` with `trace_id`; don't log and return; drop the eager `MarshalIndent`.

Verdict: request changes. The two blockers would hurt every service sharing Prometheus and the log vendor; the counter as written would not have caught last week's outage.

## Interview follow-ups
- Logs vs metrics vs traces? Metrics for alerting and aggregates, logs for details, traces for causality across services.
- Why histograms over averages? Tail latency; SLOs are on percentiles.
- How do you keep log costs down? Levels, sampling, structured fields, retention tiers.
- How does trace context reach `slog` records? Through `ctx`: use the `…Context` methods and a handler that reads the span from it.
- RED/USE methods? Rate/Errors/Duration for services; Utilization/Saturation/Errors for resources.
