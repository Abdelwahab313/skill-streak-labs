---
lesson: sre-L3-04-dashboards-and-traces
title: Dashboards, logs & traces in an incident
skill: sre
track: alerting-observability
level: L3
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for PromQL items; OpenTelemetry concepts as of docs opened 2026-09-28; practice facts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L3-04-dashboards-and-traces-q01

```yaml
id: sre-L3-04-dashboards-and-traces-q01
format: mcq
difficulty: 3
tags: [intended-changes, dashboard-drilldown, what-touched-it-last]
source: https://sre.google/workbook/monitoring/
last-verified: 2026-09-28
status: verified
```

### Stem

The 03:10 page is the checkout latency SLO burning at 14×; the SLI panel at
the top of the dashboard confirms p99 went from 300 ms to 2.1 s at 02:52.
Which panel do you open next?

Constraints: the dashboard has 28 panels; the service has 6 dependencies;
the last deploy you know of was yesterday at 16:00; you are alone on call.

### Options

- A) The per-dependency latency panels, to find which of the six backends slowed down at 02:52 and by how much
- B) The intended-changes panel: binary version, flags and dynamic config version
- C) The saturation panels: CPU, memory, thread pools and queue depth on the checkout instances
- D) The request-mix panel, to see whether a new client or request type appeared at 02:52

### Answer

B

### Why

The workbook's first move when diagnosing an SLO-based alert is to go from
the alerting metrics to what changed: "Recent intended changes to your
service might be at fault. Add monitoring that informs you of any changes in
production", monitoring the binary version, the command-line flags and the
version of dynamic configuration. The SRE book's troubleshooting chapter says
why: systems have inertia, so what touched it last is the productive place to
start. A step change at 02:52 with a known deploy at 16:00 is exactly a
question about an unknown push.

### Tradeoffs

- A) wins when the change panel shows nothing moved — dependencies are the workbook's next panel; opened first, six lines of correlated latency cannot say who slowed whom.
- B) fits — accept: only changes that are exported as metrics show up, so a push made outside the tracked paths is invisible here.
- C) wins when latency rose with traffic — a step at a fixed minute with no traffic change is a change signature, and saturation gauges show the effect, not the cause.
- D) wins when the step coincides with a launch or a partner's traffic — here nothing in the stem suggests demand moved, and it is one of 28 panels to check after the change panel.

## sre-L3-04-dashboards-and-traces-q02

```yaml
id: sre-L3-04-dashboards-and-traces-q02
format: debug-snippet
difficulty: 4
tags: [histogram-quantile, aggregation, tail-latency]
source: https://prometheus.io/docs/prometheus/latest/querying/functions/
last-verified: 2026-09-28
status: verified
also: [system-design-L3-07-observability-slos]
```

### Stem

The dashboard's p99 panel reads 1.47 s while the latency SLO alert, which
uses the recording rule below it, says 2.6 s, and users on one instance
report multi-second hangs. What is the defect in the panel query?

### Code

```promql
# dashboard panel "checkout p99"
avg by (job) (
  histogram_quantile(0.99, rate(http_request_duration_seconds_bucket{job="checkout"}[5m]))
)

# recording rule behind the SLO alert
histogram_quantile(0.99, sum by (job, le) (rate(http_request_duration_seconds_bucket{job="checkout"}[5m])))
```

### Options

- A) The panel computes one p99 per instance and averages the quantiles; sum the bucket rates by `le` first, then take the quantile
- B) The panel's 5-minute window is too short to hold enough slow requests; widen it to `[30m]` so the tail is sampled on every instance
- C) The `by (job)` in the panel drops the `le` label before `histogram_quantile` runs, so it falls back to bucket midpoints
- D) The panel is right and the rule is wrong: summing buckets across instances double-counts requests that were retried on a second instance

### Answer

A

### Why

The Prometheus docs compute the quantile "for each label combination", and
say that to aggregate you use `sum()` around `rate()` with `le` in the `by`
clause, because "the le label is required by histogram_quantile()". Averaging
per-instance p99s is a different number: with two fast instances at 99 ms and
one whose slowest 5% sit in the 1–5 s bucket, the fleet p99 is 2.6 s, the
per-instance values are 0.099, 0.099 and 4.2, and their mean is 1.466. The
mean hides which instance carries the tail and understates the fleet.

