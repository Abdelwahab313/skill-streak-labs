---
lesson: sre-L1-02-golden-signals
title: The four golden signals
skill: sre
track: alerting-observability
level: L1
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items; concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L1-02-golden-signals-q01

```yaml
id: sre-L1-02-golden-signals-q01
format: mcq
difficulty: 2
tags: [saturation, dashboards, constrained-resource]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team's new dashboard for the orders API shows p99 latency, requests per
second and the 5xx ratio, and a teammate calls it complete. Which panel do you
add before the launch review?

Constraints: the API is bound by a 50-connection database pool; CPU on the
API hosts sits near 20% at peak; the service is user-facing.

### Options

- A) Pool connections in use against the 50-connection limit
- B) CPU utilization of every host in the fleet, with a page at 80%
- C) A marker for every binary and configuration push to the service
- D) The 5xx ratio broken down by endpoint and by calling client

### Answer

A

### Why

The four golden signals are latency, traffic, errors and saturation, and the
dashboard is missing the fourth. Saturation measures how full the service is,
"emphasizing the resources that are most constrained", and the book adds that
many systems degrade before 100% utilization, so a utilization target is
essential. Here the pool fills long before CPU does.

### Tradeoffs

- A) fits — accept: one more panel to keep accurate as the pool size changes. The pool is the resource that fills first, so it is the saturation signal.
- B) wins when CPU is the most constrained resource — here the pool exhausts at 20% CPU, so CPU reads healthy while requests queue for a connection.
- C) wins when the dashboard's job is correlating an outage with a change — the workbook asks for it, but it shows what changed, not how full the service is.
- D) breaks at the pool filling — the breakdown attributes errors after they appear; it does not show the queue building before them.

## sre-L1-02-golden-signals-q02

```yaml
id: sre-L1-02-golden-signals-q02
format: mcq
difficulty: 1
tags: [traffic, streaming, demand-measure]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

You are defining the traffic signal for a live audio streaming service before
its first on-call rotation. Which measurement goes on the traffic panel?

Constraints: listeners hold a session for 40 minutes on average; the API takes
one request to start a session; the streaming fleet is CPU-bound.

### Options

- A) HTTP requests per second at the session API
- B) Concurrent sessions and network egress rate
- C) CPU utilization across the streaming fleet
- D) Bytes billed by the CDN, updated hourly

### Answer

B

### Why

Traffic is "a measure of how much demand is being placed on your system,
measured in a high-level system-specific metric". For a web service that is
requests per second; for an audio streaming system the book names network I/O
rate or concurrent sessions, because one request opens minutes of load.

### Tradeoffs

- A) wins when the service is request-and-response, where a page load is the unit of demand — here one request opens 40 minutes of streaming, so RPS misses almost all the load.
- B) fits — accept: two series to export from the streaming servers instead of a counter the API already has. Sessions and egress are the demand the book names for audio.
- C) breaks at an upstream outage — CPU falls when listeners drop and also when a codec gets cheaper, so the panel cannot tell demand from cost; it is the saturation signal.
- D) breaks at the hourly delay — an evening surge shows up after the on-call needed it, and billed bytes fold in cache behaviour.

## sre-L1-02-golden-signals-q03

