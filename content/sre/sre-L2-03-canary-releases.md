---
lesson: sre-L2-03-canary-releases
title: Canary releases
skill: sre
track: release-safety
level: L2
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items; concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L2-03-canary-releases-q01

```yaml
id: sre-L2-03-canary-releases-q01
format: mcq
difficulty: 2
tags: [blue-green, before-after, traffic-split]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team runs blue/green deployments for the checkout API and evaluates
each release by comparing the hour after the cutover with the hour before.
A reviewer asks you to change the evaluation. What do you propose?

Constraints: SLO 99.9% over 30 days; releases go out at 10:00 on weekdays;
both environments already exist behind the router.

### Options

- A) Keep the full cutover and compare the hour before with the hour after it
- B) Split traffic gradually between green and blue and compare the two
- C) Keep the full cutover but move it to 03:00, when traffic is quietest
- D) Keep the full cutover and rely on the router flip as an instant rollback

### Answer

B

### Why

A before/after comparison is "a canary deployment in time-space", and
"because time is one of the biggest sources of change in observed metrics,
it is difficult to assess degradation of performance with before/after
evaluation". The workbook's fix is to use the standby environment as a
canary: "deploy the canary to the blue (standby) instance and slowly split
traffic between green and blue environments", so the control is measured at
the same time as the candidate.

### Tradeoffs

- A) breaks at attribution — the 10:00 release is compared against the 09:00 hour, so a demand change or a dependency blip reads as the release's fault, or hides it.
- B) fits — accept: a slower rollout and metrics that must be split by environment. Canary and control are measured over the same minutes.
- C) breaks at load — "performance defects typically manifest only under heavy load", so a quiet-hour cutover passes releases that fail at the 10:00 peak.
- D) wins when a defect is total and detection is near-instant — a 20% error defect on 100% of traffic for 10 minutes spends 4.6% of the monthly budget before anyone flips the router.

## sre-L2-03-canary-releases-q02

```yaml
id: sre-L2-03-canary-releases-q02
format: predict-output
difficulty: 2
tags: [canary-population, error-budget, blast-radius]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Product asks what a bad canary would cost the checkout budget, and you
write the script below for the workbook's worst realistic case. What does
it print?

Constraints: canary gets 5% of traffic; the defect fails 20% of the canary's
requests; the canary stage lasts 30 minutes; SLO 99.9% over 30 days; uniform
load.

### Code

```python
canary_share, defect_error_rate, canary_minutes = 0.05, 0.20, 30
slo, window_min = 0.999, 30 * 24 * 60
overall = canary_share * defect_error_rate
budget_min = (1 - slo) * window_min
print(f"overall error rate {overall:.1%}; budget spent by a 30-minute canary "
      f"{canary_minutes * overall / budget_min:.2%}")
```

### Options

- A) `overall error rate 20.0%; budget spent by a 30-minute canary 13.89%`
- B) `overall error rate 5.0%; budget spent by a 30-minute canary 3.47%`
- C) `overall error rate 1.0%; budget spent by a 30-minute canary 0.69%`
- D) `overall error rate 1.0%; budget spent by a 30-minute canary 6.94%`

### Answer

C

### Why

The workbook's arithmetic: "If we instead use a canary population of 5%, we
serve 20% errors for 5% of traffic, resulting in a 1% overall error rate",
and "impact on the budget is directly proportional to the amount of traffic
exposed to defects". Thirty minutes at 1% is 0.3 minutes of full-outage
equivalent against a 43.2-minute budget, 0.69%; the same defect rolled out
everywhere would spend 20 times that.

### Why not

- A) Ignores the canary share; 20% is the defect's rate inside the canary, not the service's.
- B) Uses the canary share as the error rate, as if every canary request failed.
- D) Right error rate, but charges the 30 minutes as full outage instead of 1% of one.

### Verified-output

```
overall error rate 1.0%; budget spent by a 30-minute canary 0.69%
```

Python 3.12 (darwin/arm64); checked a second way as 0.05 × 0.2 = 0.01 and 30 × 0.01 / 43.2 = 0.0069.

## sre-L2-03-canary-releases-q03

