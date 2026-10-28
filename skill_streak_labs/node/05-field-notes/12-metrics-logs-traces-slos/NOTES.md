# Metrics, Logs, Traces and SLOs

_Field Note · Fundamentals, Infrastructure · ~10 min_

## Mental model

Three signals, three jobs. **Metrics** are cheap aggregated numbers over time: they tell you *that* something is wrong and how big it is, and they drive alerts. **Traces** follow one request across services: they tell you *where* the time or error is. **Logs** are detailed events: they tell you *why*, for a specific request. Link them with a shared trace id. Alert on user-visible symptoms (SLOs), not on causes. Look at distributions (percentiles, histograms), never averages, because outages live in the tail.

```
 alert (SLO burn) ──> dashboard (metrics: RED per endpoint, p99 up on /checkout)
                         │ exemplar / trace_id
                         v
                 trace: /checkout 2.1s
                   ├─ auth 12ms
                   ├─ cart 30ms
                   └─ payments 2.0s  ← here
                         │ trace_id
                         v
                 logs: payments trace_id=abc "PSP timeout after 2s, retry 1/3"
```

## Mechanics

**Metrics.**
- Types: counters (monotonic: requests_total), gauges (current value: queue_depth), histograms (bucketed distributions: request_duration_seconds), summaries (client-side quantiles that can't be aggregated across instances; prefer histograms).
- Method checklists: **RED** for services (Rate, Errors, Duration per endpoint) and **USE** for resources (Utilization, Saturation, Errors per CPU, disk, pool). Saturation, like a queue length or pool wait time, is the early warning.
- Cardinality: every unique label combination is a separate time series. `user_id` or `request_id` as a label explodes Prometheus memory. Keep labels bounded (endpoint, status class, region).
- Percentiles: compute from histograms (`histogram_quantile(0.99, sum by (le) (rate(..._bucket[5m])))`). You can't average percentiles across instances; aggregate the buckets first. A classic histogram's quantile is only as precise as its bucket boundaries (it interpolates linearly inside the bucket that holds the rank). Prometheus *native histograms* (stable since Prometheus 3.8; enable `scrape_native_histograms` in the scrape config) use fine exponential buckets chosen automatically, so you no longer guess `le` boundaries.

**Why averages hide outages.** If 1% of requests take 5 s and the rest take 50 ms, the average is about 100 ms, which looks healthy, while 1 in 100 users waits 5 s. With fan-out, a page that calls 100 backends hits some backend's p99 on most page loads, so tail latency *is* user experience at scale.

**Logs.**
- Structured (JSON key/values), with a level, timestamp, service, `trace_id`/`span_id`, and the stable identifiers for the business entity (order_id).
- Log events, not every line: errors with context, state transitions, and decisions. Sample high-volume debug logs.
- Never log secrets or full PII; set retention to cost and compliance needs.

**Traces.**
- A trace is a tree of spans. Each span has a name, start/end, attributes, status, and parent id. Context propagates across services in headers: W3C `traceparent` (`00-<trace-id>-<span-id>-<flags>`).
- In-process propagation matters too: in Node, context rides on `AsyncLocalStorage` and follows promises and timers automatically, but work that runs from a pool, queue or EventEmitter created outside the request (a worker loop started at boot, a connection pool callback) runs in *that* context and produces an orphan root span. Bind it (`AsyncResource.bind`, OTel `context.bind`).
- Sampling: head sampling (decide at the start, e.g. 1-10%) is cheap but misses rare errors; tail sampling (decide after completion in a collector) keeps all errors and slow traces.
- OpenTelemetry provides the vendor-neutral SDKs and collector; send to Jaeger, Tempo, Datadog, and so on.

**SLIs, SLOs, error budgets.**
- SLI: a measured ratio, e.g. "proportion of `/checkout` requests that succeed in under 500 ms".
- SLO: a target over a window, e.g. 99.9% over 30 days, which allows about 43 minutes of full outage-equivalent per 30 days (0.1% × 43,200 minutes).
- Error budget: 1 − SLO. When it's spent, reliability work takes priority over features. That's the commitment an SLO makes once it's written down.
- Alerting: multi-window burn-rate alerts (e.g. page if 2% of the monthly budget burns in 1 hour, and also check a 5-minute window) instead of static thresholds. They catch fast and slow burns with few false pages.

## Trade-offs

| Signal | Cost | Granularity | Best for | Weakness |
|---|---|---|---|---|
| Metrics | Low (pre-aggregated) | Aggregates | Alerting, trends, capacity | No per-request detail; cardinality limits |
| Logs | High (volume, storage) | Per event | Root cause for a specific request | Hard to aggregate; expensive at scale |
| Traces | Medium (with sampling) | Per request, cross-service | Latency attribution, dependency maps | Sampling misses rare events (unless tail-sampled) |
| Head sampling | Cheap | — | High-volume steady traffic | Drops rare errors |
| Tail sampling | Collector memory | — | Keeping errors and slow requests | Ops complexity |

## Failure modes in production

- **Symptom:** the dashboard is green but users complain about slowness. **Cause:** alerting on average latency; the p99 is bad. **Fix:** histograms, p99/p99.9 panels, SLO on "fraction under threshold".
- **Symptom:** Prometheus OOM-killed after a deploy. **Cause:** someone added `user_id` as a metric label (cardinality explosion). **Fix:** remove it; per-user data goes to logs or traces; enforce label limits in review.
- **Symptom:** traces show the email and audit spans as separate root traces. **Cause:** background work dispatched through an in-process queue/pool that lost the `AsyncLocalStorage` context, or a queue message without `traceparent` headers. **Fix:** bind the callback to the active context at dispatch time and write trace headers into messages (child span or span link).
- **Symptom:** pages at 3 a.m. for CPU at 90%, but no user impact. **Cause:** cause-based alerts. **Fix:** page on SLO burn; send cause metrics to dashboards or tickets.
- **Symptom:** the log bill doubles; search is slow. **Cause:** debug logging in a hot loop, full request bodies logged. **Fix:** levels, sampling, structured fields, retention tiers.
- **Symptom:** can't correlate a user complaint to anything. **Cause:** no request/trace id returned to clients or logged. **Fix:** return `traceparent` or a request id in response headers; log it everywhere.

## Worked interview answer

*Prompt: "How would you instrument a new order service?"*

"I'd start from what users experience and work down.

First, SLIs and SLOs: for example, 99.9% of create-order requests succeed in under 500 ms over 30 days. Alerts page on error-budget burn rate, with a fast window and a slow window, instead of on CPU or individual errors. That keeps pages meaningful.

Metrics: RED per endpoint: request rate, error rate by status class, and a latency histogram so I can compute p99 properly across instances. Plus USE metrics for the resources: DB pool in-use and wait time, queue depth and age, event-loop delay. Labels stay low-cardinality: endpoint, method, status class. No user ids.

Traces: OpenTelemetry, with W3C traceparent propagation over HTTP and in message headers. I'd make sure background work after the order, like emails or audit logging, carries the context so it shows up in the same trace rather than as orphans. Tail sampling in the collector so every error and slow request is kept even at a low base rate.

Logs: structured JSON with trace id, order id and customer id, at state transitions and on errors with context. No card data or secrets.

Finally, I'd tie them together: exemplars from latency histograms to traces, trace ids in logs, and a request id returned to clients so support can find a specific request. And one dashboard per service that answers 'are users OK, and if not, where.'"

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/tracing.ts`](lab/tracing.ts) is a 40-line tracer on `AsyncLocalStorage` (the mechanism OpenTelemetry's Node context manager is built on). A request span fires an audit log (fire-and-forget) and enqueues an email job on an in-process queue whose worker loop started at boot. Then it prints average vs percentiles for 10,000 synthetic requests with 2% taking 2 s.

```bash
node lab/tracing.ts
```

Measured output (Node v22.22.3, 2026-10-27; trace ids random):

```
queue job bound=false
  audit-log  child of create-order
  send-email ORPHAN root trace 7b5f1c2b
queue job bound=true
  audit-log  child of create-order
  send-email child of create-order
latency: avg=59ms p50=20ms p99=2000ms p99.9=2000ms
```

- The fire-and-forget call keeps its parent: ALS context follows promises, timers and `setImmediate` created inside the request. The queued job loses it, because it runs from the worker loop's async context, which was created at boot. `AsyncResource.bind(job)` captures the context at enqueue time and fixes it; across processes, the equivalent is writing `traceparent` into the message headers.
- Average 59 ms looks healthy while 2% of users wait 2 s: p99 shows it, the average and p50 hide it. With exactly 1% slow, p99 sits on the boundary between fast and slow, which is why a single percentile is never enough.

**Part B — real Prometheus + Jaeger (needs Docker; not run here).**

```bash
docker run -d --name jaeger -p 16686:16686 -p 4317:4317 -p 4318:4318 jaegertracing/jaeger:2.22.0   # Jaeger v2 all-in-one: UI 16686, OTLP gRPC 4317 / HTTP 4318
docker run -d --name prom -p 9090:9090 prom/prometheus   # add a scrape config for host:9464
npm i prom-client @opentelemetry/sdk-node @opentelemetry/auto-instrumentations-node @opentelemetry/exporter-trace-otlp-http   # not installed here
```

Node service sketch (`prom-client` and `@opentelemetry/api`):

```ts
import client from 'prom-client';
import { trace, context } from '@opentelemetry/api';

const lat = new client.Histogram({ name: 'http_request_duration_seconds', help: 'latency', labelNames: ['route'] });

async function handler(req: IncomingMessage, res: ServerResponse) {
  const end = lat.startTimer({ route: '/orders' });
  await trace.getTracer('orders').startActiveSpan('create-order', async (span) => {
    if (Math.random() < 0.02) await sleep(2000); // 2% slow
    emailQueue.push(context.bind(context.active(), sendEmail)); // without bind: orphan root span
    span.end();
  });
  end();
  res.end('ok');
}
// expose `await client.register.metrics()` on :9464/metrics; OTLP/HTTP exporter to localhost:4318
```

Load it with `hey -z 60s -c 20 http://localhost:8080/orders`. Then in Prometheus compare:
- `sum(rate(http_request_duration_seconds_sum[1m])) / sum(rate(http_request_duration_seconds_count[1m]))`: the average, around 0.04 s (2% × 2 s);
- `histogram_quantile(0.99, sum by (le)(rate(http_request_duration_seconds_bucket[1m])))`: about 1.75 s, not 2 s. The 0.99 rank falls halfway through the slow 2%, and with prom-client's default buckets those sit in the 1-2.5 s bucket, so the estimate interpolates to 1 + 0.5 × 1.5.

In Jaeger (localhost:16686) the slow traces are easy to find, and without `context.bind` `send-email` appears as its own root trace.

## Node.js angle

- Context propagation rides on `AsyncLocalStorage`; it follows promises and timers, but not work run from a queue/pool created outside the request (see the lab). Bind with `AsyncResource.bind` or OTel `context.bind`.
- Export event-loop delay (`perf_hooks.monitorEventLoopDelay`) and GC pause time; a p99 latency spike with flat CPU% across the fleet is usually one blocked loop.
- `process.stdout` writes are synchronous for files and TTYs on POSIX and asynchronous for pipes; heavy `console.log` in a hot path can block the loop. Use a structured JSON logger such as pino with an asynchronous destination (`pino.destination({ sync: false })` or a transport).
- OpenTelemetry auto-instrumentation patches modules at load time, so it must be registered before the app imports `http`, `pg` etc. CommonJS: `node --require @opentelemetry/auto-instrumentations-node/register app.js`. ESM: `node --experimental-loader=@opentelemetry/instrumentation/hook.mjs --import ./telemetry.js app.js`, because imports are resolved before any of your code runs.

## Further reading

- Google SRE Book, chapter 6 "Monitoring Distributed Systems" (four golden signals): https://sre.google/sre-book/monitoring-distributed-systems/
- Google SRE Workbook, chapter "Alerting on SLOs" (multi-window burn rates).
- OpenTelemetry docs, "Context propagation": https://opentelemetry.io/docs/concepts/context-propagation/
- W3C Trace Context recommendation.
- Brendan Gregg, "The USE Method".