### Why not

- B) The window sets how far back the rate looks, not how the quantiles are combined; a 30-minute window still averages three per-instance quantiles.
- C) `by (job)` is on the outer `avg`, after each quantile has already been computed with its `le` buckets intact; the loss is in averaging, not in a missing label.
- D) A request is observed once, on the instance that served it; summing bucket counters across instances counts each observation once, and retries are new observations wherever they land.

### Verified-output

```
Checking rules.yml
  SUCCESS: 3 rules found

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image, linux/arm64); `promtool test rules` with instances a and b at 1,000 requests a minute all under 100 ms and instance c with 50 of its 1,000 in the 1–5 s bucket: the summed-buckets p99 evaluates to 2.5999999999999845, the per-instance quantiles to 0.099, 0.099 and 4.2, and their average to 1.4659999999999997; the same values were derived by hand from the bucket counts.

## sre-L3-04-dashboards-and-traces-q03

```yaml
id: sre-L3-04-dashboards-and-traces-q03
format: cloze-config
difficulty: 3
tags: [histogram-quantile, recording-rules, le-label]
source: https://prometheus.io/docs/prometheus/latest/querying/functions/
last-verified: 2026-09-28
status: verified
```

### Stem

You are replacing the averaged panel from the previous item with a recording
rule that gives one fleet-wide p99 per job. Fill in the label that the
aggregation must keep.

Constraints: `http_request_duration_seconds` is a classic histogram; the
rule must emit one series per `job`; Prometheus 3.x.

### Config

```yaml
groups:
  - name: latency
    rules:
      - record: job:http_request_duration_seconds:p99
        expr: |
          histogram_quantile(0.99, sum by (job, ____) (rate(http_request_duration_seconds_bucket{job="checkout"}[5m])))
```

### Answer

`le`

### Why

`histogram_quantile` reads the bucket upper bound from the `le` label of each
float sample, so an aggregation that drops `le` leaves it nothing to
interpolate over; the Prometheus docs' example for a per-job quantile is
`sum by (job, le)`. Keeping `job` gives one series per job; keeping `le`
keeps the buckets, and every other label, `instance` included, is summed
away so the tail on one instance counts in the fleet's quantile.

### Verified-output

```
Checking rules.yml
  SUCCESS: 3 rules found
