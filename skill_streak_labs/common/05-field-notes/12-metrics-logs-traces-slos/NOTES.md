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
- In-process propagation matters too: background work that is started without the request's trace context produces an orphan root span. Carry the context into every concurrent or deferred unit of work explicitly (see `ANGLE.md`).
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
- **Symptom:** traces show the email and audit spans as separate root traces. **Cause:** background work started without the request's trace context, or a queue message without `traceparent` headers. **Fix:** propagate the context into background work at dispatch time and write trace headers into messages (child span or span link).
- **Symptom:** pages at 3 a.m. for CPU at 90%, but no user impact. **Cause:** cause-based alerts. **Fix:** page on SLO burn; send cause metrics to dashboards or tickets.
- **Symptom:** the log bill doubles; search is slow. **Cause:** debug logging in a hot loop, full request bodies logged. **Fix:** levels, sampling, structured fields, retention tiers.
- **Symptom:** can't correlate a user complaint to anything. **Cause:** no request/trace id returned to clients or logged. **Fix:** return `traceparent` or a request id in response headers; log it everywhere.

## Worked interview answer

*Prompt: "How would you instrument a new order service?"*

"I'd start from what users experience and work down.

First, SLIs and SLOs: for example, 99.9% of create-order requests succeed in under 500 ms over 30 days. Alerts page on error-budget burn rate, with a fast window and a slow window, instead of on CPU or individual errors. That keeps pages meaningful.

Metrics: RED per endpoint: request rate, error rate by status class, and a latency histogram so I can compute p99 properly across instances. Plus USE metrics for the resources: DB pool in-use and wait time, queue depth and age, and the runtime's saturation signal. Labels stay low-cardinality: endpoint, method, status class. No user ids.

Traces: OpenTelemetry, with W3C traceparent propagation over HTTP and in message headers. I'd make sure background work after the order, like emails or audit logging, carries the context so it shows up in the same trace rather than as orphans. Tail sampling in the collector so every error and slow request is kept even at a low base rate.

Logs: structured JSON with trace id, order id and customer id, at state transitions and on errors with context. No card data or secrets.

Finally, I'd tie them together: exemplars from latency histograms to traces, trace ids in logs, and a request id returned to clients so support can find a specific request. And one dashboard per service that answers 'are users OK, and if not, where.'"

## Hands-on lab

Stack-specific lab and notes: `ANGLE.md` in this folder.

## Further reading

- Google SRE Book, chapter 6 "Monitoring Distributed Systems" (four golden signals): https://sre.google/sre-book/monitoring-distributed-systems/
- Google SRE Workbook, chapter "Alerting on SLOs" (multi-window burn rates).
- OpenTelemetry docs, "Context propagation": https://opentelemetry.io/docs/concepts/context-propagation/
- W3C Trace Context recommendation.
- Brendan Gregg, "The USE Method".
