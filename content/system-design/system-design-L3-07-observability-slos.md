---
lesson: system-design-L3-07-observability-slos
title: Observability & SLOs
skill: system-design
track: scalability-availability
level: L3
status: verified
version-pin: "none (Google SRE book, sre.google — verified 2026-09-18)"
question-count: 12
updated: 2026-09-26
---

## system-design-L3-07-observability-slos-q01

```yaml
id: system-design-L3-07-observability-slos-q01
format: mcq
difficulty: 3
tags: [sli-slo-sla, definitions]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-26
status: verified
```

### Stem

A contract states: "99.9% of API requests per month succeed, else the
customer receives a 10% service credit." Internally, the team tracks the
success ratio and targets 99.95%. Label the three artifacts.

### Options

- A) All three are SLAs at different strictness levels
- B) Success ratio = SLO; 99.95% = SLA; the contract = SLI
- C) Success ratio = SLA; 99.95% = SLI; the contract = SLO
- D) Success ratio = SLI; internal 99.95% target = SLO; the contractual
  99.9%-with-credits clause = SLA

### Answer

D

### Why

The SLI is the measured quantity, the SLO is the target you set on it,
and the SLA is the external contract with explicit consequences — the SRE
book's test: "if there is no explicit consequence, then you are almost
certainly looking at an SLO." Teams keep internal SLOs tighter than the
SLA to leave reaction room.

### Why not

- A) Only the consequence-bearing agreement is an SLA.
- B) Swaps measurement and target; a contract is never an indicator.
- C) Reverses indicator and objective — the ratio is what you *measure*.

## system-design-L3-07-observability-slos-q02

