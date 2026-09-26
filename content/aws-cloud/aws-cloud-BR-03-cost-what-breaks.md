---
lesson: aws-cloud-BR-03-cost-what-breaks
title: "Cost vs performance: what breaks"
skill: aws-cloud
track: billing-support
level: BR
status: verified
version-pin: "CLF-C02"
question-count: 10
updated: 2026-09-26
---

## aws-cloud-BR-03-cost-what-breaks-q01

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q01
format: what-breaks
difficulty: 5
tags: [spot, capacity-risk, diversification]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/how-spot-instances-work.html
last-verified: 2026-09-26
status: verified
```

### Stem

To cut compute cost ~70%, a team moves its entire customer-facing API
fleet to Spot — one instance type, one AZ, because "that pool was
cheapest." Where does this break, and under what market condition?

### Scenario

Single instance pool (one type × one AZ); no On-Demand base; ASG health
checks replace instances on interruption; traffic is customer-facing with
an availability SLO.

### Options

- A) AWS guarantees at most 5% of a fleet is interrupted per day
- B) The break is billing: Spot converts to On-Demand pricing silently during shortages
- C) A capacity event in that single pool (demand spike for the type, AZ constraint) reclaims a large slice of the fleet within minutes and replacement launches fail against the same empty pool — correlated interruption is the failure mode, and it lands during exactly the market conditions when everyone else wants capacity too
- D) Spot reclamation is survivable here because two-minute interruption notices arrive individually and at random across a fleet, never in bulk — the ASG's health-check replacement loop comfortably outpaces that trickle, so even a single-pool fleet just cycles instances one at a time while the service absorbs the churn without dropping below its SLO floor

### Answer

C

### Why

Spot risk is not "instances sometimes die" (retries handle that); it is
*pool-correlated reclamation* — one pool's capacity evaporates as a unit,
and the naive replacement strategy queues launches into the same depleted
pool. The survivable design prices the tradeoff explicitly: an On-Demand
base layer sized to the SLO floor, allocation across many pools
(instance-type × AZ diversification, price-capacity-optimized strategy),
and capacity rebalancing on the early signal. Savings percentage is only
half the number; the other half is the correlation structure of what you
bought.

### Why not

- A) No such guarantee exists anywhere in the Spot contract.
- B) Spot never silently re-prices as On-Demand; capacity is reclaimed,
  not re-billed.
- D) Interruptions within one pool are correlated by construction — the
  pool is the unit of scarcity.

### Probe

Finance wants the On-Demand base layer eliminated too — "the ASG will
just fail over to On-Demand launches when Spot dries up." What is wrong
with that mental model during a Regional capacity crunch?

## aws-cloud-BR-03-cost-what-breaks-q02

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q02
format: what-breaks
difficulty: 5
tags: [s3-storage-classes, retrieval-costs, access-patterns]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects.html
last-verified: 2026-09-26
status: verified
```

### Stem

A cost initiative lifecycles a 2 PB bucket to S3 Glacier Flexible
Retrieval after 30 days, halving storage cost on paper. The bucket backs a
customer-facing "download your historical exports" feature. What breaks,
and what does the bill do?

### Scenario

Customers request historical files daily (a few thousand objects,
long-tail but constant); the application expects immediate GET; Glacier
Flexible Retrieval requires restore operations (minutes to hours) and
charges per-GB retrieval.

### Options

- A) The feature breaks functionally (GETs on archived objects fail until the object is restored, adding minutes to hours of latency) and the *retrieval* line item plus restore-request charges eat into the storage savings — the access pattern was never archival, and the savings math ignored the read side entirely
- B) S3 blocks the lifecycle transition automatically when it detects active reads
- C) The only issue is the one-time transition request cost
- D) Nothing breaks — objects transitioned to Glacier Flexible Retrieval remain fully addressable at the same S3 keys and keep serving GET requests normally, just from a slower disk tier, so the download feature sees somewhat higher first-byte latency on archived exports while the bill simply records the halved storage rate the initiative projected

