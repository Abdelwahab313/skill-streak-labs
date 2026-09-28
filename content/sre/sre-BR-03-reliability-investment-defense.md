---
lesson: sre-BR-03-reliability-investment-defense
title: "Reliability investment: defend your choice"
skill: sre
track: capacity-cost
level: BR
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items, Python 3 for models; concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## sre-BR-03-reliability-investment-defense-q01

```yaml
id: sre-BR-03-reliability-investment-defense-q01
format: mcq
difficulty: 4
tags: [budget-attribution, investment-ranking, release-safety]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

You have one engineer-quarter for reliability and chose to spend it on
release safety rather than database high availability. Which argument
defends the choice?

Constraints: in five years the singly homed database failed once, a 20-hour
restore that spent 65% of a budget; bad releases needing rollback happen two
to three times a year at about 13% of budget each.

### Options

- A) The database failure was the largest single incident at 65%, so removing the largest incident class comes first
- B) Half a quarter on each leaves both risks reduced, which beats finishing one and ignoring the other
- C) Two to three bad releases a year spend about twice the budget the database failures do, so release safety removes more burn
- D) Neither should be funded until budget attribution has run for a year, since one database failure is too few incidents to model from

### Answer

C

### Why

The workbook's worked example has exactly these numbers and its conclusion:
"we can estimate that, on average, bad pushes cost twice as much error budget
as database failures. The numbers prove that addressing the release problem
provides much more benefit than investing resources in investigating the
server failure". The Probe's answer is the model's assumption of equal-value
errors: if the next database failure lands on the peak selling day, its
budget share stays 65% but its business cost does not, so a revenue-weighted
model is needed before the ranking is trusted for such events.

### Tradeoffs

- A) wins when the database's failure rate is expected to rise, for instance with aging hardware — with one failure in five years, the expected annual burn is a fifth of the releases'.
- B) breaks at delivery — half a quarter finishes neither the canary pipeline nor the replica, so the next bad release and the next disk failure both cost what they cost today.
- C) fits — accept: the database stays singly homed for another quarter and the next 20-hour restore is a known, accepted risk.
- D) wins when there is no attribution data at all — here five years of incidents are attributed, and waiting a year spends two more bad releases.

### Probe

The next database failure falls on the peak selling day; does the ranking
survive?

## sre-BR-03-reliability-investment-defense-q02

```yaml
id: sre-BR-03-reliability-investment-defense-q02
format: predict-output
difficulty: 4
tags: [n-plus-2, capacity-cost, breaking-point]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Finance wants the monthly cost of running the search service at N+2 rather
than N+1. This model applies the SRE book's capacity rule; what does it print
for N+2?

Constraints: peak load 19,000 QPS; each cluster's load-tested breaking point
is 5,000 QPS; load spreads evenly; a cluster costs $40,000 a month.

### Code

```python
import math
peak_qps, breaking_point, cost_per_cluster = 19_000, 5_000, 40_000   # QPS, QPS per cluster, $/month
n = math.ceil(peak_qps / breaking_point)
for label, extra in (("N", 0), ("N+1", 1), ("N+2", 2)):
    clusters = n + extra
    print(f"{label:<4} clusters={clusters} cost=${clusters*cost_per_cluster:,}/month survives_losing={extra}")
```

### Options

- A) `N+2  clusters=5 cost=$200,000/month`, since 19,000 / 5,000 rounds to 3 before adding two
- B) `N+2  clusters=8 cost=$320,000/month`, since two spare clusters means doubling the four
- C) `N+2  clusters=6 cost=$240,000/month`, since four clusters carry the peak and two are spare
- D) `N+2  clusters=4 cost=$160,000/month`, since 3.8 clusters rounds up to four with the spare inside

### Answer

C

### Why

The SRE book's example is this one: with a breaking point of 5,000 QPS per
cluster and a 19,000 QPS peak, "approximately six clusters are needed to run
the service at N + 2", because 3.8 rounds up to four for the peak and two
more survive a failure during maintenance. The Probe's answer is the book's
footnote on the even-spread assumption, "often not a good assumption due to
geography": when clusters serve regions, the rule applies per region's peak,
which usually needs more than six.

### Why not

- A) Rounds the peak's cluster count down; 3.8 clusters cannot carry 19,000 QPS at a 5,000 QPS breaking point.
- B) Reads "+2" as "×2"; the rule adds two clusters, it does not double.
- D) Puts the spare inside the rounding; four clusters carry the peak with no cluster to lose.

