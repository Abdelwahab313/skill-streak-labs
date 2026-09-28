---
lesson: sre-L4-03-progressive-delivery-automation
title: Automated progressive delivery
skill: sre
track: release-safety
level: L4
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items, Python 3 for models; Argo Rollouts and Flagger fields from their stable docs on 2026-09-28; concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L4-03-progressive-delivery-automation-q01

```yaml
id: sre-L4-03-progressive-delivery-automation-q01
format: predict-output
difficulty: 4
tags: [canary-metrics, tail-latency, averages]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-28
status: verified
trap: true
```

### Stem

Your canary gate compares mean latency between canary and control and
passed a release that users now report as "sometimes hangs". This model
replays the two populations; what does it print for the canary?

Constraints: 20,000 control and 1,000 canary requests; a typical request
takes about 120 ms; the release makes 1.5% of canary requests hit a 2 s
timeout, against 0.1% in control.

### Code

```python
import random, statistics
random.seed(7)
def sample(n, slow_share):
    xs = [random.gauss(120, 15) for _ in range(n)]           # typical request, ms
    slow = int(n * slow_share)
    for i in range(slow):
        xs[i] = 2000 + random.gauss(0, 50)                    # requests that hit a 2 s timeout
    return xs
def p(xs, q):
    xs = sorted(xs); return xs[int(q * (len(xs) - 1))]
control = sample(20000, 0.001)
canary = sample(1000, 0.015)
for name, xs in (("control", control), ("canary", canary)):
    print(f"{name:<8} n={len(xs):>5} mean={statistics.mean(xs):6.1f}ms p50={p(xs,0.5):6.1f} p99={p(xs,0.99):7.1f}")
```

### Options

- A) mean about 149 ms, p50 about 120 ms, p99 about 155 ms: the tail is hidden inside the mean
- B) mean about 122 ms, p50 about 120 ms, p99 about 155 ms: 15 slow requests cannot move any statistic of a thousand
- C) mean about 400 ms, p50 about 150 ms, p99 about 2,019 ms: the timeouts drag every statistic up
- D) mean about 149 ms, p50 about 120 ms, p99 about 2,019 ms: only the tail percentile shows the regression

### Answer

D

### Why

Fifteen 2 s requests among 1,000 add about 28 ms to the mean, which a gate
tolerant of 25% drift passes, while the 99th percentile jumps from 155 ms
to over 2 s because 1.5% of requests now sit above it. The SRE book's rule
for SLIs is to treat metrics as distributions: "a simple average can obscure
these tail latencies", and the workbook's canary chapter says to start from
SLIs, which for latency are threshold ratios, not means.

### Why not

- A) The p99 is the one statistic that a 1.5% tail cannot hide; the mean is the one that hides it.
- B) Fifteen requests at 2 s are 30 s of latency spread over 1,000 requests, so the mean moves by about 30 ms.
- C) Overstates the shift: the median is untouched, because 98.5% of requests are still typical.

### Verified-output

```
control  n=20000 mean= 122.0ms p50= 120.1 p99=  155.5
canary   n= 1000 mean= 148.7ms p50= 120.5 p99= 2019.0
```

Python 3.13.11 (darwin/arm64); the canary mean was cross-checked as 0.985 × 120 + 0.015 × 2,000 = 148.2 ms.

## sre-L4-03-progressive-delivery-automation-q02

```yaml
id: sre-L4-03-progressive-delivery-automation-q02
format: cloze-config
difficulty: 4
tags: [flagger, rollback-time, failed-checks]
source: https://fluxcd.io/flagger/usage/deployment-strategies/
last-verified: 2026-09-28
status: verified
```

### Stem

Your Flagger canary must roll back within 5 minutes of its metrics turning
bad, while single flaky checks should not abort a release. Fill in the failed
check limit.

Constraints: analysis interval 1 minute; the docs' rollback time is the
interval times this limit; a release should survive up to four failed checks.

### Config