```yaml
id: sre-L2-03-canary-releases-q03
format: mcq
difficulty: 3
tags: [canary-metrics, slis, noisy-metrics]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your canary gate rolls back whenever host CPU or the 404 count on the
canary differs from the control, and it has rolled back six good releases
this month. Which metric set do you gate on?

Constraints: the last three real defects were 5xx spikes and latency
regressions; canary hosts share machines with a log-rotation cron; the gate
may use at most a dozen metrics.

### Options

- A) The 5xx ratio and response latency, with 4xx and host CPU removed
- B) Host CPU with a wider tolerance, plus the 5xx ratio
- C) The 404 count from a black-box probe of known URLs, plus host CPU
- D) CPU time per served request, plus the 404 count from users

### Answer

A

### Why

The workbook recommends "using SLIs as a place to start thinking about
canary metrics" and, for its example, picks "HTTP return codes and latency
of response because their degradation most closely maps to an actual
problem that impacts users", while "metrics for CPU usage aren't as useful"
and lead to "a flaky or noisy canary process". It also excludes 400-level
codes, which users can cause by sharing a broken URL.

### Tradeoffs

- A) fits — accept: a resource regression such as a 2× memory footprint passes the gate until it shows up as errors or latency. The gate flags what users feel.
- B) breaks at the shared host — the log-rotation cron raises CPU on canary machines without the release changing anything, at any tolerance.
- C) wins when the failure you fear is the server no longer serving a resource, which a prober on known URLs catches — here the defects were errors and latency, and host CPU stays noisy.
- D) wins when resource regressions are the defect class to gate on, since per-request CPU time is isolated from other processes — here user 404s still flap the gate on shared links.

## sre-L2-03-canary-releases-q04

```yaml
id: sre-L2-03-canary-releases-q04
format: cloze-config
difficulty: 2
tags: [canary-evaluation, metric-window, monitoring-data]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your canary stage lasts 30 minutes and the gate evaluates once, at the end
of the stage, over the whole stage. Fill in the range of the two rules the
gate compares.

Constraints: Prometheus 3.x; metrics carry a `version` label of `canary` or
`control`; the gate must not include errors from before the stage began.

### Config

```yaml
groups:
  - name: canary
    rules:
      - record: canary:errors:ratio_rate30m
        expr: sum(rate(http_requests_total{version="canary", code=~"5.."}[____])) / sum(rate(http_requests_total{version="canary"}[____]))
      - record: control:errors:ratio_rate30m
        expr: sum(rate(http_requests_total{version="control", code=~"5.."}[____])) / sum(rate(http_requests_total{version="control"}[____]))
```

### Answer

`30m`

### Why

"When using metrics to evaluate canary success, make sure the intervals of
your metrics are either the same as or less than your canary duration." A
gate that runs once at the end of a 30-minute stage, over the whole stage,
needs a 30-minute range; anything longer reaches back before the canary
existed and blames it for errors it did not serve.

### Verified-output

```
Checking l203_q04_rules.yml
  SUCCESS: 2 rules found
```

promtool 3.15.0 (prom/prometheus image), `promtool check rules` on the two rules with `30m` filled in.

## sre-L2-03-canary-releases-q05