### Answer

A

### Why

Storage-class arithmetic has two sides: at-rest price *and* access price
(retrieval per GB, restore requests, minimum storage duration, latency
class). Constant long-tail reads are the profile Glacier Flexible
Retrieval is priced to punish; the correct instruments here were
Intelligent-Tiering (automatic, no retrieval fees in the instant tiers) or
Glacier Instant Retrieval for true-archive-with-instant-reads. The
BR-grade reflex: model the read distribution before touching the storage
class, because the failure arrives as a *product* incident, not a billing
one.

### Why not

- B) No such safeguard exists; lifecycle executes what you configured.
- C) Transition requests are a real but minor one-time cost; the recurring
  damage is retrieval and the broken feature.
- D) Flexible Retrieval (and Deep Archive) objects "are archived and are
  not accessible in real time" — restore-then-read is the contract; only
  Instant Retrieval keeps millisecond GETs.

### Probe

Legal now adds a 7-year retention mandate for the same data, accessed
roughly never after year one. Design the class progression for years 0–7
and name the number that decides each boundary.

## aws-cloud-BR-03-cost-what-breaks-q03

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q03
format: what-breaks
difficulty: 5
tags: [rightsizing, headroom, tail-latency]
source: https://docs.aws.amazon.com/compute-optimizer/latest/ug/what-is-compute-optimizer.html
last-verified: 2026-09-26
status: verified
```

### Stem

A rightsizing sweep downsizes every service whose *average* CPU sits below
40%, cutting the fleet bill by a third. Two services degrade within weeks:
a JVM API with hourly traffic bursts, and a nightly ETL that now misses
its delivery SLA. What did the methodology miss?

### Scenario

Sizing decision input: 14-day CPU averages only. Not consulted: p99/max
utilization, burst timing, memory pressure, queue depth during the ETL
window.

### Options

- A) Nothing was missed — 40% average CPU is definitionally waste
- B) The two services failed because downsizing an instance requires a stop-and-start cycle, and that unplanned reboot corrupted the JVM's heap state and the ETL's checkpoint files; the sizing methodology itself was sound — had operations drained connections and flushed checkpoints before each resize, both services would have kept performing on the smaller instance types
- C) The methodology's only flaw was using 14 days instead of 30
- D) Averages erase exactly the dimension capacity exists for — peaks: the API's burst headroom became queueing (tail latency explodes when utilization approaches saturation), and the ETL's window arithmetic (work ÷ throughput) stopped fitting the night; rightsizing must be sized against peak-window percentiles and completion deadlines, not means

### Answer

D

### Why

Utilization targets are a queueing-theory decision wearing a finance hat:
response time degrades nonlinearly as utilization nears 100%, so the
"waste" in burst headroom is actually purchased latency insurance. Batch
capacity is a deadline calculation, not a utilization one. The defensible
sweep classifies workloads first (latency-sensitive, deadline-bound,
truly elastic) and applies per-class criteria — and it re-checks the
downsized cohort's p99 and SLA attainment, which is how these two would
have been caught in days instead of weeks.

### Why not

- A) The definition ignores time structure; a service at 40% average and
  95% hourly peak is correctly sized, not wasteful.
- B) Instance resizes are routine stop/change/start operations; corruption
  is invented.
- C) A longer averaging window smooths peaks *harder* — it worsens the
  exact error.

### Probe

Finance proposes codifying "no service below 60% average CPU" as
permanent policy with automated enforcement. Which two workload classes
does that policy structurally harm, and what metric would you write into
the policy instead?

## aws-cloud-BR-03-cost-what-breaks-q04

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q04
format: what-breaks
difficulty: 5
tags: [dynamodb, provisioned-vs-ondemand, throttling]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/provisioned-capacity-mode.html
last-verified: 2026-09-26
status: verified
```

### Stem

