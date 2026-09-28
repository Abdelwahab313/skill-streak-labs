---
lesson: sre-L2-04-capacity-headroom
title: Capacity & headroom
skill: sre
track: capacity-cost
level: L2
status: verified
version-pin: "none; practice facts cite sre.google (SRE book, workbook); computations ran on Python 3.12"
question-count: 12
updated: 2026-09-28
---

## sre-L2-04-capacity-headroom-q01

```yaml
id: sre-L2-04-capacity-headroom-q01
format: predict-output
difficulty: 2
tags: [n-plus-2, fleet-sizing, peak-traffic]
source: https://sre.google/sre-book/service-best-practices/
last-verified: 2026-09-28
status: verified
```

### Stem

The capacity review asks how many API instances the fleet needs for the
next quarter, and you write the script below using Appendix B's redundancy
rule. What does it print?

Constraints: forecast peak 12,000 requests per second; one instance serves
800 requests per second at its utilization target; the fleet must survive a
planned and an unplanned outage at once.

### Code

```python
peak_rps, rps_per_instance = 12_000, 800
n = -(-peak_rps // rps_per_instance)      # ceiling division
print(f"N={n}, N+2={n + 2}")
```

### Options

- A) `N=15, N+2=15`
- B) `N=16, N+2=18`
- C) `N=15, N+2=17`
- D) `N=15, N+2=30`

### Answer

C

### Why

Appendix B: "Provision to handle a simultaneous planned and unplanned
outage, without making the user experience unacceptable; this results in an
'N + 2' configuration, where peak traffic can be handled by N instances
(possibly in degraded mode) while the largest 2 instances are unavailable."
N is the instances needed for peak at the target utilization, 12,000 / 800
= 15, and two more cover the outages, 17.

### Why not

- A) Forgets the redundancy: with 15 instances, one drained for maintenance plus one failure leaves 13, short of peak.
- B) Rounds N up twice; 12,000 / 800 is exactly 15.
- D) Doubles the fleet as if N+2 meant 2N; the rule adds the two largest instances, not a second copy.

### Verified-output

```
N=15, N+2=17
```

Python 3.12 (darwin/arm64); checked a second way as 12,000 / 800 = 15.0 and 15 + 2 = 17.

## sre-L2-04-capacity-headroom-q02

```yaml
id: sre-L2-04-capacity-headroom-q02
format: mcq
difficulty: 2
tags: [redundancy, planned-outage, unplanned-outage]
source: https://sre.google/sre-book/service-best-practices/
last-verified: 2026-09-28
status: verified
also: [aws-cloud-L4-04-resilience-dr]
```

### Stem

Your service runs in four equal clusters, and the capacity proposal sizes
them so that any three can carry peak traffic. What redundancy do you ask
for instead?

Constraints: one cluster is drained every week for kernel upgrades; cluster
lead time is a quarter; the service is user-facing.

### Options

- A) Any two clusters carry peak, so a drain and a failure can overlap
- B) Any three carry peak, and kernel upgrades are moved to the traffic trough
- C) All four are needed for peak, with autoscaling adding instances on failure
- D) Any one cluster carries peak, so three can be down at once

### Answer

A

### Why

Appendix B's rule provisions for "a simultaneous planned and unplanned
outage": with a weekly drain in progress, a failure in another cluster
leaves two, and those two must carry peak. The launch chapter puts it the
same way: "if you need three replicated deployments to serve 100% of your
traffic at peak, you need to maintain four or five deployments, one or two
of which are redundant".

### Tradeoffs

- A) fits — accept: two clusters' worth of capacity idle in normal operation. A drain plus a failure still leaves peak served.
- B) breaks at the failure during the drain — the trough is a schedule, and an unplanned outage does not keep it; N+1 holds only while nothing else fails.
- C) breaks at the turn-up time — new instances take minutes and new clusters a quarter, while the failed cluster's traffic arrives now.
- D) wins when a single cluster can hold the whole peak with room to spare — here that is 4× the current per-cluster size, paid four times over.

## sre-L2-04-capacity-headroom-q03

```yaml
id: sre-L2-04-capacity-headroom-q03
format: mcq
difficulty: 3
tags: [capacity-model, cpu-vs-qps, request-cost]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
```

### Stem

Your capacity model says one instance handles 500 queries per second, and
last week a new client's reporting queries overloaded the fleet at 300
queries per second. How do you model capacity from now on?