```

promtool 3.15.0 (prom/prometheus image, linux/arm64); the checked group holds this rule with `le` filled in.

## sre-L3-04-dashboards-and-traces-q04

```yaml
id: sre-L3-04-dashboards-and-traces-q04
format: mcq
difficulty: 3
tags: [metrics-vs-logs, alerting, counters]
source: https://sre.google/workbook/monitoring/
last-verified: 2026-09-28
status: verified
```

### Stem

Finance wants to be paged if even one refund is ever issued for more than
the original charge; the check already runs in the refund handler and writes
a log line when it trips. How do you wire the page?

Constraints: alerts today are all Prometheus rules on metrics; logs are
searchable with a 2-minute ingest delay; the handler runs on 40 instances;
the event is expected a few times a year.

### Options

- A) Add a log-based alert on the "refund exceeds charge" line, since a single-event condition belongs to logs, not metrics
- B) Have the handler send the page directly through the paging API when the check trips, bypassing the alerting pipeline
- C) Increment a counter metric in the handler when the check trips, and alert on `increase(...) > 0` like every other rule
- D) Add a nightly job that scans the day's refunds against charges and pages if it finds any, so the check is exhaustive

### Answer

C

### Why

The workbook addresses this case directly: when you need to be notified of
"even a single exceptional event", it still recommends metrics-based
alerting, "increment a counter metric when a particular event happens, and
configure an alert based on that metric's value", because "this strategy
keeps all alert configuration in one place". The log line stays as the
record of which refund it was; the counter is what pages.

### Tradeoffs

- A) wins when the condition cannot be computed where the event happens, only from log content after the fact — here the handler already knows, and a second alerting path means a second place rules live.
- B) breaks at the paging API's next outage or credential rotation — 40 instances each hold a paging integration, with no routing, silencing or dedup in front of them.
- C) fits — accept: a counter that stays at zero for months, and an alert whose only test is a synthetic series until the real event.
- D) wins when refunds and charges are reconciled only in a nightly batch — here the check runs inline, and a page the next morning is not "paged if it ever happens".

## sre-L3-04-dashboards-and-traces-q05

```yaml
id: sre-L3-04-dashboards-and-traces-q05
format: mcq
difficulty: 4
tags: [cardinality, logs, incident-tooling]
source: https://sre.google/workbook/monitoring/
last-verified: 2026-09-28
status: verified
```

### Stem

During incidents your team spends 10 to 15 minutes writing the log query
that lists which customers got errors, and a developer proposes adding
`customer_id` as a label on the request metrics so the dashboard can show
it. What do you build?

Constraints: 3 million customers; support needs the exact list of affected
customers after every incident; traces are sampled at 1%; the alert emails
can carry commands.

### Options

- A) Keep customer ids in the logs, script the query once, and link the script from the alert
- B) Add `customer_id` as a metric label, so the dashboard breaks errors down per customer without any log query
- C) Add `customer_id` as a span attribute and answer the question from the trace backend, which is already indexed
- D) Add a metric label for the 200 largest customers only, and keep an ad hoc log query for the long tail of smaller accounts

### Answer

A

### Why

This is the workbook's "keep logs as the data source" example: the entity id
"could take on millions of different values, so it would not be practical as
a metric label", and the team's answer was a script for the one-off log
query, documented in the alert emails so it could be pasted into a terminal.
Logs also give the complete list; the workbook notes logs "will nearly always
produce more accurate data than metrics" when reporting is not time-critical.

### Tradeoffs

- A) fits — accept: the answer arrives with the logs' 2-minute delay and a copy-paste, not on a panel.
- B) breaks at the first scrape — 3 million values on a request metric is millions of series per instance, the cardinality the workbook rules out.
- C) wins when a representative sample of affected customers is enough — 1% sampling drops 99% of them, and support needs every one.
- D) wins when only the largest accounts matter to support — here the exact list is required, so the long tail still needs the log query this option was meant to remove.

## sre-L3-04-dashboards-and-traces-q06

```yaml
id: sre-L3-04-dashboards-and-traces-q06
format: what-breaks
difficulty: 4
tags: [data-freshness, feedback-delay, incident-decisions]
source: https://sre.google/workbook/monitoring/
last-verified: 2026-09-28
status: verified
```

### Stem

Your metrics pipeline shows data about five minutes late; during an incident
the on-call rolls back at 03:20, sees no change on the error panel at 03:23,
concludes the rollback did nothing and starts a second mitigation. Pick the
change to the runbook.

Constraints: instances expose `/metrics` directly and access logs stream
with a few seconds' delay; the pipeline delay cannot be reduced this quarter;
one on-call.

### Scenario

At 03:26 the panel shows the rollback had cleared the errors at 03:21; the
second mitigation, a cache flush, is now causing its own latency spike.

### Options

- A) After any mitigation, wait at least ten minutes before reading the error panel, then decide the next step
- B) Apply the next mitigation only if the error panel is still red after a second check two minutes after the first
- C) Run the two mitigations together in future, since either might be the one that works and the panel lags anyway
- D) After a mitigation, verify from a fresh source such as an instance's `/metrics` or the live access logs

### Answer

D

### Why

The workbook warns about exactly this: "if the time between cause (taking an
action) and effect (seeing that action reflected in your monitoring) is too
long, you might assume a change had no effect or deduce a false correlation
between cause and effect. Data more than four to five minutes stale might
significantly impact how quickly you can respond to an incident." The fresh
sources exist; the runbook must say to use them for the verify step.

### Tradeoffs

- A) wins when no fresher source exists — here it does, and ten idle minutes per mitigation is ten more minutes of outage each time.
- B) breaks at 03:22 — two minutes later the panel is still two minutes into a five-minute lag, so the second check gives the same wrong answer.
- C) wins when both mitigations are independent, reversible and cheap — with two changes in flight neither can be credited or blamed, and the cache flush here shows a stacked mitigation can be the next incident.
- D) fits — accept: the on-call reads raw endpoints or logs during incidents, which is slower and noisier than a panel and needs a documented command.

## sre-L3-04-dashboards-and-traces-q07

```yaml
id: sre-L3-04-dashboards-and-traces-q07
format: debug-snippet
difficulty: 4
tags: [traces, client-server-spans, network-latency]
source: https://opentelemetry.io/docs/concepts/signals/traces/
last-verified: 2026-09-28
status: verified
```

### Stem

Checkout p99 is 2.1 s and the inventory team says its dashboards are green.
The trace below is typical of the slow requests. Where is the time going?

### Code

```
trace 7f3a…  POST /checkout  total 2,114 ms
├─ checkout   SERVER   POST /checkout                 0 ms ─────── 2,114 ms
│  ├─ checkout   INTERNAL  validate_cart               2 ms ─ 9 ms
│  ├─ checkout   CLIENT    GET inventory/reserve      12 ms ─────── 2,061 ms
│  │  └─ inventory  SERVER  GET /reserve           2,018 ms ─ 2,057 ms   (39 ms)
│  ├─ checkout   CLIENT    POST payments/auth      2,063 ms ─ 2,101 ms
│  │  └─ payments   SERVER  POST /auth             2,066 ms ─ 2,099 ms   (33 ms)
│  └─ checkout   INTERNAL  write_order            2,102 ms ─ 2,113 ms
```

### Options

- A) The inventory handler is slow; its own dashboards average the 39 ms of work with faster requests and hide the tail from the team
- B) The 2 s sits between the client span's start and the server span's start, so it is spent before inventory's code runs
- C) The checkout service serializes its two backend calls; running the inventory and payments calls in parallel removes the 2 s
- D) The trace clock is skewed between checkout and inventory hosts, so the server span appears late and the request was fast

### Answer

B

### Why

A client span "represents a synchronous outgoing remote call" and its child
is usually the server span on the other side (OpenTelemetry traces concepts).
Here the client span opens at 12 ms and the server span at 2,018 ms; the
inventory handler itself takes 39 ms. The SRE book's monitoring chapter makes
the same distinction: you need "both how fast the web server perceives the
database to be, and how fast the database believes itself to be. Otherwise,
you can't distinguish an actually slow database server from a network
problem". Inventory's green dashboard measures the 39 ms; the 2 s is in the
hop.

### Why not

- A) The server span bounds the handler's work at 39 ms; a slow handler would show a long server span, not a long gap before it.
- C) The payments call takes 38 ms; parallelizing saves at most that, and the 2 s gap is inside the inventory call, not between the two calls.
- D) Clock skew would also shift the server span's end; here the server span ends 4 ms before the client span does, which is consistent, and the payments pair shows the same clocks agree.

## sre-L3-04-dashboards-and-traces-q08

```yaml
id: sre-L3-04-dashboards-and-traces-q08
format: mcq
difficulty: 3
tags: [trace-sampling, tail-sampling, error-traces]
source: https://opentelemetry.io/docs/concepts/sampling/
last-verified: 2026-09-28
status: verified
```

### Stem

Your API emits 40,000 traces a second and the trace backend's budget covers
1% of them; incidents are mostly about a 0.05% error rate whose traces are
almost never in the sample. Which sampling do you set up?

Constraints: an OpenTelemetry Collector already sits in the pipeline; errors
and latency over 1 s are the conditions you care about; a stateful collector
tier can be run.

### Options

- A) Keep head sampling at 1% but raise it to 10% during incidents, so error traces become likely enough to find
- B) Tail sampling in the collector: keep every trace with an error or over 1 s, plus 1% of the rest
- C) Head sampling at 1% in the SDK, with the sampling decision made from the request path so error-prone routes get 100%
- D) Head sampling at 100% into a short-retention tier, with a nightly job that copies error traces to long-term storage

### Answer

B

### Why

The OpenTelemetry sampling docs state the limit of head sampling: the
decision is made "as early as possible" without "inspecting the trace as a
whole", so "it is not possible to ensure that all traces with an error within
them are sampled with head sampling alone". Tail sampling decides after
seeing the spans, and its listed uses are "always sampling traces that
contain an error" and "sampling traces based on overall latency". The cost
the docs name, a stateful tier that stores traces until the decision, is what
the constraints allow.

### Tradeoffs

- A) breaks at the incident's timing — the traces you need are from before anyone raised the rate, and at 10% an error still has a 90% chance of being dropped.
- B) fits — accept: a stateful collector tier that buffers 40,000 traces a second until each is complete, and a rule set to maintain.
- C) wins when errors cluster on known routes — a head decision cannot see the status code, so a 0.05% error on a common route is still sampled at 1%.
- D) wins when the backend can ingest 40,000 traces a second — the constraint says it covers 400, so this is the option the budget excludes.

## sre-L3-04-dashboards-and-traces-q09

```yaml
id: sre-L3-04-dashboards-and-traces-q09
format: mcq
difficulty: 3
tags: [white-box, black-box, retries]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