To escape "unpredictable" on-demand billing, a team moves a DynamoDB table
to provisioned mode sized at 110% of *average* traffic, without
auto scaling ("it reacts too slowly anyway"). The product's usage is
marketing-driven: quiet weeks punctuated by campaign spikes of 8–10×.
What breaks at the next campaign?

### Scenario

Provisioned RCU/WCU at 1.1× average; no auto scaling; burst capacity
covers about 300 seconds of accumulated unused throughput; spike is
sustained for 45 minutes at ~9× average.

### Options

- A) After burst credits drain (~minutes), sustained throttling for the rest of the campaign window — checkout writes fail during the highest-revenue hour; the billing "predictability" was purchased by converting cost variance into availability variance
- B) DynamoDB automatically lifts provisioned limits during demand surges
- C) Nothing breaks — provisioned mode always outperforms on-demand
- D) Throttled requests queue durably inside DynamoDB itself, which holds them in arrival order and works them off as capacity frees up after the spike — the campaign's checkout writes are therefore delayed by minutes rather than lost, an acceptable outcome given the discounted provisioned rate the team locked in

### Answer

A

### Why

The mode choice is a risk-allocation choice: on-demand charges more per
request to absorb variance; provisioned hands the variance back to you.
Fixed provisioning at near-average for a spiky workload is the worst
point on the curve — the campaign profile is the textbook case for
on-demand (or provisioned+auto-scaling with scheduled pre-scaling for
*known* campaign starts). The BR framing: "predictable bill" and
"predictable availability" were traded against each other, and nobody
with revenue accountability was in the room.

### Why not

- B) Provisioned limits move only by your (or auto scaling's) API calls.
- C) Performance per request is identical across modes; capacity
  availability is the entire difference.
- D) Throttling rejects requests (ProvisionedThroughputExceededException);
  retry queues live in your clients, timing out under sustained deficit.

### Probe

Marketing can tell you campaign start times a week ahead, but actual peak
multiplier only to within 3×. Design the capacity strategy that uses that
partial information — and state what residual risk remains and who signs
off on it.