### Verified-output

```
N    clusters=4 cost=$160,000/month survives_losing=0
N+1  clusters=5 cost=$200,000/month survives_losing=1
N+2  clusters=6 cost=$240,000/month survives_losing=2
```

Python 3.13.11 (darwin/arm64); cross-checked as ceil(19,000 / 5,000) + 2 = 6 and 6 × 40,000 = 240,000.

### Probe

The six clusters sit in three regions and traffic does not spread evenly;
what does the rule become?

## sre-BR-03-reliability-investment-defense-q03

```yaml
id: sre-BR-03-reliability-investment-defense-q03
format: what-breaks
difficulty: 4
tags: [service-tiers, cost-cut, redundancy]
source: https://sre.google/sre-book/embracing-risk/
last-verified: 2026-09-28
status: verified
```

### Stem

Finance asks for a 30% cut in your platform's compute bill. Which choice do
you defend at the review?

Constraints: 60% of compute serves batch analysis that tolerates partial
unavailability; user-facing services hold 99.95% and must keep serving with
one cluster drained and another failed; one cluster is drained for
maintenance every month; last year a cluster loss during a drain caused a
40-minute outage because the remaining clusters could not absorb its share.

### Scenario

At the review, one proposal is to keep a single tier and run every cluster at
90% utilisation, since the batch work can absorb the risk.

### Options

- A) Keep one tier and run every cluster at 90% utilisation, which meets the cut without moving any workload or changing any cluster's configuration
- B) Split into a low-latency tier at N+2 with slack and a throughput tier run hot with less redundancy, and move batch there
- C) Keep one tier and drop from N+2 to N+1 across the fleet, which saves a whole cluster per region at once
- D) Refuse the cut, since the reliability spend is already below the revenue that the nines it buys protect

### Answer

B

### Why

The SRE book's Bigtable case is the template: low-latency clusters carry
"a substantial amount of slack capacity", throughput clusters "can be
provisioned to run very hot and with less redundancy" at perhaps 10–50% of
the cost, and partitioning the infrastructure "at multiple independent levels
of service" is how competing needs are met cheaply. With 60% of compute in
batch, the throughput tier's savings cover the cut while the user-facing
tier keeps the redundancy that last year's drain showed it needs. The Probe's
answer is the handling-overload chapter's criticality: batch defaults to
SHEDDABLE_PLUS and gets per-customer quotas, so it is the first traffic shed
if it spills toward the low-latency tier.

### Tradeoffs

- A) breaks at the next cluster loss — the cascading-failures chapter's example is a cluster that fails at 1,200 QPS when a neighbour goes down, and at 90% utilisation a drained cluster's share has nowhere to go.
- B) fits — accept: two cluster configurations to run, a migration for the batch owners, and batch jobs that now see partial unavailability during incidents.
- C) wins when maintenance never overlaps with a failure — here a cluster is drained monthly, so N+1 is N for days at a time, which is how last year's outage happened.
- D) wins when the cost is already below the value of the nines it buys — here nobody has shown that, and the batch fleet carries redundancy its users do not need.

### Probe

How do you keep batch traffic from spilling into the low-latency tier when
its own tier is saturated?

## sre-BR-03-reliability-investment-defense-q04

```yaml
id: sre-BR-03-reliability-investment-defense-q04
format: debug-snippet
difficulty: 4
tags: [capacity-model, qps-pitfall, cpu-cost]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
```

### Stem

Your capacity plan concludes no growth is needed this quarter, yet the
backend saturated when the batch-export client launched. What is the defect
in the plan?

### Code

```
capacity plan, Q4
tasks:            100 (1 CPU each)
capacity model:   500 QPS per task  -> 50,000 QPS
forecast:         interactive 40,000 QPS + batch export 5,000 QPS = 45,000 QPS
headroom:         10%  -> no growth needed this quarter
note:             batch export requests average 16 ms of CPU; interactive 2 ms
```

### Options

- A) The 10% headroom is too thin for a launch quarter; the plan should hold 20% headroom and buy 10 more tasks before the batch client launches
- B) The plan has no N+2 line, so a single cluster loss or drain leaves the fleet below the forecast
- C) Batch export should be forecast on its own line with its own growth rate rather than folded into the total
- D) The plan measures capacity in QPS while request costs differ 8×; in CPU-seconds the forecast is 160% of capacity