```yaml
id: system-design-L3-07-observability-slos-q02
format: fill-blank
difficulty: 3
tags: [error-budget, availability-math]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the downtime arithmetic (round to one decimal).

### Code

```
SLO: 99.9% availability over a 30-day month
Error budget = 100% - 99.9% = 0.1%
Allowed full downtime = 30 * 24 * 60 minutes * 0.001 = ____ minutes
```

### Answer

`43.2` (accepted: `~43`, `43.2 minutes`)

### Why

A 30-day month has 43,200 minutes; 0.1% of it — the error budget — is
43.2 minutes of total unavailability. The budget is a spendable quantity:
releases, experiments, and incidents all draw from the same 43.2 minutes,
which is what makes "three nines vs four nines" a staffing and process
decision, not a slogan (SRE book: error budgets).

## system-design-L3-07-observability-slos-q03

```yaml
id: system-design-L3-07-observability-slos-q03
format: mcq
difficulty: 3
tags: [error-budget, reliability-targets]
source: https://sre.google/sre-book/embracing-risk/
last-verified: 2026-09-26
status: verified
```

### Stem

Why does the SRE book argue that 100% is the wrong availability target
for (almost) every service?

### Options

- A) Because 100% availability requires read-only systems
- B) Because cloud providers cap their own SLAs below 100%
- C) Because monitoring cannot measure availability precisely enough to
  prove 100% — every probe has gaps, so the honest ceiling any team can
  claim is bounded by the resolution of its measurement pipeline
- D) Past a point, users can't distinguish extra nines from their own
  device/network failures, while each nine multiplies cost and freezes
  change — a budget of allowed failure buys release velocity

### Answer

D

### Why

The user experience path is full of failures you don't control (ISP,
Wi-Fi, device): "a user on a 99% reliable smartphone cannot tell the
difference between 99.99% and 99.999% service reliability", so marginal
nines vanish into that noise; meanwhile the
cost of each nine grows steeply and the safest way to protect perfection
is to stop shipping. Setting an SLO below 100% converts the gap into an
error budget spent deliberately on innovation (SRE book: Embracing
Risk).

### Why not

- A) Plenty of mutable systems approach (never reach) arbitrarily high
  availability; feasibility isn't the core claim.
- B) Provider SLAs are a consequence of the same reasoning, not its
  cause.
- C) Measurement precision is a real nuisance but not the argument — the
  argument is economics and incentives.

## system-design-L3-07-observability-slos-q04

```yaml
id: system-design-L3-07-observability-slos-q04
format: what-breaks
difficulty: 3
tags: [tail-latency, percentiles]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-26
status: verified
```

### Stem

A dashboard shows mean API latency of 80 ms, comfortably under the
100 ms goal, so the team reports the latency SLO as healthy.

### Scenario

Support tickets about "the app hangs" keep arriving. What is the
dashboard hiding?

### Options

- A) Tickets from users outside the measured region
- B) Clock skew between servers inflating some measurements, so a slice of
  requests is recorded with wildly wrong durations for hangs that never
  really happened
- C) The goal being defined on the wrong time window
- D) A heavy tail: a mean of 80 ms is compatible with 1% of requests
  taking multiple seconds — percentiles (p99, p99.9) expose what the
  mean averages away

### Answer

D

### Why

Latency distributions are skewed, not normal: most requests are fast and
a slow tail is invisible in the mean (1% of requests at 3 s plus 99% at
50 ms averages about 80 ms; the SRE book's example has "5% of requests
20 times slower" than a typical 50 ms request). SLOs on high percentiles bound the
worst experiences users actually feel; the book suggests targets like
"99% of requests under X ms".

### Why not

- A) Possible in general, but the stem's mechanism — mean vs tail — is
  the one the data already shows.
- B) Skew produces measurement noise, not a systematic hang pattern with
  a healthy mean.
- C) Window choice changes smoothing, not the mean-vs-tail blindness.

## system-design-L3-07-observability-slos-q05

```yaml
id: system-design-L3-07-observability-slos-q05
format: mcq
difficulty: 3
tags: [golden-signals, monitoring]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-26
status: verified
```

### Stem

A team can afford exactly four dashboards-worth of monitoring for a new
user-facing service. Which four measurements does the SRE book nominate
as the golden signals?

### Options

- A) Latency, traffic, errors, saturation
- B) CPU, memory, disk, network
- C) Requests, pods, deployments, alerts
- D) Uptime, throughput, cost, incidents

### Answer

A

### Why

The four golden signals cover what users feel (latency, errors), what
demand looks like (traffic), and how close the system is to its limit
(saturation — with the note that services degrade before 100%
utilization). Resource metrics like CPU are *causes* that matter mainly
when a golden signal moves (SRE book: monitoring distributed systems).

### Why not

- B) Host metrics are cause-level; they don't tell you whether users are
  affected.
- C) Kubernetes object counts describe the platform, not the service's
  behavior.
- D) Cost and incident counts are management views, not operational
  signals.

## system-design-L3-07-observability-slos-q06

```yaml
id: system-design-L3-07-observability-slos-q06
format: what-breaks
difficulty: 3
tags: [alerting, symptom-vs-cause]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-26
status: verified
```

### Stem

An on-call rotation pages on: CPU > 80%, disk > 70%, GC pause > 200 ms,
replica lag > 5 s, and 30 similar cause-level thresholds.

### Scenario

Three months in, a real user-facing outage is acknowledged 40 minutes
late. What went wrong with the alerting design?

### Options

- A) Too few metrics were collected to detect the outage
- B) Alert fatigue: pages that are frequently non-urgent or
  non-actionable train responders to snooze, so the page that mattered
  drowned — pages should be reserved for urgent, actionable,
  user-visible symptoms
- C) The paging system needs redundancy across providers
- D) The thresholds were set too high to catch the outage — cause-level
  limits like CPU > 80% and lag > 5 s leave a window where the service is
  already failing users, so each threshold should be tightened until
  every real incident trips at least one of the thirty pages

### Answer

B

### Why

Cause-based pages fire constantly in a healthy system (high CPU is often
fine), and every ignored page erodes the reflex to respond. The SRE book's
rule: page only on conditions that are urgent, actionable, and actively
or imminently user-visible; track causes on dashboards and tickets
instead.

### Why not

- A) Collection breadth is fine — paging policy, not data, was the gap.
- C) Delivery worked; response prioritization failed.
- D) The problem pattern described is *volume*, not sensitivity — more
  sensitive cause alerts would worsen it.

## system-design-L3-07-observability-slos-q07

```yaml
id: system-design-L3-07-observability-slos-q07
format: mcq
difficulty: 3
tags: [error-budget-policy, release-velocity]
source: https://sre.google/sre-book/embracing-risk/
last-verified: 2026-09-26
status: verified
```

### Stem

Halfway through the quarter, a service has burned its entire error
budget. Per the SRE error-budget model, what should change until the
budget recovers?

### Options

- A) Feature launches pause or slow; engineering effort shifts to
  reliability work, since the failure allowance backing further risk is
  spent
- B) The SLO is lowered so the budget shows green again
- C) Monitoring thresholds are loosened to reduce noise
- D) On-call staffing doubles to absorb the increased incident load

### Answer

A

### Why

The budget's purpose is to be an objective, pre-agreed arbiter between
velocity and stability: while budget remains, ship; when it's spent,
risk-adding changes stop being defensible — "releases are temporarily
halted while additional resources are invested in system testing and
development". This removes the product-vs-SRE negotiation from each
individual release (SRE book: Embracing Risk, error budgets).

### Why not

- B) Retroactively moving the target destroys the budget's function as a
  commitment device.
- C) Hiding signal is the opposite of the intended feedback loop.
- D) More responders don't restore the user trust the SLO models.

## system-design-L3-07-observability-slos-q08

```yaml
id: system-design-L3-07-observability-slos-q08
format: what-breaks
difficulty: 4
tags: [overachievement, dependency-expectations]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-26
status: verified
```

### Stem

An internal metadata service has an SLO of 99.9% but has actually
delivered ~100% for two years. Dozens of client teams built against it
in that time.

### Scenario

A routine maintenance window takes it down for 20 minutes — well within
its published SLO. What breaks, and what did Google do about the same
dynamic with Chubby?

### Options

- A) Nothing — clients respected the SLO by contract
- B) The service's SLO is breached and its budget resets
- C) A wave of client outages: teams silently built assuming the
  *delivered* availability, not the promised one; Google's answer was
  planned outages to force clients to handle Chubby unavailability
- D) Clients fail over automatically, since two years of building against
  the service gave every team time to wire up the fallback path that the
  published 99.9% SLO explicitly told them to expect and to exercise

### Answer

C

### Why

Users calibrate to experienced behavior: overdelivery becomes an implicit
contract stronger than the written one. The SRE book's Chubby story is
the canonical fix — deliberately consuming the error budget (synthetic
downtime) so dependents discover their hidden hard dependencies while
stakes are low ("don't overachieve").

### Why not

- A) Assumes teams read and defensively code to SLOs; the observed
  failure mode is that they code to reality.
- B) 20 minutes is inside the ~43-minute monthly budget; nothing formal
  was breached — that's the point.
- D) Failover paths that were never exercised do not exist in practice.

## system-design-L3-07-observability-slos-q09

```yaml
id: system-design-L3-07-observability-slos-q09
format: order-steps
difficulty: 3
tags: [slo-definition, process]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps for introducing a meaningful SLO to an existing service.