Constraints: query cost varies 20× between clients; the fleet's binding
resource is CPU; the client mix changes every quarter.

### Options

- A) Keep the model and lower it to 300 queries per second per instance
- B) Model capacity in CPU consumed per request and provision on CPU
- C) Cap each client at a fixed number of queries per second
- D) Keep 500 queries per second and add a 30% instance margin

### Answer

B

### Why

"Modeling capacity as 'queries per second' or using static features of the
requests that are believed to be a proxy for the resources they consume ...
often makes for a poor metric. Even if these metrics perform adequately at
one point in time, the ratios can change." The book's answer is to "measure
capacity directly in available resources", and it finds that CPU consumption
alone works for provisioning in most cases.

### Tradeoffs

- A) breaks at the cheap traffic — a fleet sized for 300 cheap queries per second runs at a fraction of its CPU, and the next expensive client overloads it at 200.
- B) fits — accept: instrumenting CPU time per request and a model that must be re-measured as code changes. Capacity is counted in the resource that runs out.
- C) wins when the aim is to protect the fleet from one misbehaving client — a cap in queries still admits expensive ones, so it does not replace the capacity model.
- D) wins when request cost is stable, where a margin absorbs growth — here a 20× cost spread and a quarterly mix change swamp any fixed margin.

## sre-L2-04-capacity-headroom-q04

```yaml
id: sre-L2-04-capacity-headroom-q04
format: what-breaks
difficulty: 3
tags: [autoscaling, scaling-bounds, kill-switch]
source: https://sre.google/workbook/managing-load/
last-verified: 2026-09-28
status: verified
```

### Stem

A release with a busy-loop bug made the CPU-based autoscaler grow the fleet
from 4 to 60 instances overnight until the project's quota ran out, and
the on-call could not find how to stop it. Which change do you make to the
autoscaling setup?

Constraints: the service also has both cheap and expensive request types;
new instances take four minutes to serve; the autoscaler has no documented
override.

### Scenario

At 02:00 the deploy lands; by 05:00 the fleet is at the quota ceiling and
the rest of the project cannot scale.

### Options

- A) Scale on request rate instead of CPU, so a CPU bug cannot drive scaling
- B) Disable autoscaling and size the fleet by hand from the weekly forecast
- C) Add a faster automatic rollback so a bad release is reverted before it can scale
- D) Set min and max instance bounds within quota and add a documented kill switch

### Answer

D

### Why

The workbook describes this failure: a release "which contains a bug causing
the server to consume CPU without doing any work. Autoscaler reacts by
upsizing this job again and again until all available quota is wasted." Its
remedies are to "set a minimum and maximum bound for scaling, making sure
that you have enough quota to scale to the set limits" and to "have a kill
switch in case something goes wrong ... easy, obvious, fast, and well
documented".

### Tradeoffs

- A) wins when per-request cost is uniform, so request rate tracks load — here cheap and expensive requests coexist, and a rate-based scaler under-provisions an expensive mix.
- B) breaks at the traffic spike — a hand-sized fleet cannot absorb a jump before someone is paged, and the workbook calls failure to scale up the riskier direction.
- C) wins when every runaway is a release — the workbook's other case is a failing dependency that leaves requests stuck, which no rollback fixes; the bound stops both.
- D) fits — accept: a ceiling that a real traffic surge can hit, so the maximum must be revisited with the forecast. The bug tops out at the bound and the on-call has a switch.

## sre-L2-04-capacity-headroom-q05

```yaml
id: sre-L2-04-capacity-headroom-q05
format: cloze-config
difficulty: 3
tags: [autoscaling, failover-capacity, minimum-instances]
source: https://sre.google/workbook/managing-load/
last-verified: 2026-09-28
status: verified
```

### Stem

Your API autoscales per region, and the capacity review requires that any
two regions carry the global peak when the third is lost. Fill in the
per-region minimum.

Constraints: three regions; global peak 9,000 requests per second; one
instance serves 500 requests per second at its utilization target; the
same config applies to every region; instances take minutes to turn up.

### Config

```yaml
autoscaling:
  metric: cpu_utilization
  target: 0.60
  min_instances: ____
  max_instances: 40
  cooldown_seconds: 240
```

### Answer

`9`

### Why