The prober that pages on checkout has been green all week, yet support has
40 tickets about slow checkouts; the mobile SDK retries a failed call up to
three times before it reports an error. What do you add?

Constraints: the prober calls the API once a minute from one region; the API
exports request metrics; the SDK reports only its final outcome to the app's
analytics.

### Options

- A) A white-box metric of failures at the API labeled by attempt number, with a dashboard and a ticket-level alert
- B) A second prober in each region calling checkout every 15 seconds, so regional or intermittent failures are caught
- C) A prober that retries three times like the SDK, so the black-box view matches what users see on their screens
- D) A latency SLO alert on the prober's own timings, since slow checkouts show up as slow probes from the same region

### Answer

A

### Why

The SRE book's split is that black-box monitoring is symptom-oriented and
sees active problems as a user would, while "white-box monitoring therefore
allows detection of imminent problems, failures masked by retries, and so
forth". One probe a minute that succeeds within its own single attempt cannot
see a 30% first-attempt failure rate that three SDK retries turn into a slow
success; the API's own attempt counters can.

### Tradeoffs

- A) fits — accept: an attempt label on the request metric and a new dashboard, and a ticket rather than a page, since users still complete their checkouts.
- B) wins when the failures are regional or shorter than a minute — more probes of the same shape still succeed on their first try and miss what retries hide.
- C) breaks at its own success — a retrying prober succeeds exactly as the SDK does, and reports green for the same reason.
- D) wins when the probe itself is slow — here each probe's single attempt succeeds fast; the slowness users feel is three attempts long.