```yaml
id: sre-L2-03-canary-releases-q05
format: what-breaks
difficulty: 3
tags: [pipeline-canary, work-units, isolation]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your video-encoding pipeline canaries each worker release for 10 minutes on
two workers, and last week a release that passed the canary corrupted the
output of every job once fully rolled out. Which change do you make to the
canary?

Constraints: one encoding job takes 45 minutes; a job can be picked up by
any worker between stages; releases ship twice a week.

### Scenario

During the 10-minute canary the two canary workers started jobs but none
finished; the corruption appears only in finished output.

### Options

- A) Add more canary workers so that many more jobs are in flight during the 10 minutes
- B) Run the canary against short synthetic jobs that finish inside the window
- C) Gate on the canary workers' CPU and memory, which show regressions early
- D) Run the canary for at least one full job and keep each job's stages inside one pool

### Answer

D

### Why

For noninteractive systems "the duration and deployment of the canary
inherently depends on the duration of work unit processing ... make sure
the canary duration at minimum spans the duration of a single work unit",
and in multistage pipelines "ensure that the workers processing a particular
unit of work are always pulled from the same pool of workers — either the
canary pool or the control pool. Otherwise, the signals get increasingly
mixed."

### Tradeoffs

- A) breaks at duration — twenty workers still finish no job in 10 minutes, so the metric that shows the defect never exists during the canary.
- B) wins when synthetic jobs exercise the same code paths and state as real ones — the workbook warns that artificial load "doesn't provide good state coverage", and a short clip skips the stages that corrupted.
- C) breaks at correctness — CPU and memory say nothing about whether the output decodes, and the workbook keeps quality of processing as its own application-specific metric.
- D) fits — accept: a canary that lasts at least 45 minutes, and scheduler changes to pin a job's stages to a pool. The defect shows in finished output that is attributable to the canary.

## sre-L2-03-canary-releases-q06

```yaml
id: sre-L2-03-canary-releases-q06
format: order-steps
difficulty: 2
tags: [gradual-canary, rollout-stages, progressive-rollouts]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
also: [kubernetes-L1-02-deployments-services]
```

### Stem

Your team is writing the rollout pipeline for a user-facing API; order the
stages so that the blast radius grows only as confidence does.

Constraints: two serving regions; daily releases; the SLO can absorb a
short canary but not a bad full rollout.

### Steps

- A) The build passes its automated tests and becomes a release candidate
- B) Deploy to a 1% canary in one region, evaluating crashes and request failures against the control
- C) Widen to 10% in the same region, adding latency and other slower metrics to the evaluation
- D) Roll to the second region as a further stage
- E) Roll to 100%

### Answer

A, B, C, D, E

### Why

The workbook's gradual canary starts small with "metrics that are the
clearest indication of a problem — application crashes, request failures,
and the like", then "the next stage will have a larger canary population to
increase confidence in our analysis" with metrics that need more data.
Appendix B adds that "nonemergency rollouts must proceed in stages" and
that performing "different stages in different geographies" catches
diurnal and regional traffic differences before everything is updated.

## sre-L2-03-canary-releases-q07

```yaml
id: sre-L2-03-canary-releases-q07
format: mcq
difficulty: 2
tags: [concurrent-canaries, signal-contamination, release-cadence]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Two teams want to canary their changes to the same service this afternoon,
one a binary and one a config flag, and both ask you to run them in
parallel. What do you do?

Constraints: one canary pool; both changes touch the request path; the
canary stage is 30 minutes.

### Options

- A) Serialize them: one canary at a time, the second after the first completes
- B) Run both on disjoint halves of the canary pool with separate version labels
- C) Run both together and attribute failures afterwards by version label
- D) Run both together and compare each against the shared control

### Answer

A

### Why

"While we can run multiple canary deployments simultaneously, doing so adds
significant mental effort to track system state ... Running simultaneous
canaries also increases the risk of signal contamination if the canaries
overlap. We strongly advise running only one canary deployment at a time."
An hour of serial canaries costs less than a rollback nobody can attribute.

### Tradeoffs

- A) fits — accept: the second team waits 30 minutes. Every failure in the window has one candidate cause.
- B) wins when the pools share no failure domain and the changes cannot interact — here both touch the request path, and a shared backend or client carries one canary's effect into the other's numbers.
- C) breaks at the interaction — a failure that needs both changes to appear belongs to neither label, and the rollback decision has to wait for the analysis.
- D) breaks at the control — the workbook notes imperfect isolation lets a bad canary affect the control, so two canaries against one control confuse both evaluations.

## sre-L2-03-canary-releases-q08

```yaml
id: sre-L2-03-canary-releases-q08
format: debug-snippet
difficulty: 3
tags: [canary-evaluation, metric-window, false-positive]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

The canary gate marked this morning's release bad and rolled it back, and
the release engineer shows you the gate's rule and the timeline. What is
the defect?

Constraints: the canary pool is a fixed set of machines that receive each
new version; the canary stage runs 30 minutes; the control pool served no
errors all morning.

### Code

```yaml
      - record: canary:errors:per_hour
        expr: sum by (pool) (increase(http_errors_total[1h]))