## aws-cloud-BR-03-cost-what-breaks-q05

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q05
format: what-breaks
difficulty: 5
tags: [savings-plans, commitment-sizing, forecast-risk]
source: https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html
last-verified: 2026-09-26
status: verified
```

### Stem

Riding a growth curve, a FinOps team commits to 3-year all-upfront Compute
Savings Plans covering 95% of *projected-in-12-months* compute spend, to
maximize the discount rate. What breaks if the growth forecast misses by
half — and what does the mature commitment strategy look like?

### Scenario

Commitment is $/hour for 3 years, use-it-or-lose-it each hour; actual
compute lands at ~60% of the committed hourly rate; Savings Plans cannot
be sold on any marketplace.

### Options

- A) Roughly 40% of the hourly commitment burns unused every hour for years — an unhedgeable forecast bet; the mature strategy commits in layers (cover the *current* stable baseline ~70–80%, ladder shorter/smaller tranches quarterly as usage proves out, keep the spiky remainder on-demand/Spot)
- B) Nothing breaks — a Compute Savings Plan is an aggregate spending commitment, so hourly commitment that goes unused simply rolls forward and is netted against later hours of heavier usage across the 3-year term; a 50% forecast miss only means the discount is realized more slowly than projected, not that any of it is lost
- C) AWS refunds unused commitment at each anniversary
- D) The plan auto-converts to Reserved Instances, which can be resold

### Answer

A

### Why

A commitment is a short position on your own forecast error: the discount
is payment for absorbing utilization risk, and committing to *projected*
rather than *demonstrated* baseline moves that risk from AWS's side of the
table to yours at maximum size and duration. Laddered tranches convert one
big irreversible bet into a sequence of small reversible ones — the same
discount asymptotically, a fraction of the downside. Commitment
utilization and coverage are the two dials to watch, and 100% coverage is
a red flag, not a goal.

### Why not

- B) The commitment applies per hour; unused portions expire hourly,
  which is the entire mechanism of the loss.
- C) Beyond a short return window for recent small purchases ($100/hour or
  less, within seven days and the same calendar month), nothing is
  refunded — and never at anniversaries.
- D) No such conversion exists, and the RI Marketplace path (Standard RIs
  only) was forfeited by choosing SPs — worth knowing as the one
  liquidity difference between the instruments.

### Probe

The CFO argues the 3-year all-upfront rate is 8 points better and the
company "will obviously keep growing." What data would you put in front
of the decision, and at what growth-confidence level does the CFO's
position actually become right?

## aws-cloud-BR-03-cost-what-breaks-q06

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q06
format: what-breaks
difficulty: 5
tags: [cloudwatch, observability-cost, logging-volume]
source: https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CloudWatchLogsConcepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

To control an observability bill that reached 15% of total AWS spend, a
platform team cuts hard: debug/info logs dropped at the agent fleet-wide,
custom metrics culled to a minimal set, X-Ray sampling to 0.1%, log
retention to 3 days. Which failure arrives next, and what is the mature
cost-control frame it violates?

### Scenario

Next sev-1: a payment defect that manifested intermittently over 5 days;
the relevant traces were sampled out, the diagnostic logs were dropped at
source, and everything older than 3 days is gone.

### Options

- A) The cuts break CloudWatch itself, which requires minimum ingestion volumes
- B) Incident diagnosis collapses — MTTR balloons because the telemetry needed was never captured or already deleted; the violated frame is that observability spend is insurance priced against incident cost, so cuts must be *differential*: high-value signals (errors, payment paths, tail latency) keep full fidelity while noise is tiered, sampled, and routed to cheap storage
- C) Nothing fails — 3 days always covers any incident's investigation window
- D) The failure is contractual: AWS requires debug logging for support cases

### Answer

B

### Why

Uniform cuts treat all telemetry as equally worthless, but telemetry
value is wildly skewed: a payment-path error trace is worth six orders of
magnitude more than a healthy request's debug line. The defensible
program tiers by signal value — tail-based sampling (keep 100% of error/
slow traces, sample the healthy ones), retention by log class, Infrequent
Access log tiers and S3 archival for the long tail — often reaching the
same bill reduction while *keeping* the incident-critical fidelity. Cost
per incident-hour avoided is the metric, not GB ingested.

### Why not

- A) No minimum ingestion exists.
- C) Intermittent and slow-burn defects routinely exceed 3 days; the
  scenario is the common case, not the edge.
- D) No such AWS requirement exists; the stakes are internal.

### Probe

Your tail-based sampling keeps all error traces — but the payment defect
produced *successful-looking* responses with wrong amounts. What sampling
or detection strategy catches the class of failure that doesn't error?

## aws-cloud-BR-03-cost-what-breaks-q07

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q07
format: what-breaks
difficulty: 5
tags: [single-az, data-transfer, resilience-tradeoff]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/availability-zones.html
last-verified: 2026-09-26
status: verified
```

### Stem

To eliminate cross-AZ data transfer charges (a real six-figure line for
their chatty workload), a team consolidates production into a single AZ:
"AZ failures are rare, and the transfer savings are guaranteed." Evaluate
the trade the way a bar-raiser would — what breaks, with what
probability structure, and what was the middle path?

### Scenario

Entire production stack in one AZ; the transfer saving is ~$1.4M/year;
an AZ-impacting event of some hours occurs roughly on the order of once
per several years; the product's outage cost is ~$800K/hour.

### Options

- A) The consolidation is sound — rare events can be ignored in financial planning
- B) The trade swaps a certain, bounded saving for an uncapped tail loss — a single multi-hour AZ event wipes out years of savings, and the *middle path* (zone-aware routing keeping chatty traffic local while remaining multi-AZ) captures most of the saving with none of the tail; taking the naked single-AZ bet also forfeits the recovery story during gray failures, not just clean outages
- C) Single-AZ is impossible; AWS requires production workloads to span two AZs
- D) The break is that data transfer within one AZ is billed identically to cross-AZ, so nothing was saved