```yaml
id: sre-L1-02-golden-signals-q03
format: what-breaks
difficulty: 2
tags: [errors, implicit-errors, end-to-end-checks]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

Your product search returns HTTP 200 with an empty result list whenever the
index shard is unreachable, and last night's 40-minute index outage never
paged. Which change to the errors signal do you make?

Constraints: the errors panel counts 5xx responses at the load balancer; an
empty result for a popular query is a wrong answer; 1,200 queries per second.

### Scenario

The index shard restarts and its clients time out; the API catches the timeout
and returns 200 with zero results for 40 minutes.

### Options

- A) Lower the 5xx page threshold from 1% to 0.1% of requests
- B) Page when the index client's timeouts exceed 50 per minute for 5 minutes
- C) Add p99 latency of search responses to the page condition
- D) Count 200s with empty results for known queries as errors

### Answer

D

### Why

The book's errors signal counts requests that fail explicitly (5xx),
implicitly ("an HTTP 200 success response, but coupled with the wrong
content") or by policy. Catching 5xx at the load balancer covers only the
first kind; "only end-to-end system tests can detect that you're serving the
wrong content", so the signal needs a check that knows what a right answer
looks like.

### Tradeoffs

- A) breaks at the same outage — the responses are 200s, so the 5xx ratio stays at zero at any threshold.
- B) wins when the timeout is the only way results go missing — here a partial or corrupt index also returns 200 with nothing, and the timeout counter is a cause, not the symptom users see.
- C) breaks at a fast wrong answer — the caught timeout returns in 2 ms, so latency improves during the outage.
- D) fits — accept: a set of known queries to maintain and an end-to-end check that runs them. A 200 with the wrong content is an implicit error, and only an end-to-end check sees it.

## sre-L1-02-golden-signals-q04

```yaml
id: sre-L1-02-golden-signals-q04
format: mcq
difficulty: 2
tags: [latency, histograms, tail-latency]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
also: [system-design-L3-07-observability-slos]
```

### Stem

A teammate's PR instruments the new upload API by exporting the mean latency
of each minute. What do you ask for instead before it merges?

Constraints: alerts and dashboards run on metrics scraped every 15 s; 400
uploads per second; the team wants p50 and p99 later.

### Options

- A) A histogram of request counts in exponentially spaced latency buckets
- B) The mean latency per minute, plus the request count, so panels can weight the mean
- C) The maximum latency seen in each minute, exported alongside the mean
- D) A log line per request with its latency, queried when a dashboard loads

### Answer

A

### Why

The book's advice for telling a slow average from a slow tail is to "collect
request counts bucketed by latencies (suitable for rendering a histogram),
rather than actual latencies", with bucket boundaries spread roughly
exponentially. Any percentile can then be read from the same counts, which a
mean can never give back.

### Tradeoffs

- A) fits — accept: a dozen bucket series per endpoint instead of one. Bucketed counts give p50, p99 and the tail from the same data.
- B) breaks at a slow tail — the book's example: a 100 ms mean at 1,000 requests per second is compatible with 1% of requests taking 5 seconds.
- C) breaks at a single outlier — one 30-second upload sets the maximum for the minute, so the panel cannot tell one slow request from a slow tail.
- D) wins when you need per-request detail such as the user or file id — the workbook keeps logs for root cause; alerts and dashboards need near-real-time metrics.

## sre-L1-02-golden-signals-q05

```yaml
id: sre-L1-02-golden-signals-q05
format: cloze-config
difficulty: 2
tags: [saturation, predict-linear, disk-full]
source: https://prometheus.io/docs/prometheus/latest/querying/functions/
last-verified: 2026-09-28
status: verified
```

### Stem

Your on-call wants a page when the database's data volume will run out of
space within four hours, judged from the last six hours of growth. Fill in the
prediction horizon.

Constraints: Prometheus 3.x; `predict_linear` takes its horizon in seconds;
the page must lead a full disk by four hours.

### Config

```yaml
groups:
  - name: saturation
    rules:
      - alert: DataDiskFullWithin4h
        expr: predict_linear(node_filesystem_avail_bytes{mountpoint="/data"}[6h], ____) < 0
        labels:
          severity: page
        annotations:
          summary: "/data on {{ $labels.instance }} fills within 4 hours"