```yaml
apiVersion: flagger.app/v1beta1
kind: Canary
metadata:
  name: checkout
spec:
  analysis:
    interval: 1m
    threshold: ____
    maxWeight: 50
    stepWeight: 10
    metrics:
      - name: request-success-rate
        thresholdRange:
          min: 99
        interval: 1m
```

### Answer

`5`

### Why

Flagger runs the analysis every `interval`, and `threshold` is the maximum
number of failed metric checks before rollback; the docs give the rollback
time as `interval * threshold`, so 1 minute × 5 = 5 minutes, and four
failures in a row still let the release continue. Fewer would abort on a
fourth transient failure; more would leave a bad canary serving past the
5-minute limit.

## sre-L4-03-progressive-delivery-automation-q03

```yaml
id: sre-L4-03-progressive-delivery-automation-q03
format: debug-snippet
difficulty: 4
tags: [argo-rollouts, metric-window, canary-duration]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your Argo Rollouts analysis has aborted three good releases this week; each
time a shared dependency had failed briefly during the canary's first minutes
and was healthy again well before the abort. What is the defect in the
template?

Constraints: each canary step pauses for 10 minutes; the query runs against
the canary pods only; each dependency blip lasted under 3 minutes and the
abort came 8 minutes after it ended, with the canary serving cleanly.

### Code

```yaml
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: canary-success
spec:
  args:
    - name: canary-hash
  metrics:
    - name: success-rate
      interval: 60s
      count: 10
      failureLimit: 2
      successCondition: result[0] >= 0.99
      provider:
        prometheus:
          address: http://prometheus:9090
          query: |
            sum(rate(http_requests_total{status!~"5..", rollouts_pod_template_hash="{{args.canary-hash}}"}[1h]))
            /
            sum(rate(http_requests_total{rollouts_pod_template_hash="{{args.canary-hash}}"}[1h]))
```

### Options

- A) The 1h rate window is longer than the 10-minute step, so errors from before the canary drag its ratio down; use a window no longer than the step
- B) `successCondition` should compare against the control's ratio rather than the fixed 0.99, since absolute thresholds cannot see regressions
- C) `failureLimit: 2` with ten measurements is too strict for a noisy metric; raising it to 5 would let the transient dips pass
- D) `count: 10` at a 60 s interval runs the analysis for the whole step, so the last measurements see a canary that has already been scaled down to zero

### Answer

A

### Why

The workbook's timeline for this failure is an errors-per-hour metric used to
judge a 30-minute canary: the window still holds an unrelated event's
errors, so the canary is "detected as bad" though it caused none of them.
Here a 1h rate keeps the blip's errors in all ten measurements, so the
success ratio stays under 0.99 for the whole step; its rule is that metric
intervals must be the same as or shorter than the canary duration, and with
a `[5m]` window the measurements taken after the blip ages out are clean.

### Why not

- B) A control comparison is valuable, but the same 1h window on the control would carry the same old errors, and the workbook also asks for absolute SLO measures.
- C) Loosening the limit hides the stale-window problem instead of fixing it and would let a genuinely bad canary run longer.
- D) Ten one-minute measurements fit inside the 10-minute pause, and the canary pods stay up while the step is paused.

## sre-L4-03-progressive-delivery-automation-q04

```yaml
id: sre-L4-03-progressive-delivery-automation-q04
format: what-breaks
difficulty: 4
tags: [before-after-evaluation, blue-green, time-noise]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your blue/green pipeline switches all traffic to the new environment, then
compares its error ratio for 30 minutes against the 30 minutes before the
switch, and flags releases that look worse. How do you fix the evaluation?

Constraints: traffic and its mix change hour to hour; the router supports
weighted splits between blue and green; a full switch can be reversed in
under a minute.

### Scenario

A release cut over at 08:30 on Monday was judged bad and reversed twice; the
"after" window covered the start of the business day, and the error ratio was
rising in both environments.

### Options