## sre-L3-04-dashboards-and-traces-q10

```yaml
id: sre-L3-04-dashboards-and-traces-q10
format: order-steps
difficulty: 3
tags: [drilldown, metrics-logs-traces, examine]
source: https://sre.google/workbook/monitoring/
last-verified: 2026-09-28
status: verified
```

### Stem

Your runbook's "examine" section for a latency page walks from the widest
view to the narrowest. Order its steps.

Constraints: the service has SLI panels, dependency panels, 1% trace sampling
and structured logs with a request id.

### Steps

- A) Open a sampled trace of one slow request and find the span where the time is spent
- B) Confirm the breach on the SLI panel and note when it started
- C) Query the logs of the slow component by that request id for the error or the slow query
- D) Check the dependency panels for the backend whose client-side latency rose at that time

### Answer

B, D, A, C

### Why

The workbook's order is built into its tooling: SLI metrics are "the first
metrics you want to check when SLO-based alerts trigger", the dashboards
then move to dependencies and changes to say why, and "we tend to use logs
to find the root cause of an issue, as the information we need is often not
available as a metric". A trace sits between them: it picks the one hop that
the dependency panel implicated, and gives the request id the log query
needs; the SRE book notes a request id carried through the RPC span "reduces
the need to figure out which log entry on an upstream component matches" a
downstream one.

## sre-L3-04-dashboards-and-traces-q11