The workbook warns that load balancing plus autoscaling shrinks the regions
that see less demand until a failure overloads the rest, and "scaling these
locations up will not be instant. You can avoid this situation by setting a
minimum number of instances per location to keep spare capacity for
failover." With one region down, each of the other two must hold half the
peak: 9,000 / 2 = 4,500 requests per second, or 9 instances at 500 each,
before any scaling reacts.

### Verified-output

```
== L2-04 q05 min instances per region
9.0 check2: 9.0
```

Python 3.12 (darwin/arm64), computed as 9,000 / 2 / 500 and as (9,000 / 500) / 2.

## sre-L2-04-capacity-headroom-q06

```yaml
id: sre-L2-04-capacity-headroom-q06
format: mcq
difficulty: 2
tags: [launch-capacity, demand-forecast, traffic-spike]
source: https://sre.google/sre-book/reliable-product-launches/
last-verified: 2026-09-28
status: verified
```

### Stem

A new feature launches next month with a press release, and the capacity
request is sized from the product's steady-state forecast of 4,000 requests
per second. What do you take to the review?

Constraints: hardware lead time is six weeks; the feature can launch in
one country first; the team has no history of its own launches.

### Options

- A) Provision for a launch spike well above the forecast; launch in one country first
- B) Provision to the forecast and let autoscaling absorb whatever the launch day brings
- C) Provision to the forecast and have support tell users to retry later
- D) Delay the press release until the steady state has been measured

### Answer

A

### Why

The launch chapter: "Public interest is notoriously hard to predict, and
some Google products had to accommodate launch spikes up to 15 times higher
than initially estimated. Launching initially in one region or country at a
time helps develop the confidence to handle larger launches." Appendix B
adds: "Don't mistake day-one load for steady-state load."

### Tradeoffs

- A) fits — accept: capacity that sits idle once the spike subsides within days. A promoted launch is sized for its spike, and one country first bounds the surprise.
- B) breaks at the quota and the turn-up time — an autoscaler adds instances in minutes within its bounds, while a promoted launch multiplies demand at once.
- C) breaks at the launch itself — "they're also the time you especially want to put the product's best foot forward", and a retry banner is the opposite.
- D) wins when the hardware cannot arrive before the date and the promotion can move — here six weeks fit inside a month plus the one-country ramp.

## sre-L2-04-capacity-headroom-q07

```yaml
id: sre-L2-04-capacity-headroom-q07
format: debug-snippet
difficulty: 3
tags: [load-testing, capacity-ratio, stale-assumptions]
source: https://sre.google/sre-book/service-best-practices/
last-verified: 2026-09-28
status: verified
```

### Stem

The quarterly capacity sheet shows 35% headroom, yet the fleet paged on
saturation at 60% of its measured peak last Tuesday. Which line of the
sheet is wrong?

Constraints: the sheet is built from the columns below; traffic peaks were
measured last week.

### Code

```
region   instances   peak rps (7d)   rps/instance   headroom
eu-west        18          9,100            850       35%
us-east        22         11,400            850       34%

rps/instance: from the 2025-12 load test of build 3010
notes: TLS termination moved into the service in 2026-06 (build 3187)
       usable instances = instances - 2 (N+2)
```

### Options

- A) The headroom formula ignores N+2, so it counts all instances as usable at peak
- B) The peak column uses a 7-day window, which misses the monthly peak seen at month end
- C) The rps-per-instance figure predates a change that made requests costlier; rerun the load test
- D) The utilization target behind the 850 figure is too high for a user-facing, latency-bound service

### Answer

C

### Why

Appendix B: "Use load testing rather than tradition to establish the
resource-to-capacity ratio: a cluster of X machines could handle Y queries
per second three months ago, but can it still do so given changes to the
system?" The sheet's 850 was measured before TLS termination moved into the
service; every request now costs more CPU, so the real per-instance capacity
is lower and the headroom column is fiction.

### Why not

- A) The notes show usable instances already subtract two; the formula is fine, its input is stale.
- B) A longer window can only raise the measured peak; the page came at 60% of the peak already recorded.
- D) The target may or may not be right, but the sheet's number was never measured on the code that is running.

## sre-L2-04-capacity-headroom-q08

```yaml
id: sre-L2-04-capacity-headroom-q08
format: order-steps
difficulty: 2
tags: [capacity-planning-cycle, demand-forecast, sign-off]
source: https://sre.google/sre-book/software-engineering-in-sre/
last-verified: 2026-09-28
status: verified
also: [system-design-L2-07-back-of-envelope]
```

### Stem