- A) Lengthen both windows to 24 hours so that the daily traffic cycle is inside each window
- B) Keep both environments live and split traffic between them, comparing green with blue over the same minutes
- C) Compare the after window with the same 30 minutes of the previous Monday, when traffic and its mix were similar
- D) Keep the before/after windows but require three consecutive bad comparisons before reversing

### Answer

B

### Why

The workbook calls before/after evaluation a canary "in time-space" and
warns that "time is one of the biggest sources of change in observed
metrics", so a degradation may have happened in the control too. Its fix is
to use blue and green simultaneously: deploy the candidate to the standby
environment, split traffic, and compare the two populations over the same
period, which makes the comparison an A/B canary with the traffic weight as
the canary size.

### Tradeoffs

- A) breaks at the day-of-week cycle and at detection time — a Monday window compared with a Sunday window carries even more noise, and a bad release serves 100% of users for a day before the verdict.
- B) fits — accept: both environments run at once, twice the resources, and the router must hold a weighted split. The two populations see the same minutes, so time drops out of the comparison.
- C) wins when traffic is stable week to week and no weighted split exists — here it changes hour to hour, and a week-old baseline misses any change in the mix since.
- D) wins when the before/after check is a background sanity check behind a canary that has already passed — here it is the only gate, and three comparisons in a rising morning are all bad, so the release is reversed three times as reliably as once.

## sre-L4-03-progressive-delivery-automation-q05

```yaml
id: sre-L4-03-progressive-delivery-automation-q05
format: mcq
difficulty: 4
tags: [canary-metrics, false-positives, metric-selection]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your automated canary gate rejects about 30% of releases that later prove
fine, and engineers have started overriding it. Its metrics are 5xx ratio,
p95 latency, CPU usage per pod and the ratio of 4xx responses. What do you
change first?

Constraints: pods share nodes with other teams' workloads; a viral broken
link produces bursts of 404s; the team has one week for the fix.

### Options

- A) Drop CPU and the 4xx ratio from the gate and keep the 5xx ratio and latency, which map to user-visible problems
- B) Loosen every threshold by half so that a single noisy metric no longer fails the release on its own when the others pass
- C) Enlarge the canary population so that the same thresholds see less variance in every metric
- D) Add memory, restarts and queue depth as extra metrics so a single noisy signal is outvoted

### Answer

A

### Why

The workbook stack-ranks canary metrics by how well they indicate user-
perceivable problems and warns that CPU usage "may result in a flaky or noisy
canary process" that operators disable or ignore, while 4xx codes such as 404
reflect user behaviour and should be excluded and checked by black-box
probes instead. On shared nodes, CPU is not attributable to the change,
which is the other property it requires of a canary metric.

### Tradeoffs

- A) fits — accept: a CPU regression is no longer caught by the gate and needs a separate alert. The remaining metrics are SLIs, attributable to the release.
- B) breaks at the next bad release — a 5xx threshold twice as loose lets a real regression through, while shared-node CPU noise still exceeds any threshold at random.
- C) wins when the false positives come from sampling variance — here they come from metrics that move for reasons unrelated to the release, whatever the sample size.
- D) wins when the added signals are attributable SLIs the gate lacks, such as a saturation SLI for a queue-driven service — here the noise comes from two unattributable metrics, and more of the same adds more ways to fail.

## sre-L4-03-progressive-delivery-automation-q06

```yaml
id: sre-L4-03-progressive-delivery-automation-q06
format: order-steps
difficulty: 4
tags: [gradual-canary, pipeline-stages, promotion]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

You are automating the release pipeline for an API that deploys ten times a
day. Order the stages so each one only spends the risk the previous one has
justified.

Constraints: one canary at a time; metrics broken down by version; crash
and request-failure signals are clear on a small population, latency
percentiles and queue depth need a larger one.

### Steps