```yaml
id: sre-L3-04-dashboards-and-traces-q11
format: what-breaks
difficulty: 4
tags: [measurement-resolution, tail-latency, cpu-spikes]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

Every few minutes checkout p99 jumps to 3 s for 2 to 4 seconds, and the CPU
panel, which shows 1-minute averages at 40%, gives the on-call nothing to
correlate with. Pick the change to CPU collection.

Constraints: 200 instances; the metrics pipeline stores one sample per
minute per series and cannot store more; instances can pre-aggregate before
export; routine 100 ms GC pauses hit 100% CPU several times a minute on every
instance and cause no user impact.

### Scenario

The on-call spends an hour ruling CPU out on the strength of the flat 40%
line, then a profiler run catches a 3-second GC pause at 100% CPU.

### Options

- A) Scrape CPU every second and store it, so the 3-second spikes appear as their own samples on the panel
- B) Keep the 1-minute average and add a 1-minute maximum series per instance, so spikes show up as a second line
- C) Sample CPU each second on the instance into 5% utilization buckets, exported once a minute as a histogram
- D) Drop the CPU panel from the on-call dashboard and rely on the profiler, since averaged host metrics mislead

### Answer

C

### Why

The SRE book: "Observing CPU load over the time span of a minute won't reveal
even quite long-lived spikes that drive high tail latencies", and per-second
collection "may be very expensive to collect, store, and analyze". Its answer
is internal sampling: record utilization each second, "using buckets of 5%
granularity, increment the appropriate CPU utilization bucket each second",
and aggregate every minute, which "allows you to observe brief CPU hotspots
without incurring very high cost". A minute with three seconds at 95–100% is
visible in that histogram and invisible in the mean.

### Tradeoffs

- A) breaks at the pipeline — 60 samples a minute for 200 instances against a store that holds one, so the change cannot ship this way.
- B) wins when any spike to 100% is itself unusual — here routine 100 ms GC pauses put every instance's 1-minute maximum at 100% all day, so the harmless blips and the 3 s pause draw the same flat line.
- C) fits — accept: 20 series per instance instead of one, and a panel that needs a heatmap rather than a line to read.
- D) wins when a profiler runs continuously — here it was a one-off run an hour in, and the dashboard's job is to point to it sooner.

## sre-L3-04-dashboards-and-traces-q12

```yaml
id: sre-L3-04-dashboards-and-traces-q12
format: predict-output
difficulty: 4
tags: [histogram-quantile, interpolation, bucket-boundaries]
source: https://prometheus.io/docs/prometheus/latest/querying/functions/
last-verified: 2026-09-28
status: verified
trap: true
```

### Stem

A developer disputes the dashboard: "p95 says 211 ms, but our histogram has
no 211 ms bucket, so the number is invented." Over the last 5 minutes one
instance recorded the bucket counts below. What does the rule print for p95?

Constraints: classic histogram; rate over a window in which the counts below
are the whole increase; Prometheus 3.x.

### Code

```
http_request_duration_seconds_bucket{le="0.1"}    900
http_request_duration_seconds_bucket{le="0.3"}    990
http_request_duration_seconds_bucket{le="1"}     1000
http_request_duration_seconds_bucket{le="+Inf"}  1000

# rule
histogram_quantile(0.95, sum by (job, le) (rate(http_request_duration_seconds_bucket[5m])))
```

### Options

- A) `0.3`, the upper bound of the bucket the 95th observation falls in
- B) `0.2111`, linear interpolation to the 950th observation inside the 0.1–0.3 bucket
- C) `0.1`, the upper bound of the last bucket that holds fewer than 95% of observations
- D) `0.2`, the midpoint of the 0.1–0.3 bucket, since the bucket's distribution is unknown

### Answer

B

### Why

The docs: when the quantile "does not coincide with a bucket boundary, the
histogram_quantile() function interpolates the quantile value within the
bucket the quantile value falls into", assuming "a uniform distribution of
observations within the bucket". The 950th of 1,000 observations is the 50th
of the 90 in the 0.1–0.3 bucket, 5/9 of the way through, so 0.1 + 0.2 × 5/9
= 0.2111. The number is an estimate, and its error is bounded by the bucket
width, which is the argument to make to the developer.

### Why not

- A) The upper bound is returned only for a quantile in the highest bucket, and then it is the second-highest bucket's bound.
- C) Reading the lower boundary is the other way to skip interpolation; the docs interpolate in both directions from the rank.
- D) A midpoint would be the answer for any rank inside the bucket; interpolation uses the rank's position, 5/9, not 1/2.

### Verified-output

```
Checking rules.yml
  SUCCESS: 3 rules found

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image, linux/arm64); `promtool test rules` with the four bucket series above growing by those counts per minute evaluates the p95 rule to 0.21111111111111117; 0.1 + 0.2 × 50/90 was computed separately in Python as 0.2111111111111111.
