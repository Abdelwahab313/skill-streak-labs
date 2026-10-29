# Metrics, Logs, Traces and SLOs

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Infrastructure · ~10 min_

## What it covers
Metrics, logs and traces and what each is for, why averages hide outages, and what an SLO commits you to.

## Core ideas to own
- Metrics: cheap aggregates, for alerting and trends. Logs: detailed events, for debugging one request. Traces: causal path of one request across services, for latency attribution.
- RED (rate, errors, duration) for services; USE (utilization, saturation, errors) for resources.
- Averages hide tail latency; use histograms and p50/p95/p99.
- Label cardinality: user id as a Prometheus label explodes series count.
- Structured logs with request/trace id; don't log secrets or PII.
- SLI = measured ratio (good requests / total). SLO = target (99.9% over 30 days). Error budget = 1 - SLO; burn-rate alerts.
- Alert on symptoms (user-visible), not every cause.

## Classic traps interviewers probe
- Alerting on CPU instead of error rate/latency.
- High-cardinality labels.
- Context not propagated across queues/pools (in Node: work run from a context created outside the request loses `AsyncLocalStorage`), so traces break.
- Logging full request bodies with card data or tokens.

## How to test your understanding here
1. Self-quiz:
   1. Which signal do you alert on and which do you debug with?
   2. Why can mean latency look fine during an outage?
   3. What does 99.9% monthly availability allow in downtime?
   4. Why not put `user_id` as a metric label?
   5. What's a burn-rate alert?
   <details><summary>Answers</summary>

   1. Alert on metrics (SLO burn); debug with traces and logs.
   2. A small fraction of very slow/failed requests barely moves the mean.
   3. ~43 minutes per 30 days.
   4. Each value creates a new time series → memory and query blow-up.
   5. Alert when errors consume the error budget faster than a threshold rate, checked over a long and a short window together: e.g. page at a 14.4× burn rate over 1 h and 5 min (2% of a 30-day budget in an hour), also page at 6× over 6 h and 30 min, ticket at 1× over 3 days and 6 h.
   </details>
2. Hands-on: `node lab/tracing.ts` (runs now) shows an orphan span from an in-process queue and its fix, plus avg ~60 ms (it moves a few ms between runs) vs p99 2,000 ms with 2% slow requests. Then a Node service with `prom-client` histogram + OpenTelemetry tracing to a local Jaeger (`jaegertracing/jaeger:2.22.0`, Jaeger v2). Make 2% of requests sleep 2s. Expected: average latency barely moves, p99 jumps; Jaeger shows the slow span. Push a job onto an in-process queue without `context.bind` and see it appear as a detached root span.

## Links to practice items
- Instrument the order pipeline (code review)
- Spans Without a Parent (bug hunt)
- Telemetry Platform for Customer Fleets (design it)