### Answer

B

### Why

This is expected-value reasoning with fat tails: $1.4M/year certain
saving versus a plausible multi-hour event at $800K/hour — one 5-hour
event in 3 years puts the bet underwater, before counting reputational
and SLA-credit costs, and the *variance* alone is disqualifying for
revenue-critical systems. The bar-raising move is refusing the false
binary: zone-affinity engineering (same-AZ routing preferences, zonal
services, cross-AZ only for replication and failover) attacks the cost
driver directly while keeping the fault boundary. Cost optimizations that
narrow fault isolation need an expected-loss model, not a savings
screenshot.

### Why not

- A) "Rare" times "catastrophic" is exactly what expected-loss analysis
  exists for; ignoring tails is how the bet looks good.
- C) No such AWS requirement exists — the choice is real, which is why
  the reasoning matters.
- D) Same-AZ transfer over private IPs is free; the saving is real, which
  is what makes the trap seductive.

### Probe

Your zone-aware middle path still pays cross-AZ for database replication
— the largest remaining transfer item. An engineer proposes async
replication batched hourly to cut it 80%. What did they just re-trade,
and against which metric from your DR policy?

## aws-cloud-BR-03-cost-what-breaks-q08

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q08
format: what-breaks
difficulty: 4
tags: [autoscaling, scale-in, cost-vs-stability]
source: https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Chasing utilization, a team sets target tracking at 85% CPU with
aggressive scale-in (short cooldowns, no scale-in protection, small
minimum). The service's traffic is noisy. What operational pathology
appears, and what is its signature in the metrics?

### Scenario

Noisy traffic around the 85% target; instances take ~4 minutes to warm
(JIT, caches, connection pools); scale-in triggers on brief dips.

### Options

- A) The ASG refuses targets above 80%, so the configuration is rejected
- B) Nothing — target tracking is a closed-loop controller with built-in damping, so it mathematically converges on the setpoint and prevents oscillation at any target including 85%; the short cooldowns simply let it converge faster, and noisy traffic is precisely the input class the algorithm was designed to smooth, which is why AWS recommends it over step scaling for spiky workloads
- C) Scale-in permanently outruns scale-out until the fleet reaches zero
- D) Flapping: the group scales in on every dip, then scales out into the next burst, so a rolling fraction of the fleet is always cold — the signature is oscillating instance counts with p99 latency spikes correlated to scale-out events (cold instances serving traffic), plus elevated churn costs eating the utilization savings

### Answer

D

### Why

High targets on noisy signals leave no noise margin: the controller reads
every dip as excess capacity, but each scale-in/scale-out round trip
pays the warm-up tax in user-facing latency. The mature configuration
prices instance warm-up into the loop — lower target (headroom = noise
buffer), longer scale-in evaluation than scale-out (asymmetric response),
warm-up periods/warm pools, and scale-in protection for stateful members.
Utilization percentage is not the objective function; cost per request
*at SLO* is.

### Why not

- A) No such target ceiling exists.
- B) Target tracking damps but cannot defeat a target set inside the
  signal's noise band with cold-start lag in the loop.
- C) Target tracking scales in only while measured utilization is below
  target; load pushes back — the pathology is oscillation, not collapse.

### Probe

A teammate proposes solving the flapping by setting minimum capacity to
peak size — "stability through overprovisioning." Under what workload
economics is that actually the right answer, and when is a warm pool
strictly better?

## aws-cloud-BR-03-cost-what-breaks-q09

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q09
format: mcq
difficulty: 5
tags: [finops, unit-economics, cost-culture]
source: https://docs.aws.amazon.com/whitepapers/latest/cost-optimization-laying-the-foundation/cost-optimization-laying-the-foundation.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two quarters of top-down cost-cutting mandates ("every team cuts 20%")
have produced: deferred capacity that caused two incidents, teams hoarding
oversized commitments they fear losing, and a platform team gaming the
showback by shifting costs to shared accounts. What is the structural
diagnosis a bar-raiser would give?