### Answer

D

### Why

The handling-overload chapter learned this "the hard way": modelling capacity
as queries per second "often makes for a poor metric", because "different
queries can have vastly different resource requirements", and its answer is
to measure capacity directly in available resources, usually CPU. Here the
mix costs 40,000 × 2 ms + 5,000 × 16 ms = 160 CPU-seconds per second against
100 tasks of one CPU, so the fleet is at 160% however the QPS line reads. The
Probe's answer is the chapter's next warning: ratios change with each client
release, so the plan must be fed by measured CPU cost per request rather than
a fixed figure.

### Why not

- A) Ten more tasks are 110 CPU-seconds per second against a demand of 160; the headroom number is not the error.
- B) N+2 protects against losing capacity; this plan is over capacity before anything is lost.
- C) A separate forecast line changes nothing while it is still counted in QPS.

### Verified-output

```
QPS model: 45,000/50,000 = 90% of capacity
CPU model: 160/100 CPU-s/s = 160% of capacity
```

Python 3.13.11 (darwin/arm64); cross-checked as 40,000 × 0.002 + 5,000 × 0.016 = 160.

### Probe

The batch client's next release halves its CPU per request; what in the plan
has to change so the model notices?

## sre-BR-03-reliability-investment-defense-q05

```yaml
id: sre-BR-03-reliability-investment-defense-q05
format: order-steps
difficulty: 4
tags: [prioritisation, budget-burn, engineer-quarters]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

You must rank six proposed reliability projects for next year's planning.
Order the analysis so that the ranking rests on measured burn.

### Steps

- A) Attribute each incident of the last two quarters to a cause class and its share of the budget
- B) Multiply each class's share per incident by its frequency to get expected annual burn
- C) Rank the projects by expected burn removed per engineer-quarter
- D) Fund the top of the list and re-measure the attribution next quarter
- E) Confirm the SLO and the error budget the incidents are measured against

### Answer

E, A, B, C, D

### Why

The workbook determines "the scale of the incident according to the
proportion of the error budget it consumed" and uses that data "to identify
the most critical incidents"; its worked example multiplies per-incident cost
by frequency to conclude that bad pushes outweigh a rarer server failure.
The budget has to be agreed first or the shares mean nothing, and funding
comes last because the ranking is the point. The Probe's answer is the
workbook's decision matrix: budget burn is one of three dimensions, and toil
and customer satisfaction can promote a project the burn ranking would
leave unfunded.

### Probe

What can a ranking by burn alone miss that the workbook's decision matrix
would catch?

## sre-BR-03-reliability-investment-defense-q06

```yaml
id: sre-BR-03-reliability-investment-defense-q06
format: mcq
difficulty: 5
tags: [availability-value, constraint-flip, revenue-model]
source: https://sre.google/sre-book/embracing-risk/
last-verified: 2026-09-28
status: verified
```

### Stem

You declined to fund a move from 99.9% to 99.99% because the SRE book's
model values it at $10M × 0.09% = $9,000 a quarter against a $150,000 cost.
Which change in the constraints would flip the decision?

Constraints: $10M revenue a quarter; every request currently modelled as
equal value; the cost estimate is firm.

### Options

- A) Failures turn out to fall almost entirely on checkout requests worth about 200 average page views each
- B) Revenue doubles to $20M a quarter over the next year while the availability and the cost estimate stay the same
- C) The team grows from four to six engineers, so the quarter costs less of its capacity
- D) Most users reach the service over mobile networks with a background error rate near 1%

### Answer

A

### Why

The book's model makes the value of the nine revenue × the availability
gain "where each request has equal value"; if the failures land on requests
worth 200× the average, the value of avoiding them scales by the same factor,
to about $1.8M a quarter, and the $150,000 is cheap. The Probe's answer is
that clustering in time alone does not flip it: failures at peak hour
remove more requests, but under equal value the lost revenue is still 0.09%
of the total, so it takes unequal value, not unequal timing.

### Tradeoffs

- A) fits — accept: the model now needs a measured value per request class and a measured distribution of failures over them, both of which change with the product.
- B) wins when revenue rises about 17×, to the $167M a quarter at which 0.09% covers the cost — a doubling moves the value to $18,000.
- C) wins when the cost is a share of a fixed team's capacity rather than a firm figure, so that extra hands lower it — here the $150,000 is firm, and the value side does not move with headcount.
- D) breaks at the direction — errors below the 0.01–1% background rate fall into the network's noise, so a high background rate argues against buying the nine.

### Probe

The failures are equal-value but cluster at peak hour; does that flip the
decision on its own?

## sre-BR-03-reliability-investment-defense-q07

```yaml
id: sre-BR-03-reliability-investment-defense-q07
format: cloze-config
difficulty: 4
tags: [n-plus-2, headroom-alert, prometheus-rules]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