```

### Answer

`14400` (accepted: `4*3600`, `4 * 3600`)

### Why

`predict_linear(v, t)` predicts the value of the series `t` seconds from now
by simple linear regression over the range vector, and needs at least two
samples in it (Prometheus docs, functions). Four hours is 4 × 3600 = 14,400
seconds, so the rule fires while free space is still positive but the trend
crosses zero within the lead time. This is the book's saturation prediction,
"It looks like your database will fill its hard drive in 4 hours", written as
a rule.

### Verified-output

```
Checking l102_q05_rules.yml
  SUCCESS: 1 rules found

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image), `promtool check rules` on the rule with `14400` filled in, then `promtool test rules` on a volume losing 200 MB per minute from 80 GB, asserting the page absent at 159 minutes and firing at 165 minutes.

## sre-L1-02-golden-signals-q06

```yaml
id: sre-L1-02-golden-signals-q06
format: debug-snippet
difficulty: 2
tags: [errors, error-ratio, dashboards]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Every evening the errors panel on the checkout dashboard doubles and the
on-call finds nothing wrong; this morning a teammate asks you to fix the
panel. What is the defect?

Constraints: evening traffic is twice daytime traffic; the SLO is defined on
the ratio of failed requests.

### Code

```
# panel "Errors", query A
sum(rate(http_requests_total{job="checkout", code=~"5.."}[5m]))
```

### Options

- A) The `5..` regex also matches the 5xx codes the gateway uses for redirects, so the count inflates at each evening peak
- B) The 5-minute window is too short and amplifies evening bursts; widen it to `[1h]` to smooth them out
- C) The panel plots errors per second, which scales with traffic; divide by total requests per second to get the ratio
- D) The query lacks `by (instance)`, so the evening scale-out adds new instances into one summed line

### Answer

C

### Why

`rate(...)` on the error counter is errors per second, an absolute number
that rises with demand even when the failing share of requests is constant.
The workbook builds SLIs as "the number of good events divided by the total
number of events", and a panel that tracks the SLO needs the same ratio:
errors per second divided by requests per second. In the rerun below the
absolute rate doubles from 0.167 to 0.333 per second when traffic doubles,
while the ratio stays at 0.01.

### Why not

- A) Redirects are 3xx; the `5..` regex matches server errors only, and a fixed code mix cannot double with traffic anyway.
- B) A longer window smooths bursts, but it still plots errors per second, which doubles with traffic over any window.
- D) Summing across instances is what a service-level panel should do; the evening instances carry the same 1% of errors as the daytime ones.

### Verified-output

```
  SUCCESS
```

promtool 3.15.0 (prom/prometheus image), `promtool test rules` with traffic at 1,000 requests per minute for 30 minutes and 2,000 per minute after, 1% of them 5xx throughout; asserts `sum(rate(errors[5m]))` at 0.1667 per second at minute 20 and 0.3333 at minute 50, and the ratio at 0.01 at both times.

## sre-L1-02-golden-signals-q07

```yaml
id: sre-L1-02-golden-signals-q07
format: predict-output
difficulty: 2
tags: [latency, mean-vs-tail, percentiles]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate argues the upload API is fine because its mean latency is 100 ms,
and you want to show what that mean is compatible with. What does the script
print?

Constraints: 1% of requests take 5,000 ms; the other 99% share one average.

### Code

```python
mean_ms, tail_share, tail_ms = 100, 0.01, 5000
rest = (mean_ms - tail_share * tail_ms) / (1 - tail_share)
print(f"the other 99% average {rest:.1f} ms")
```

### Options

- A) `the other 99% average 95.0 ms`
- B) `the other 99% average 50.5 ms`
- C) `the other 99% average 99.0 ms`
- D) `the other 99% average 100.0 ms`

### Answer

B

### Why

The mean is a weighted sum: 0.01 × 5,000 ms already contributes 50 ms, so the
remaining 99% must average (100 − 50) / 0.99 ≈ 50.5 ms. The book's footnote
states the same arithmetic: "If 1% of your requests are 50x the average, it
means that the rest of your requests are about twice as fast as the average",
which is why it prefers histograms and percentiles to a mean.

### Why not