- A) Expand the canary population and add latency percentiles and queue depth to the evaluation
- B) Check that no other canary is in progress before starting this one
- C) Promote to the whole population, or roll back and return the canary weight to zero
- D) Deploy the candidate to a small population and route a small share of traffic to it
- E) Evaluate crashes and request failures against the control over the same interval

### Answer

B, D, E, A, C

### Why

The workbook advises one canary at a time to avoid signal contamination, and
a gradual canary whose first stage is small and judged on the clearest
signals, "application crashes, request failures, and the like", before a
larger stage adds metrics that need more traffic to read. Promotion or
rollback is the last step because every earlier stage exists to decide it
with as little error budget spent as possible.

## sre-L4-03-progressive-delivery-automation-q07

```yaml
id: sre-L4-03-progressive-delivery-automation-q07
format: cloze-config
difficulty: 4
tags: [argo-rollouts, background-analysis, starting-step]
source: https://argo-rollouts.readthedocs.io/en/stable/features/analysis/
last-verified: 2026-09-28
status: verified
```

### Stem

Your background analysis fails at 1% weight because the canary's few
requests make its error ratio jump. Fill in the step index at which the
analysis should start so it first runs once the canary receives 20% of
traffic.

Constraints: Argo Rollouts `startingStep` is a zero-based index into
`steps`, and the analysis starts when the rollout reaches that step; give the
index of the step that sets the 20% weight itself, the docs' convention, not
of the pause that follows it.

### Config

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: checkout
spec:
  strategy:
    canary:
      analysis:
        templates:
          - templateName: canary-success
        startingStep: ____
      steps:
        - setWeight: 1
        - pause: {duration: 10m}
        - setWeight: 20
        - pause: {duration: 10m}
        - setWeight: 50
        - pause: {duration: 10m}
```

### Answer

`2`

### Why

Background analysis starts when the rollout reaches the step at
`startingStep`; the Argo docs' example uses `startingStep: 2` to "delay
starting analysis run until setWeight: 40%" where that `setWeight` is the
third step. Here the third step, index 2, is `setWeight: 20`, so the first
measurement sees a 20% canary; starting at index 3 would also work only
after that step had already applied, and index 0 or 1 repeats the 1% noise.

## sre-L4-03-progressive-delivery-automation-q08

```yaml
id: sre-L4-03-progressive-delivery-automation-q08
format: mcq
difficulty: 4
tags: [canary-duration, release-velocity, signal-contamination]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team merges about 20 changes a day and wants each deployed within an
hour of merging; the current canary runs 90 minutes and the pipeline queues
releases behind it. Which pipeline shape do you adopt?

Constraints: 8 engineers; canary metrics are per-version 5xx ratio and
latency, readable within 10 minutes at 5% traffic; rollbacks are automated.

### Options

- A) Run canaries in parallel, one per merged change, each with its own 5% slice of traffic
- B) Bundle the day's merges into one release at 18:00 with a 4-hour canary
- C) Skip the canary for changes the author marks low-risk and keep 90 minutes for the rest
- D) Cut each canary to 15 minutes at 5% traffic and run them one after another

### Answer

D

### Why

The workbook ties canary duration to development velocity: "if you deploy
continuously (for example, 20 times in a day), your canary duration must be
significantly shorter", while it "strongly advise[s] running only one canary
deployment at a time" because simultaneous canaries contaminate each other's
signals and make system state hard to reason about. Twenty 15-minute
canaries fit in five serial hours with metrics that read in ten.

### Tradeoffs

- A) breaks at attribution — with several canaries live, a bad signal cannot be assigned to one change, and the workbook names the mental load of tracking overlapping states.
- B) wins when releases are weekly and bundling is the norm — here it defeats the hour-from-merge goal and makes a rollback undo a day of changes.
- C) wins when risk is classified by machine, for instance no config, dependency or schema change — here the author's own label decides, and the workbook's postmortem data puts most incidents at binary or config pushes.
- D) fits — accept: a 15-minute window misses slow-burn regressions such as memory growth, which need a separate longer background check.