# gate: canary:errors:per_hour{pool="canary"} > canary:errors:per_hour{pool="control"} * 3

# timeline
# 09:00-09:10  a broken upstream cert causes 500 errors on the canary pool's machines
# 09:20        release deployed to the canary pool; canary stage starts
# 09:50        gate evaluates: canary 500 errors/hour, control 0 -> bad, rollback
```

### Options

- A) The canary pool is too small, so 500 errors are a large share of its traffic and look significant
- B) The 1-hour window reaches back before the deploy, charging the cert incident's errors to the canary
- C) The gate compares absolute counts, so it should compare error ratios of the two pools instead
- D) The gate evaluated too early; a longer stage would have averaged the errors away over more traffic

### Answer

B

### Why

The workbook describes this timeline: an unrelated event causes errors, a
30-minute canary starts, and "the deployment is detected as bad because the
errors-per-hour metric is significantly different from the errors per hour
of the control population. This scenario is a result of using a metric that
is computed hourly to evaluate a deployment that is only 30 minutes long."
In the rerun below, `increase(...[1h])` at 09:50 reports 500 for the canary
pool while `increase(...[30m])` reports 0.

### Why not

- A) Pool size affects the noise in a real signal; here the 500 errors happened before the release existed, at any pool size.
- C) A ratio over the same 1-hour window would still include the pre-deploy errors and still flag the canary.
- D) A longer stage keeps the 1-hour window and the 09:00 errors inside it for another 10 minutes; the fix is a shorter window, not a longer wait.

### Verified-output

```
  SUCCESS
```

promtool 3.15.0 (prom/prometheus image), `promtool test rules` with 500 errors on the canary pool between minutes 0 and 10, none after, and none on the control; asserts `increase(http_errors_total[1h])` at minute 50 as 500 for the canary and 0 for the control, and `increase(http_errors_total[30m])` as 0 for both.

## sre-L2-03-canary-releases-q09

```yaml
id: sre-L2-03-canary-releases-q09
format: mcq
difficulty: 2
tags: [feature-flags, decoupled-launches, rollback-scope]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your weekly binary release bundles six features, and last week one of them
misbehaved in production so the whole release was rolled back, taking the
other five with it. Which change do you make to how features ship?

Constraints: a build-and-release cycle takes a day; the team has a flag
framework it has not used for launches; releases stay weekly.

### Options

- A) Cut a separate binary release for each feature so a rollback is scoped
- B) Keep bundling and lengthen the canary to a week to catch the bad feature first
- C) Ship features behind flags, so a misbehaving one is disabled without a rebuild
- D) Keep bundling and roll back the whole release when any feature misbehaves

### Answer

C

### Why

Feature flag frameworks "allow you to separate feature launches from binary
releases. If a binary release includes multiple features, you can enable
them one at a time by changing the experiment configuration ... if only
some of the new features don't behave as expected, you can selectively
disable those features until the next build/release cycle can deploy a new
binary."

### Tradeoffs

- A) wins when releases are cheap and frequent enough for one per feature — here a cycle takes a day and releases stay weekly, so six features need six weeks.
- B) breaks at the daily-release rule — the workbook says "if you release daily, you can't let your canary last for a week", and a week-long canary still rolls back all six.
- C) fits — accept: flag configuration becomes a change to canary in its own right, and stale flags must be cleaned up. One bad feature is switched off; five ship.
- D) wins when there is no flag framework and the defect is severe — here the framework exists, and the rollback pulls five good features for a day.

## sre-L2-03-canary-releases-q10