You want a ticket whenever the day's peak load exceeds what the frontend
fleet can serve with two clusters out, so that capacity is bought before the
N+2 margin is gone. Fill in the number of clusters the rule holds back.

Constraints: each cluster's load-tested breaking point is 5,000 QPS; one
`up` series per cluster; the SRE book's rule for planned maintenance plus an
unplanned loss.

### Config

```yaml
groups:
  - name: capacity-headroom
    rules:
      - record: service:requests:rate5m
        expr: sum(rate(http_requests_total{job="frontend"}[5m]))
      - alert: NPlus2HeadroomLost
        expr: |
          max_over_time(service:requests:rate5m[1d])
          > (count(up{job="frontend-cluster"} == 1) - ____) * 5000
        for: 30m
        labels:
          severity: ticket
```

### Answer

`2`

### Why

The book's capacity rule runs the service at N+2: enough clusters for the
peak, plus one that may be drained for maintenance and one that may fail
while it is drained. Subtracting two from the live cluster count and
multiplying by the breaking point gives the capacity that survives both, and
the alert fires when the day's peak no longer fits inside it. The Probe's
answer is why the peak is used: capacity has to hold the worst hour, not the
current one, so the rule reads the maximum over a day rather than the
instantaneous rate, which would clear at night.

### Verified-output

```
Checking headroom.yml
  SUCCESS: 2 rules found
```

promtool 3.15.0 (prom/prometheus image, linux/arm64), with `2` filled in.

### Probe

Why compare the day's maximum rather than the current request rate?

## sre-BR-03-reliability-investment-defense-q08

```yaml
id: sre-BR-03-reliability-investment-defense-q08
format: what-breaks
difficulty: 4
tags: [sre-engagement, decision-matrix, staffing]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Two SREs are embedded on a service that has met its SLO for four quarters
with low toil and high customer satisfaction, while another service has
missed its SLO for two quarters with nobody owning reliability work. What do
you propose at the staffing review?

Constraints: SRE headcount is frozen; both services page through the same
on-call tooling; the well-run service's developers own its runbooks; the
team follows the workbook's SLO decision matrix.

### Scenario

At the staffing review a manager proposes keeping both SREs where they are
and tightening that service's SLO "so their time is used".

### Options

- A) Keep both SREs on the well-run service and tighten its SLO to make use of them
- B) Move the service to a lighter engagement tier with incident oversight only, and reassign both SREs to the missing service
- C) Keep both SREs and relax the well-run service's release gates to turn the spare budget into feature velocity for the product team
- D) Split them, one SRE on each service, so that neither service loses its SRE coverage or its rotation

### Answer

B

### Why

The workbook's decision matrix for SLO met, toil low and satisfaction high
offers two actions: relax release processes, or "step back from the
engagement and focus engineering time on services that need more
reliability"; and "if the service is running flawlessly and needs little
oversight, then it may be time to move the service to a less hands-on tier
of support". With headcount frozen and a second service missing its SLO,
stepping back is the option that funds the gap. The Probe's answer is the
tier's content: incident response management and high-level oversight
continue, the SLO alerts stay, and the matrix is re-read each quarter so a
regression re-engages the team.

### Tradeoffs

- A) wins when customer satisfaction is low despite the met SLO, the matrix's "tighten" row — here customers are satisfied, so a tighter target buys nothing they asked for.
- B) fits — accept: the well-run service loses day-to-day SRE attention and its developers carry more of the operational load.
- C) wins when no other service needs the engineers, the matrix's other action for this row — here one does, and velocity on a service that is already fine does not fix the one that is not.
- D) breaks at on-call — a single SRE per service cannot sustain a rotation, so both services end up with an SRE who is either always on call or not on call at all.

### Probe

What keeps the well-run service from regressing once the SREs leave?

## sre-BR-03-reliability-investment-defense-q09

```yaml
id: sre-BR-03-reliability-investment-defense-q09
format: what-breaks
difficulty: 4
tags: [canary-investment, budget-exposure, release-risk]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

