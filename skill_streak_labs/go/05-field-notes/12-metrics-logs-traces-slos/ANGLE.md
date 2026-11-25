# Metrics, Logs, Traces and SLOs: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- In Go, pass `ctx`. Starting a goroutine with `context.Background()` creates an orphan root span; for work that must outlive the request, use `context.WithoutCancel(ctx)` (Go 1.21+), which keeps the trace context and other values but drops the request's cancellation and deadline.
- Orphan root spans come from goroutines started with `context.Background()`; propagate `ctx` across goroutines.
- "The runtime's saturation signal" in the worked answer: goroutine count.

## Hands-on lab

```bash
docker run -d --name jaeger -p 16686:16686 -p 4317:4317 -p 4318:4318 jaegertracing/jaeger:2.22.0   # Jaeger v2 all-in-one: UI 16686, OTLP gRPC 4317 / HTTP 4318
docker run -d --name prom -p 9090:9090 prom/prometheus   # add a scrape config for host:2112 (see below)
```

Go service sketch (run it in a scratch module, since the labs module is stdlib only: `go get github.com/prometheus/client_golang/prometheus go.opentelemetry.io/otel go.opentelemetry.io/otel/sdk go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracegrpc`):

```go
var lat = promauto.NewHistogramVec(prometheus.HistogramOpts{
	Name: "http_request_duration_seconds", Buckets: prometheus.DefBuckets,
}, []string{"route"})

func handler(w http.ResponseWriter, r *http.Request) {
	ctx, span := otel.Tracer("orders").Start(r.Context(), "create-order")
	defer span.End()
	t := time.Now()
	if rand.IntN(50) == 0 {
		time.Sleep(2 * time.Second) // 2% slow: with exactly 1%, p99 lands on the fast side
	}
	go sendEmail(context.Background()) // BUG: orphan root span; fix below
	_ = ctx
	lat.WithLabelValues("/orders").Observe(time.Since(t).Seconds())
}
// expose promhttp.Handler() on :2112, OTLP gRPC exporter to localhost:4317
```

Load it with `hey -z 60s -c 20 http://localhost:8080/orders`. Then in Prometheus compare:
- `sum(rate(http_request_duration_seconds_sum[1m])) / sum(rate(http_request_duration_seconds_count[1m]))`: the average, around 0.04 s (2% × 2 s);
- `histogram_quantile(0.99, sum by (le)(rate(http_request_duration_seconds_bucket[1m])))`: about 1.75 s, not 2 s. The 0.99 rank falls halfway through the slow 2%, and with `DefBuckets` those sit in the 1-2.5 s bucket, so the estimate interpolates to 1 + 0.5 × 1.5. With exactly 1% slow the rank sits at the top of the fast requests and p99 reads about 5 ms: one percentile is never enough.

In Jaeger (localhost:16686) the slow traces are easy to find, and `sendEmail` appears as its own root trace. Change it to `go sendEmail(context.WithoutCancel(ctx))`: the new context keeps the span (and every other value) but not the request's cancellation, so the email shows up as a child and isn't aborted when the handler returns. A child of a span that has already ended is fine in OpenTelemetry; for long background work a span link to the request is the alternative.

## Classic traps interviewers probe

- Context not propagated across goroutines/queues, so traces break.

## How to test your understanding here

2. Hands-on: Go service with `prometheus/client_golang` histogram + OpenTelemetry tracing to a local Jaeger (`jaegertracing/jaeger:2.22.0`, Jaeger v2). Make 2% of requests sleep 2s (with exactly 1%, p99 lands on the fast side). Expected: average latency barely moves, p99 jumps to about 1.75 s (bucket interpolation); Jaeger shows the slow span. Then start a goroutine with `context.Background()` and see it appear as a detached root span; `context.WithoutCancel(ctx)` fixes it.