- A) Subtracts the tail's 5 ms as if the tail were 1% of 500 ms, not 5,000 ms.
- C) Treats the tail as contributing 1 ms, one percent of the mean, instead of one percent of 5,000 ms.
- D) Assumes the tail is already averaged away; a mean is dragged by every request in it.

### Verified-output

```
the other 99% average 50.5 ms
```

Python 3.12 (darwin/arm64); checked a second way as (100 × 100 − 1 × 5000) / 99 = 50.505.

## sre-L1-02-golden-signals-q08

```yaml
id: sre-L1-02-golden-signals-q08
format: order-steps
difficulty: 2
tags: [saturation, leading-indicators, retries]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

Your API's database connection pool is filling during a sale; order the
golden-signal changes you expect to see, first to last.

Constraints: 50-connection pool; clients time out at 2 s and retry once.

### Steps

- A) p99 latency rises as requests wait for a free connection
- B) Pool utilization approaches its 50-connection limit
- C) Clients hit their 2 s deadline and the error ratio rises
- D) Retries add to the request rate

### Answer

B, A, C, D

### Why

Saturation comes first: the pool nears its limit and requests start to queue.
The book notes that "latency increases are often a leading indicator of
saturation", so p99 moves next, before anything fails. Errors appear only
once the queueing delay crosses the client deadline, and each failed call
then produces a retry, so traffic rises last; Appendix B warns that retries
can amplify low error rates into higher traffic.

## sre-L1-02-golden-signals-q09

```yaml
id: sre-L1-02-golden-signals-q09
format: mcq
difficulty: 2
tags: [white-box, black-box, masked-failures]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

Users report the profile page "sometimes takes forever", while your black-box
probes have passed 100% all week. Which monitoring change catches what the
probes miss?

Constraints: the page's backend client retries a failed call up to 3 times
with 20 ms between attempts; probe latency varies between 200 and 400 ms;
probes run once a minute.

### Options

- A) Run the black-box probe every 10 s instead of once a minute
- B) Add probes from three more regions to cover more network paths
- C) Page when the probe's own latency doubles within a minute
- D) Export a white-box counter of retried backend calls

### Answer

D

### Why

Black-box monitoring tests externally visible behaviour, and a probe whose
backend call succeeds on the second attempt sees success. The book assigns
"failures masked by retries" to white-box monitoring, which "depends on the
ability to inspect the innards of the system"; a retry counter is exactly
that instrumentation.

### Tradeoffs

- A) breaks at the retry — each probe still succeeds on its second attempt, so probing more often passes more often.
- B) breaks at the same mask — a probe from Frankfurt retries as well as one from Virginia.
- C) wins when the retry delay is a large share of the probe's latency — here 20 ms retries sit inside the probe's normal 200 to 400 ms spread.
- D) fits — accept: instrumenting the client library and one more series per endpoint. White-box monitoring is what the book names for failures masked by retries.

## sre-L1-02-golden-signals-q10

```yaml
id: sre-L1-02-golden-signals-q10
format: what-breaks
difficulty: 2
tags: [monitoring-simplicity, alert-pruning, dashboards]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

Your platform's monitoring has grown to 300 alert rules and 40 dashboards,
and last week's real page was missed among nine others. Which cleanup do you
run first?

Constraints: 3 SREs; every paging rule already links a runbook; 210 rules
have not fired in a year; 60 metrics feed no dashboard or alert.

### Scenario

A new on-call opens the service's dashboards during a page and cannot find
the SLI among the 40 boards.

### Options

- A) Add an anomaly-detection layer that learns thresholds and suppresses rules
- B) Require every rule to link a runbook before it is allowed to page
- C) Remove rules that have not fired in a year and metrics nothing uses
- D) Build a search index over dashboards and rule names for on-calls

### Answer

C

### Why

The book's simplicity guidelines say alerting configuration "that is rarely
exercised (e.g., less than once a quarter for some SRE teams) should be up for
removal" and signals "not exposed in any prebaked dashboard nor used by any
alert, are candidates for removal". A monitoring system that nobody can hold
in their head becomes fragile and hides the rules that matter.

### Tradeoffs

- A) breaks at the book's simplicity rule — a learned threshold is a "magic" system nobody on the team can explain during a page.
- B) wins when pages fail for lack of instructions — here every paging rule already links a runbook, and the problem is volume.
- C) fits — accept: a rule that fires once every few years may go with the cleanup. Rarely exercised rules and unexposed signals are the book's removal candidates.
- D) wins when the catalogue is already lean and the gap is discovery — here 210 rules are dead weight that search would keep serving up.

## sre-L1-02-golden-signals-q11

```yaml
id: sre-L1-02-golden-signals-q11
format: mcq
difficulty: 2
tags: [black-box, probe-frequency, measurement-resolution]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