After a bad push spent 40% of the monthly budget in thirty minutes, you
proposed funding automated canary analysis over the alternative of more
integration tests. Which choice do you defend?

Constraints: the last three incidents came from production-only inputs that
no test environment reproduces; releases are daily; a rollback takes about
thirty minutes from detection.

### Scenario

The push failed 100% of requests at full rollout until the rollback landed;
the same defect in a 5% canary would have failed 5% of requests for the
same thirty minutes.

### Options

- A) Fund integration tests for the failing paths, so that defects are stopped before they reach production
- B) Fund synthetic load testing in staging, so that performance defects surface before release
- C) Fund a blue/green cutover with a one-minute automated reversal, so that a bad push is undone before it spends much
- D) Fund automated canary analysis at 5% with SLO-based gates and rollback, so that a bad push spends a twentieth of the budget

### Answer

D

### Why

The workbook's budget model for canaries is that "impact on the budget is
directly proportional to the amount of traffic exposed to defects": a 100%
failure on a 5% canary is a 5% overall error rate, so the same thirty minutes
costs 2% of the budget instead of 40%. Tests cannot see the production-only
inputs behind the last three incidents, which the workbook notes is why some
defects always reach production. The Probe's answer is that proportionality:
the worst case for a 5% canary of a given duration is 5% of the worst case for
a full rollout of the same duration.

### Tradeoffs

- A) wins when the defects are deterministic logic errors reproducible in a test — here the last three came from production inputs no environment has.
- B) wins when the risk is performance under load and state coverage does not matter — the workbook notes synthetic load "doesn't provide good state coverage", which is what these defects need.
- C) breaks at the exposure — a cutover puts 100% of traffic on the candidate, and one minute at 100% failure spends more than thirty minutes at 5%.
- D) fits — accept: 5% of users meet each defect first, a slower release, and gate thresholds that must be maintained as the SLO changes.

### Probe

What is the worst-case budget cost of a 5% canary that runs for thirty
minutes?

## sre-BR-03-reliability-investment-defense-q10

```yaml
id: sre-BR-03-reliability-investment-defense-q10
format: what-breaks
difficulty: 4
tags: [per-customer-quotas, criticality, shared-backend]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
```

### Stem

A batch client's monthly export overloads your shared backend and takes the
interactive clients down with it; finance has refused more machines. What do
you build?

Constraints: 14 clients; the batch client can retry hours later; the
interactive clients hold 99.95%; capacity was provisioned for the negotiated
usage of all clients, which the export exceeds by 3× over four long-lived
connections; the batch client has missed an agreed off-peak schedule twice.

### Scenario

During the export, the backend spent most of its CPU serving the batch
client's requests, not accepting connections, and rejected interactive
requests at random once saturated.

### Options

- A) Per-customer CPU quotas with criticality, so the batch client's sheddable requests are rejected first under overload
- B) Buy 30% more capacity so that the export and the interactive peak fit at the same time with headroom to spare
- C) A batch proxy tier in front of the backend so the export's connections and bursts hit the proxy first
- D) Ask the batch client to schedule the export for the nightly trough and rely on that agreement

### Answer

A

### Why

The handling-overload chapter provisions capacity "based on the negotiated
usage with their customers" and defines per-customer quotas so that "the
service only delivers error responses to misbehaving customers, while other
customers remain unaffected"; criticality then orders the rejection, with
batch traffic defaulting to SHEDDABLE_PLUS because it "can retry requests
minutes or even hours later". The Probe's answer is the chapter's client
side: a batch client that retries its rejections at once turns the quota into
a rejection storm, so it needs adaptive throttling that caps its outgoing
rate when accepts fall below requests.

### Tradeoffs

- A) fits — accept: quota accounting per request in the backend and a rejection path the batch owners must handle with retries hours later.
- B) wins when the budget allows and the growth is organic across all clients — here finance has refused, and a bigger backend is still a shared one that one client can fill.
- C) wins when the damage comes from connection bursts of many worker tasks, which the chapter's batch proxy absorbs like a fuse — here the cost is CPU per request, which the proxy forwards unchanged.
- D) breaks at the next client — an agreement is not enforced by the backend, and the export that runs late lands on the peak anyway.

### Probe

The batch client retries every rejection immediately; what has to change on
its side for the quota to hold?