```yaml
id: sre-L2-03-canary-releases-q10
format: what-breaks
difficulty: 3
tags: [artificial-load, traffic-teeing, stateful-systems]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate proposes validating each payments release by replaying
synthetic checkout traffic against the candidate in production, so that no
real customer is exposed. Which validation do you run instead?

Constraints: the payment processor has no sandbox reachable from
production; the checkout path calls the processor on every order; staging
holds a scrubbed copy of the catalogue but no customer state.

### Scenario

The first synthetic run sends 2,000 checkouts through the candidate.

### Options

- A) Canary the candidate on a 1% slice of live traffic against the control
- B) Generate synthetic checkouts in production against the candidate
- C) Tee a copy of live traffic to the candidate and discard its responses
- D) Load-test the candidate in staging on the scrubbed catalogue, then roll out fully

### Answer

A

### Why

The workbook's warning is specific: "it may be downright dangerous to
attempt to generate artificial load on a billing system: the system might
start sending callouts to credit card providers, which would then start
actively charging customers." Teeing has the same problem in stateful
systems, where "copies of traffic may introduce unexpected influences". A
small live canary exposes 1% of real orders, each charged once.

### Tradeoffs

- A) fits — accept: 1% of real customers meet the candidate first, and the SLO pays for any defect at 1% of full cost. Every order is a real order charged once.
- B) breaks at the processor call — 2,000 synthetic checkouts become 2,000 real charges or refunds against real cards.
- C) breaks at the same call — the teed copy still reaches the processor, so each live order is charged twice.
- D) wins when staging mirrors production state closely — the workbook notes test environments "aren't 100% identical to production", and here staging has no customer state at all.

## sre-L2-03-canary-releases-q11

```yaml
id: sre-L2-03-canary-releases-q11
format: mcq
difficulty: 2
tags: [canary-duration, release-velocity, representative-sample]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team has moved to daily releases and a teammate proposes keeping the
three-day canary stage inherited from the monthly cadence. What do you set
the canary duration to?

Constraints: one canary at a time; 800 requests per second on the canary
population; releases must stay daily.

### Options

- A) Keep three days, and pipeline three canaries at once so releases stay daily
- B) A few hours, sized so the canary sees a representative sample and a peak
- C) Skip the canary for small changes and keep three days for large ones
- D) Move releases to weekly so that the three-day canary still fits

### Answer

B

### Why

"When choosing an appropriate canary duration, you need to factor in
development velocity. If you release daily, you can't let your canary last
for a week while running only one canary deployment at a time." Duration
should be long enough to be representative, and "the higher the processing
rate, the less time is required to get a representative sample"; at 800
requests per second, hours suffice.

### Tradeoffs

- A) breaks at overlap — three concurrent canaries contaminate each other's signal, which is why the workbook advises one at a time.
- B) fits — accept: slower-moving defects that need days to show are caught later, by SLO alerting rather than the gate. Daily releases and one canary at a time both hold.
- C) breaks at the small change — the workbook notes "a majority of incidents are triggered by binary or configuration pushes", and a small diff is not a small risk.
- D) wins when the business accepts a weekly cadence — here daily releases are a requirement.

## sre-L2-03-canary-releases-q12

```yaml
id: sre-L2-03-canary-releases-q12
format: mcq
difficulty: 2
tags: [monitoring-breakdown, canary-visibility, version-label]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

A 5% canary served 20% errors for its whole 30-minute stage and the gate
passed it, because the service-wide error rate only rose from 0.2% to 1.2%.
Which change do you make?

Constraints: monitoring aggregates the service as a whole; other error
sources routinely move the service-wide rate by up to 1%; the canary share
stays at 5%.

### Options

- A) Raise the canary share to 50% so that a defect moves the service-wide rate
- B) Lower the service-wide alert threshold to 0.5% during the canary window
- C) Compare error logs from canary hosts by hand after each rollout has completed
- D) Break the SLI metrics down by version so canary and control compare directly

### Answer

D

### Why

"Because monitoring likely looks at the system as a whole, it will detect
an overall error rate of only 1%. Depending on the system, this signal
might be indistinguishable from other sources of errors." The workbook's
remedy is to "perform fine-grained breakdowns that enable you to
differentiate metrics between the canary and control populations", where a
20% versus 0.2% comparison is unmistakable.

### Tradeoffs

- A) breaks at the budget — half the traffic at 20% errors is a 10% error rate for the stage, the blast radius the canary exists to avoid.
- B) breaks at precision — other sources move the service-wide rate by 1%, so a 0.5% threshold fires on noise and still cannot say which population erred.
- C) wins when rollouts are rare and hosts are few — here a daily gate needs a metric it can compare in minutes, not a manual log review.
- D) fits — accept: a version label on every request metric and per-version panels. The 20% defect stands next to the control's 0.2%.