## sre-L4-03-progressive-delivery-automation-q09

```yaml
id: sre-L4-03-progressive-delivery-automation-q09
format: debug-snippet
difficulty: 4
tags: [per-version-breakdown, diluted-signal, promql]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your canary gate fails releases when this recorded error ratio exceeds 2%.
A release whose canary served 20% errors passed the gate and was promoted.
What is the defect?

Constraints: the canary receives 5% of requests; the stable version served
no errors during the canary.

### Code

```yaml
      - record: job:http_errors:ratio_rate5m
        expr: |
          sum by (job) (rate(http_requests_total{job="api", status=~"5.."}[5m]))
          /
          sum by (job) (rate(http_requests_total{job="api"}[5m]))
```

### Options

- A) The 5m window is too short to accumulate enough canary errors; a 30m window would have accumulated enough to cross 2%
- B) The status regex matches only 5xx; 4xx responses from the canary should count as errors in the ratio too
- C) The gate threshold of 2% is too loose for a 5% canary; a 1% threshold would have caught the 20% error rate
- D) The ratio aggregates canary and stable together, so 20% errors on 5% of traffic show as 1%; group by version

### Answer

D

### Why

The workbook's example is the same arithmetic: a canary population of 5%
serving 20% errors produces "an overall error rate of only 1%", which may be
indistinguishable from other noise, and "monitoring that reasons well about an
entire service isn't sufficient to analyze our canary". Breaking the ratio
down by version makes the canary's own ratio visible, 20% against the
stable version's 0%.

### Why not

- A) Window length changes how fast the ratio responds, not what it converges to; the diluted ratio is 1% at any window.
- B) 4xx codes track user behaviour, and the workbook excludes them from canary evaluation; adding them adds noise, not the missing signal.
- C) Tuning the threshold to the canary share is fragile; at 1% traffic the same canary would show as 0.2%, and any threshold under that fires on noise.

### Verified-output

```
  SUCCESS
```

promtool 3.15.0 (prom/prometheus image, linux/arm64), `test rules` with a stable version at 950 successes per minute and a canary at 40 successes and 10 errors per minute: the job-level ratio asserted at 0.01 and a `sum by (job, version)` variant of the same rule asserted at 0.2 for the canary, both at minute 20.

## sre-L4-03-progressive-delivery-automation-q10

```yaml
id: sre-L4-03-progressive-delivery-automation-q10
format: what-breaks
difficulty: 5
tags: [shared-failure-domain, absolute-thresholds, control-contamination]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your canary gate compares the canary's error ratio with the control's and
passes when they are within 0.5 points; a release that corrupted entries in
the shared session cache passed, because the control started failing at the
same rate. What do you add to the gate?

Constraints: the session cache is shared between versions by design and
cannot be split per version; the service holds a 99.9% availability SLO; the
gate has 10 minutes per step.

### Scenario

Ten minutes into the canary both populations were at 4% errors; the relative
comparison read "no difference" and promoted the release to 100%.

### Options

- A) Isolate the canary with its own cache namespace so its writes cannot reach the control
- B) Lengthen the step to 30 minutes so the control's pre-canary error ratio has time to diverge
- C) Add an absolute threshold from the SLO, failing the canary when either population's error ratio exceeds 1%
- D) Compare the canary with the previous release's canary run instead of with the live control

### Answer

C

### Why

The workbook warns that imperfect isolation lets a bad canary "negatively
impact the control", so "both A and B can change in tandem" and the A/B
comparison sees nothing; its instruction is to "also use absolute measures,
such as defined SLOs, to ensure the system is operating correctly". A 4%
error ratio in either population is 40× the SLO's budget rate and fails the
gate whatever the other population shows.

### Tradeoffs