Your team is writing down its quarterly capacity planning process for the
first time; order the steps of the traditional cycle the SRE book describes.

Constraints: hardware lead time is a quarter; last quarter's forecast
exists.

### Steps

- A) Compare last quarter's forecast with measured demand, to calibrate this quarter's forecasts
- B) Collect demand forecasts: how many resources, when and where
- C) Devise build and allocation plans that meet the forecast with supply
- D) Review and sign off the plan against budget, product and technical constraints
- E) Deploy and configure the resources as they arrive

### Answer

A, B, C, D, E

### Why

The book's cycle is "collect demand forecasts", "devise build and
allocation plans", "review and sign off on plan", then "deploy and configure
resources", and it stresses the cycle never ends: "assumptions change,
deployments slip, and budgets are cut". Appendix B adds the step that feeds
the next round: "Validate prior demand forecasts against reality until they
consistently match. Divergence implies unstable forecasting, inefficient
provisioning, and risk of a capacity shortfall."

## sre-L2-04-capacity-headroom-q09

```yaml
id: sre-L2-04-capacity-headroom-q09
format: what-breaks
difficulty: 3
tags: [load-shedding, autoscaling-thresholds, load-management]
source: https://sre.google/workbook/managing-load/
last-verified: 2026-09-28
status: verified
```

### Stem

Your API sheds load at 70% CPU and autoscales at 80% CPU, and during
yesterday's sale it returned errors for ten minutes while the fleet never
grew. Which change do you make?

Constraints: new instances serve four minutes after the scale-up decision;
the sale traffic rose 40% over ten minutes; both mechanisms stay.

### Scenario

CPU climbed to 72%, shedding began and held CPU near 70%, and the
autoscaler's 80% trigger was never reached.

### Options

- A) Remove load shedding so the autoscaler sees the full load and reacts
- B) Autoscale at 60% CPU and shed at 80%, so scaling starts first
- C) Set both thresholds at 75% so shedding and scaling begin together
- D) Shed on request rate rather than CPU so scaling still sees CPU rise

### Answer

B

### Why

The workbook: "It's a good idea to set your thresholds such that your
system autoscales before load shedding kicks in. Otherwise, your system
might start shedding traffic it could have served had it scaled up first."
Shedding at 70% pinned CPU under the 80% trigger, so the scaler saw a
healthy fleet while users saw errors; with scaling first, the fleet grows
during the four-minute turn-up and shedding stays a last resort.

### Tradeoffs

- A) breaks at a spike faster than turn-up — with no shedding the fleet overloads for the four minutes new instances take, and overload can cascade.
- B) fits — accept: instances are added earlier and more often, some of them for spikes that would have passed. Shedding drops only what the grown fleet still cannot serve.
- C) breaks at the race — shedding starts the moment scaling does and holds CPU at the trigger, so the scaler sees no further rise while requests are dropped.
- D) wins when request cost is uniform — here the shedder would drop cheap requests and keep expensive ones, and the scaler still lags four minutes behind.

## sre-L2-04-capacity-headroom-q10

```yaml
id: sre-L2-04-capacity-headroom-q10
format: mcq
difficulty: 3
tags: [utilization-target, queueing, service-tiers]
source: https://sre.google/sre-book/embracing-risk/
last-verified: 2026-09-28
status: verified
```

### Stem

Finance asks the platform team to run the whole fleet at 90% CPU at peak to
cut spend, pointing out that the batch tier already does. What target do you
propose?

Constraints: the interactive tier serves a 300 ms latency SLO; the batch
tier has throughput targets only; new instances take four minutes.

### Options

- A) Run every tier at 50% CPU at peak so latency stays flat
- B) Run every tier at 90% CPU at peak, with autoscaling to catch the spikes
- C) Run every tier at 90% CPU, since the batch tier proves it works
- D) Keep the interactive tier below saturation; let the batch tier run hot

### Answer

D

### Why

The book runs the two kinds of workload differently: low-latency clusters
"can be provisioned with a substantial amount of slack capacity for reduced
contention", while throughput clusters "can be provisioned to run very hot
and with less redundancy, optimizing throughput over latency". The
monitoring chapter's saturation note explains why: "many systems degrade in
performance before they achieve 100% utilization", as queueing grows near
the limit.

### Tradeoffs