### Options

- A) The cuts were too small — a 40% uniform mandate would have overcome the gaming
- B) The showback system needs stricter auditing; the incentives are otherwise sound
- C) The org optimizes absolute spend instead of unit economics — without cost-per-transaction/customer as the metric and without the spending team owning both the bill and the SLO consequences, uniform cuts reward cost-shifting and punish honest sizing; the fix is attributed unit costs, budgets owned by teams, and efficiency targets expressed per unit of business output
- D) Cost optimization is inherently incompatible with reliability engineering: every dollar removed from the bill is headroom removed from the architecture, so a 20% cut buys roughly 20% more incident exposure however it is allocated; the two incidents were the predictable price of the mandate, the commitment hoarding and showback gaming are mere side effects, and the only honest fix is for leadership to choose which of the two goals the organization actually holds

### Answer

C

### Why

Uniform percentage mandates are a control system with the wrong setpoint:
absolute spend falls while spend *per unit of value* can worsen, and every
actor's dominant strategy becomes making cost land in someone else's
bucket. Unit economics realigns it — a team whose cost-per-order falls
while volume grows is winning even as its bill rises, and pairing budget
ownership with SLO ownership makes "defer capacity, cause incidents" a
loss on the owner's own ledger. Growth with efficiency, not shrinkage, is
what the cloud bill is supposed to buy.

### Why not

- A) Scaling a broken incentive scales its gaming; the failure is
  structural, not insufficiently forceful.
- B) Auditing the showback polices symptoms; the incentive to shift costs
  survives any audit regime that keeps uniform mandates.
- D) The incidents came from *how* cuts were allocated, not from
  optimization existing — well-run programs improve both.

### Probe

Name the first three unit metrics you would define for a B2B SaaS with a
free tier — and which one you would refuse to publish company-wide, and
why.

## aws-cloud-BR-03-cost-what-breaks-q10

```yaml
id: aws-cloud-BR-03-cost-what-breaks-q10
format: order-steps
difficulty: 4
tags: [cost-incident, runaway-spend, response-process]
source: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/manage-ad.html
last-verified: 2026-09-26
status: verified
```

### Stem

Cost Anomaly Detection fires at 09:40: spend is running 12× baseline since
roughly 02:00, cause unknown. Order the response.

### Steps

- A) Attribute the anomaly: Cost Explorer / CUR by service, account, usage type, and tag to find the driver (a runaway job? leaked credentials mining crypto? a misconfigured retry loop?)
- B) Stop the bleeding with a reversible action scoped to the identified driver (kill the job, disable the key, cap the concurrency) — reversible beats perfect
- C) Decide security vs. accident: if the driver is unrecognized usage (new Regions, unfamiliar services), pivot to the credential-compromise runbook immediately
- D) Quantify and communicate: damage so far, run-rate if unaddressed, owner and ETA to stakeholders
- E) Close the loop: postmortem the gap (why 7+ hours undetected? missing budget alarm? absent concurrency limit?) and add the guardrail that catches the class, not the instance

### Answer

A, C, B, D, E

### Why

Attribution comes first because the stop-action depends entirely on the
driver — and the security fork (C) must be evaluated *before* remediation,
since a compromise means containment procedures, evidence preservation,
and different urgency (killing one miner while the attacker holds
credentials fixes nothing). Cost incidents are incidents: same discipline
— stabilize with reversible moves, communicate run-rate honestly, and fix
the detection gap rather than just the instance. The 7.5-hour detection
lag is itself a finding: anomaly detection lags spend, so hard limits
(budget actions, service quotas, concurrency caps) are the real first
line.

### Probe

Which three preventive guardrails would have capped this incident at
under $1,000 — and what legitimate workload pattern does each one risk
breaking?
