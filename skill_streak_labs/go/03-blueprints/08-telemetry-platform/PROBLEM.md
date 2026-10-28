# Telemetry Platform for Customer Fleets

_Blueprint · observability · senior · 7 parts · 60 min_

## Prompt as the interviewer says it
"Customers install our agent on their servers. The agent sends us metrics, traces, and logs. Customers use our product to search that data, build dashboards, and get alerted when something goes wrong. Design the backend."

## Facts the interviewer reveals only if asked
| If you ask about… | The interviewer says |
|---|---|
| Customers | 20,000 customer organisations. The largest has 50,000 hosts. |
| Hosts | 2M hosts run our agent in total. |
| Metrics | About 500 time series per host, each reported every 10 seconds. |
| Traces | The agent samples 10% of traces by default; customers can change it. |
| Logs | Opt-in. About 20% of hosts send logs, averaging 200 MB per host per day. |
| Freshness | Metrics queryable within 30 seconds; traces and logs within 60 seconds. |
| Retention | Metrics: raw for 15 days, rolled up for 15 months. Traces and logs: 15 days by default. |
| Dashboards | p95 under 2 seconds for a 1-day window, under 5 seconds for 30 days. |
| Alerting | Alert rules evaluated every 60 seconds. An alert must fire within 2 minutes of its condition becoming true. |
| Cardinality | Some customers put user IDs or request IDs into metric tags. |
| Tenancy | Strict isolation between customers, with per-customer quotas. |
| Billing | Per host per month plus per GB of logs ingested. |
| Agent behaviour | The agent can buffer up to 1 hour of data on disk if our backend is unreachable. |
| Regions | US and EU. EU customer data stays in the EU. |

## The 7 parts
| Part | Minutes | What you must produce |
|---|---|---|
| 1. Requirements | 5 | Signals handled, freshness and retention targets, alerting guarantees, out of scope. |
| 2. Estimation | 5 | Metric points per second, log bytes per day, active time series, storage for raw and rollups. |
| 3. API | 5 | Agent ingest protocol, query API, alert rule API. |
| 4. Data model | 7 | Series identity and labels, points, spans, log records; the indexes queries need. |
| 5. High-level design | 13 | Ingest edge, buffering, per-signal storage, query layer, alert evaluator, two regions. |
| 6. Deep dive | 15 | The interviewer picks one: the metrics store and rollups, high-cardinality protection, or the alerting pipeline. |
| 7. Failures & wrap-up | 10 | Ingest outage and replay, noisy tenants, and how you monitor the monitor. |

## Curveballs
- A customer deploys code that adds `request_id` as a metric tag: 10M new series per minute. What happens, and to whom?
- Ingest in the US region is down for 20 minutes. When it comes back, 2M agents replay their buffers at once. Then what?
- The alert evaluator falls 5 minutes behind. Which customers are affected, and how would you know?
- A customer queries p99 latency across 50,000 hosts for the last 13 months. How is that answered in under 5 seconds?
- One trace has 50,000 spans. Does anything break?
- How do you alert on your own platform being down when your platform is the alerting system?

## Scoring rubric
- **Mid:** Has an ingest queue, a time-series database, a log store, and an alert job.
- **Senior:** Derives the ingest rate and series count from the facts, uses them to choose storage, and separates the three signals by their access patterns. Treats cardinality and per-tenant quotas as protection for everyone else. Makes alert evaluation independent of dashboard query load.
- **Staff:** Designs the system to degrade gracefully (shed, sample, delay) and makes those choices visible to customers. Ties cost per host to architecture choices and billing. Has a clear answer for meta-monitoring and cross-region isolation.

## Practice protocol
1. Set a 60-minute timer. Read only the prompt, and cover the facts table.
2. Say each question out loud before you uncover its row.
3. Draw on paper or in Excalidraw. Keep one diagram and evolve it.
4. Record yourself and check the clock at every part boundary.
5. Afterwards, grade yourself against the rubric, then read [README.md](README.md). Log gaps in `../../TRACKER.md`.
6. Next day: answer the curveballs cold, five minutes each.