### Steps

- A) Choose SLIs that track what users actually care about (e.g.,
  request success and latency at the API boundary)
- B) Define precisely how and where each SLI is measured
- C) Set a target informed by measured baseline and user needs, below
  100%
- D) Alert on the SLO (budget burn), not on raw cause metrics
- E) Adopt an error-budget policy that dictates consequences when the
  budget is spent

### Answer

A, B, C, D, E

### Why

Working backward from user experience keeps the SLO honest: indicators
first, measurement spec second (an SLI without a defined measurement
point is unfalsifiable), then a target — the baseline informs it without
dictating it, since the SRE book warns "Don't pick a target based on
current performance" — and finally
the enforcement loop that gives the number teeth.

## system-design-L3-07-observability-slos-q10

```yaml
id: system-design-L3-07-observability-slos-q10
format: what-breaks
difficulty: 4
tags: [latency-sli, fast-errors]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-26
status: verified
```

### Stem

A team computes its latency SLI over *all* responses. During a database
outage, the API returns HTTP 500s in 2 ms.

### Scenario

During the outage, the latency dashboard improves. What is wrong with
the SLI, and per the SRE book, what's the subtler follow-on risk?

### Options

- A) The 500s should simply be excluded from the latency SLI and nothing
  else changes — once failed requests stop counting, the dashboard is
  trustworthy again and the incident picture is complete for every future
  outage
