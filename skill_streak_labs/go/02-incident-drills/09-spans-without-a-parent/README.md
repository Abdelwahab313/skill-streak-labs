# Spans Without a Parent

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · observability · 22 min_

## Symptom
Order creation shows as a clean parent span, but the email-send and audit-log work dispatched afterwards show up as detached root spans with no parent. The trace context is not propagated.

## Likely root causes
1. **`context.Background()` in the goroutine.** `go sendEmail(context.Background(), order)` throws away the span context. Smell: `context.Background()`/`TODO()` anywhere below a request handler.
2. **Request ctx passed straight through.** `net/http` cancels the request ctx when the handler returns, so background work that uses it aborts (`context canceled`) before or during its I/O. The parent span having ended is not the problem: a child started under an ended span still joins the same trace and records the parent id. The fix is to keep the ctx's *values* (the span) and detach its cancellation.
3. **Async hop through a queue without injecting headers.** Publishing to a channel, Kafka, or a job table without `otel.GetTextMapPropagator().Inject(ctx, carrier)`, and the consumer never runs `Extract`.
4. **Global propagator never set.** `otel.SetTextMapPropagator(propagation.TraceContext{})` is missing, so Inject/Extract do nothing.
5. **Tracer started with `trace.WithNewRoot()`** or a different TracerProvider in the worker.
6. **A helper that builds the task ctx from something stored at startup.** A dispatcher or pool that keeps a `base` ctx from `main` and derives every task's ctx from it: no span in it, so every task starts a new root. This is the planted bug: `Dispatcher.Go` never sees the caller's ctx.

## How to reproduce and test it here
Go `testing` with the in-memory `Tracer` in `app/tracing.go` (its `Start` follows the OpenTelemetry rule: child of the span in ctx, else a new root). With real OpenTelemetry the same test uses `sdk/trace/tracetest.NewInMemoryExporter` with a `SimpleSpanProcessor`.

- `TestCreateOrder_BackgroundSpansStayInRequestTrace` (the shipped `app/solution_test.go.txt`): call `CreateOrder` with a request ctx, cancel that ctx straight after (as `net/http` does when the handler returns), `bg.Wait()`, then assert `email.send` and `audit.write` share the `orders.create` trace id, have its span id as parent, and that the email was still sent. Buggy: `trace t0007, want request trace t0002` and an empty parent.
- The same test catches the naive fix: passing the request ctx straight to the task makes the spans correct but the cancel aborts the work, so `email not sent` fails instead.
- Queue hop: publish to an in-memory queue with a `map[string]string` carrier holding a W3C `traceparent` (`propagation.TraceContext{}.Inject`), consume in another goroutine, assert the consumer span's trace id matches.
- `go test -race`, since the background goroutines and the tracer share state.

## Fix
Make the dispatcher take the caller's ctx, keep its values, drop its cancellation, and add its own deadline:

```go
// Go runs task after the caller returns. The task keeps the caller's values (the
// active span) but not its cancellation, gets its own timeout, and is still
// cancelled when the dispatcher's base context ends (shutdown).
func (d *Dispatcher) Go(parent context.Context, name string, task func(ctx context.Context) error) {
	d.wg.Add(1)
	go func() {
		defer d.wg.Done()
		ctx, cancel := context.WithTimeout(context.WithoutCancel(parent), d.timeout)
		defer cancel()
		stop := context.AfterFunc(d.base, cancel)
		defer stop()
		if err := task(ctx); err != nil {
			fmt.Printf("background task %s failed: %v\n", name, err)
		}
	}()
}
```

and call it as `s.bg.Go(ctx, "email.order_confirmation", ...)` with the ctx that holds the `orders.create` span.

- `context.WithoutCancel` (Go 1.21+) keeps values, drops cancel and deadline; `context.AfterFunc` (Go 1.21+) keeps shutdown working through `base`.
- Child or link: these tasks belong to the request, so a child is right. For work that goes through a real queue, consumed much later or in batches, start a new root with a **span link** to the origin (the OpenTelemetry messaging conventions describe both).
- Inject W3C `traceparent` into message headers at publish time and Extract in the consumer; set the global propagator at startup (`otel.SetTextMapPropagator(propagation.TraceContext{})`).
- Verified 2026-10-28 in a scratch copy: the repro fails on the buggy code and passes with this fix; the 3 existing tests stay green under `-race -count=3`.

## Debugging approach to narrate in the interview
1. In the trace UI, compare the orphan span's trace id with the order's. Different ids mean context was lost, not an exporter bug.
2. Log `trace.SpanContextFromContext(ctx).TraceID()` at dispatch and at the start of the worker.
3. Find the hop where it changes: goroutine spawn, queue publish, or consume.
4. Check the propagator config and grep for `context.Background()`.

## Interview follow-ups
- Child vs link for async work? Child when it is part of the same request's latency; link for decoupled or batched consumers.
- Why not reuse the request ctx directly? Cancellation on return kills the work. `WithoutCancel` separates values from lifecycle.
- Baggage vs span context? Baggage carries arbitrary key-value pairs across hops; keep it small and no PII.
- Sampling impact? Use parent-based sampling so children follow the root's decision, otherwise traces end up partial.
- Logs correlation? Inject trace_id/span_id into the structured logger from ctx.

## Verification
- Planted bug: `Dispatcher.Go` builds each task context from its own startup `base` context instead of the caller's, so background spans start new traces (hypothesis 6, a variant of hypothesis 1 hidden one layer down in the dispatcher).
- `go vet` and `go test -race` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