- A) wins when cost is no constraint at all — here finance is at the table, and the batch tier gives away nothing by running hot.
- B) breaks at the four-minute turn-up — at 90% a 10% traffic rise saturates in seconds, and the interactive tier queues past 300 ms before new instances serve.
- C) breaks at the queue — a batch job that waits longer still finishes; an interactive request that waits blows the 300 ms SLO, so the batch tier proves nothing about the other.
- D) fits — accept: idle CPU on the interactive tier that finance will keep asking about. Each tier is provisioned for what its users measure.

## sre-L2-04-capacity-headroom-q11

```yaml
id: sre-L2-04-capacity-headroom-q11
format: mcq
difficulty: 3
tags: [per-customer-quotas, global-overload, shared-backend]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
also: [system-design-L2-05-rate-limiting]
```

### Stem

Your internal metadata API serves five client teams, and last week one
team's bug tripled its load and every team got errors for an hour. Which
protection do you add?

Constraints: capacity is provisioned in CPU; each team's usage was
negotiated at onboarding; the misbehaving team is the one that should see
errors next time.

### Options

- A) Per-customer quotas in CPU seconds per second from the negotiated usage
- B) Triple the fleet so that any one team's surge fits inside the fleet's headroom
- C) One global rate limit on the API at its measured capacity
- D) Ask each client team to add client-side throttling on quota errors

### Answer

A

### Why

"When global overload does occur, it's vital that the service only delivers
error responses to misbehaving customers, while other customers remain
unaffected. To achieve this outcome, service owners provision their capacity
based on the negotiated usage with their customers and define per-customer
quotas according to these agreements." The book's example quotas are in
CPU seconds per second, the same unit the capacity is provisioned in.

### Tradeoffs

- A) fits — accept: per-request CPU accounting in the backend and quota negotiations at every onboarding. Only the team over its quota sees errors.
- B) breaks at the next bug — a 5× surge is as likely as a 3× one, and the fleet is paid for all year to absorb one team's mistake.
- C) breaks at fairness — a global limit rejects the four well-behaved teams' requests alongside the offender's once the total is reached.
- D) wins when rejection itself is expensive enough to overload the backend, where client-side throttling complements quotas — alone it relies on every client implementing it correctly.

## sre-L2-04-capacity-headroom-q12

```yaml
id: sre-L2-04-capacity-headroom-q12
format: predict-output
difficulty: 3
tags: [headroom, utilization-target, saturation]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate claims the API fleet "can take double the traffic" because CPU
sits at 45% at peak, and you write the script below to check the claim
under the fleet's own rules. What does it print?

Constraints: 20 instances; peak 9,000 requests per second; CPU 45% at peak;
utilization target 70%; N+2 redundancy must hold at the new peak.

### Code

```python
instances, peak_rps, cpu_now, cpu_target = 20, 9_000, 0.45, 0.70
per_instance_now = peak_rps / instances
per_instance_cap = per_instance_now * cpu_target / cpu_now
usable = instances - 2
print(f"per-instance capacity {per_instance_cap:.0f} rps; "
      f"N+2 capacity {usable * per_instance_cap:.0f} rps; "
      f"headroom {usable * per_instance_cap / peak_rps:.2f}x")
```

### Options

- A) `per-instance capacity 1000 rps; N+2 capacity 20000 rps; headroom 2.22x`
- B) `per-instance capacity 700 rps; N+2 capacity 12600 rps; headroom 1.40x`
- C) `per-instance capacity 700 rps; N+2 capacity 14000 rps; headroom 1.56x`
- D) `per-instance capacity 450 rps; N+2 capacity 8100 rps; headroom 0.90x`

### Answer

B

### Why

The book's saturation guidance asks exactly this question, "can your
service properly handle double the traffic, handle only 10% more traffic,
or handle even less", and answers it against a utilization target, not
100%. Each instance serves 450 requests per second at 45%, so 700 at the
70% target; with two instances held back for N+2, 18 × 700 = 12,600, which
is 1.4× the current peak, not 2×.

### Why not

- A) Extrapolates to 100% CPU and counts every instance; queueing degrades service before 100%, and N+2 reserves two.
- C) Right per-instance capacity, but counts all 20 instances as usable.
- D) Reads the 45% figure as if the instances were already at their target, leaving no headroom at all.

### Verified-output

```
per-instance capacity 700 rps; N+2 capacity 12600 rps; headroom 1.40x
```

Python 3.12 (darwin/arm64); checked a second way as (0.70 / 0.45) × (18 / 20) = 1.40.