- A) wins when the shared resource can be partitioned without changing behaviour — here the cache is shared by design, so a namespaced canary would test a system users never run.
- B) breaks at the mechanism — the control's errors come from the canary's writes, so they never diverge, however long the step.
- C) fits — accept: an unrelated incident during the canary fails the release even when the release is fine, and the threshold needs revisiting with the SLO.
- D) wins when the live control is known to be contaminated and a recent baseline exists — here the previous run happened under different traffic, so time noise replaces the contamination.

## sre-L4-03-progressive-delivery-automation-q11

```yaml
id: sre-L4-03-progressive-delivery-automation-q11
format: mcq
difficulty: 4
tags: [noninteractive-canary, work-units, pipeline-isolation]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your video-encoding pipeline has a work assigner and a pool of workers, and
each job passes through three worker stages that together take about 40
minutes. How do you canary a worker release?

Constraints: jobs are pulled from a shared pool by any free worker; the
canary metric today is the worker's request error ratio over 10 minutes.

### Options

- A) Keep the 10-minute error-ratio canary and add a second run at a larger worker share
- B) Run the canary for at least one full job, pin each job's stages to one pool, and judge end-to-end time and output quality
- C) Tee a copy of each job to a canary worker and compare its output with the production result
- D) Canary by time: switch the whole pool to the release for one hour and compare its job metrics with those of the previous hour

### Answer

B

### Why

For noninteractive systems the workbook makes the canary duration "at
minimum span the duration of a single work unit", asks that the workers
processing one unit come "from the same pool of workers, either the canary
pool or the control pool", and moves the metrics to end-to-end processing
time and quality of the output. A 10-minute request-error ratio cannot see a
regression in a 40-minute job whose stages are mixed across versions.

### Tradeoffs

- A) breaks at the first stage boundary — a job encoded by a canary worker and finished by a control worker attributes its output to neither, and the 10-minute window ends before any job does.
- B) fits — accept: a canary that runs at least 45 minutes, a scheduler change to pin jobs to a pool, and quality metrics that are application-specific to define.
- C) wins when jobs are cheap to run twice and outputs are comparable byte for byte — here every job costs 40 worker-minutes, and encoding output varies by version.
- D) wins when the pool cannot be split and the workload is uniform hour to hour — the workbook's before/after warning applies, and one bad hour hits every job.

## sre-L4-03-progressive-delivery-automation-q12

```yaml
id: sre-L4-03-progressive-delivery-automation-q12
format: mcq
difficulty: 4
tags: [synthetic-load, traffic-teeing, stateful-canary]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

You are automating validation for the billing service, whose charge path
calls card providers, and the team argues over synthetic load, traffic
teeing and a live canary. Which do you build?

Constraints: charges are not idempotent at the provider; state lives in a
database shared by all versions; a live canary at 1% of traffic spends budget
at 1% of the rate of a full rollout; rollback is automated on SLO thresholds.

### Options

- A) Synthetic load against a preproduction stack that exercises the charge path with test cards
- B) Tee production traffic to the candidate and discard its responses, comparing them offline
- C) A live canary at 1% of traffic gated on 5xx ratio and latency with automated rollback
- D) A blue/green cutover of all traffic with a one-minute automated reversal on error spikes

### Answer

C

### Why

The workbook's caveats rule out the alternatives here: artificial load "works
poorly in mutable systems" and on a billing system "might start sending
callouts to credit card providers", while teeing "doesn't adequately
identify risk in stateful systems" and Flagger's mirroring docs restrict
mirroring to idempotent requests. A small live canary exposes real traffic
and state, and its budget cost is proportional to the traffic exposed.

### Tradeoffs

- A) wins when the risky paths can be covered with test cards and the defects are code-path defects — here the regressions come from production state the synthetic stack does not have.
- B) breaks at the first mirrored charge — the candidate's copy reaches the provider too, and a non-idempotent charge is made twice.
- C) fits — accept: 1% of customers meet each defect first, and the gate's thresholds decide how much budget that costs before rollback.
- D) wins when the change cannot be split by population, such as a schema change every version must share — here it exposes 100% of charges for the minute before reversal.