- B) The dashboard's refresh interval is too coarse during incidents
- C) Fast errors drag the latency distribution down, so failures
  masquerade as speed; the book says to track error latency separately —
  and warns a *slow* error is even worse than a fast one
- D) Latency SLIs are invalid during outages and should be paused

### Answer

C

### Why

Blending failed and successful requests lets an outage *improve* the
latency SLI exactly when users suffer most. The fix is measuring
successful-request latency as the SLO signal while tracking error
latency separately — slow errors (e.g., errors after a 30 s timeout
cascade) burn user patience and capacity simultaneously (SRE book:
monitoring, latency of failed requests).

### Why not

- A) Excluding errors from the latency SLI is half the fix; dropping
  error latency entirely hides the slow-error failure mode.
- B) Refresh rate changes when you see it, not what it says.
- D) Pausing your measurement during incidents is measurement design at
  its most self-defeating.

## system-design-L3-07-observability-slos-q11

```yaml
id: system-design-L3-07-observability-slos-q11
format: mcq
difficulty: 4
tags: [percentile-targets, slo-design]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-26
status: verified
```

### Stem

For one latency SLI, a team debates a single target ("p50 < 100 ms")
versus tiered targets ("90% < 200 ms, 99% < 1 s"). What does the tiered
form capture that the single median target cannot?

### Options

- A) Clock-synchronization error between measurement points
- B) Seasonality in traffic volume across the day — tiered targets let the
  looser bound absorb the evening peak while the tighter one governs
  quiet overnight hours when the system is idle
- C) The shape of the tail: a median target is satisfiable while a large
  minority of users suffers; multiple percentile bounds constrain both
  the typical and the worst common experiences
- D) The difference between read and write endpoints

### Answer

C

### Why

One point on a distribution says nothing about the rest of it; the SRE
book recommends caring about high percentiles and notes SLOs can carry
multiple targets per SLI precisely to pin the tail (e.g., separate
bounds at 90% and 99%). Users remember their slowest interactions, which
live entirely in the region a median target ignores.

### Why not

- A) Measurement error is orthogonal to target structure.
- B) Time-of-day effects are handled by windows, not percentile tiers.
- D) Endpoint classes need separate SLIs, not more percentiles on one.

## system-design-L3-07-observability-slos-q12

```yaml
id: system-design-L3-07-observability-slos-q12
format: what-breaks
difficulty: 4
tags: [saturation, capacity]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-26
status: verified
```

### Stem

A service alerts on saturation only at "utilization = 100%" for CPU and
connection pools.

### Scenario

Users report timeouts while every utilization gauge reads 85–92%. Why did
the saturation signal fail?

### Options

- A) Timeouts at 90% utilization indicate a client-side bug
- B) Systems degrade before reaching 100%: queueing delay explodes as
  utilization approaches capacity, so a saturation signal must alert on
  the approach (and on queue depth/latency), not on the ceiling
- C) The gauges are sampled too infrequently to catch the 100% spikes —
  utilization briefly pins at the ceiling between samples, so a faster
  scrape interval would have shown the alert condition firing as designed
- D) CPU and connections were the wrong resources to watch

### Answer

B

### Why

Queueing behavior is nonlinear: as utilization nears capacity, wait times
grow steeply, so user-visible degradation starts well below 100% — the
SRE book's saturation guidance explicitly notes services degrade before
full utilization and recommends utilization targets and prediction, not
ceiling detection. Latency is often the leading indicator of saturation.

### Why not

- A) Server-side queueing fully explains client timeouts below full
  utilization.
- C) Even with perfect sampling, waiting for 100% is watching the wrong
  threshold.
- D) They may be the right resources with the wrong trigger condition.