You are setting the frequency of the black-box success probe for the billing
API's availability SLO, and a teammate proposes once a second. Which interval
do you pick?

Constraints: SLO 99.9% over 30 days, so the budget is 43.2 minutes; each probe
is a full request to the API; the probe results feed the page.

### Options

- A) Every second, so that an outage is seen within a second
- B) Every 30 to 60 seconds, so that an outage is seen within a minute
- C) Every 5 minutes, so that the probes add no load
- D) Every 15 minutes, matching the dashboard refresh

### Answer

B

### Why

Resolution should match what the target can distinguish: for a service
"targeting no more than 9 hours aggregate downtime per year (99.9% annual
uptime), probing for a 200 (success) status more than once or twice a minute
is probably unnecessarily frequent". A minute of blindness is 2.3% of the
43.2-minute monthly budget; a second buys nothing an on-call can use.

### Tradeoffs

- A) breaks at cost — 60 times the probe traffic and stored samples to see the same 43-minute-scale outages a minute sooner, which the book calls unnecessarily frequent.
- B) fits — accept: up to a minute of an outage passes before the first failed probe. For a 99.9% target the book puts the useful rate at once or twice a minute.
- C) wins when the SLO is 99% and the budget is 7.2 hours — here a 5-minute blind spot is 12% of the monthly budget.
- D) breaks at a 14-minute outage — a third of the budget can pass unseen between two probes.

## sre-L1-02-golden-signals-q12

```yaml
id: sre-L1-02-golden-signals-q12
format: mcq
difficulty: 2
tags: [traffic, anomaly-rules, silent-failure]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

A bad config push made the edge drop 40% of requests to the payments API for
25 minutes, and the on-call learned it from support. Which page would have
caught it?

Constraints: dropped requests never reach the API; the API's error ratio,
latency and CPU stayed normal; CPU sits between 15% and 35% across a day;
traffic is stable week over week.

### Options

- A) Page when the API's 5xx ratio exceeds 1% of requests over 5 minutes
- B) Page when the API's p99 latency exceeds 500 ms over 5 minutes
- C) Page when request rate falls 40% below the same hour last week
- D) Page when the fleet's CPU utilization drops by 40% in an hour

### Answer

C

### Why

Traffic is the one golden signal that can fall silently: a request dropped
upstream is neither an error nor slow at the API. The book, which otherwise
avoids "magic" rules, keeps "rules that detect unexpected changes in end-user
request rates" as its counterexample, because they give "a very quick
detection of a very simple, specific, severe anomaly".

### Tradeoffs

- A) breaks at the edge — a request that never arrives is neither an error nor a success in the API's ratio.
- B) breaks at the same silence — the requests that did arrive were served at normal latency.
- C) fits — accept: a rule tied to last week's shape, which also flags real demand drops such as a holiday. It is the book's one endorsed anomaly rule.
- D) wins when the fleet runs near its utilization target, where load and CPU move together — here a 40% drop from 20% CPU lands inside the day's 15 to 35% swing.
