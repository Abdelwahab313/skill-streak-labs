---
lesson: sre-BR-01-slo-target-defense
title: "SLO targets: defend your choice"
skill: sre
track: slos-budgets
level: BR
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items, Python 3 for computations; concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## sre-BR-01-slo-target-defense-q01

```yaml
id: sre-BR-01-slo-target-defense-q01
format: mcq
difficulty: 4
tags: [target-selection, risk-tolerance, feature-velocity]
source: https://sre.google/sre-book/embracing-risk/
last-verified: 2026-09-28
status: verified
```

### Stem

You set the availability target of a free consumer photo app at 99.5% for
its launch year; product wants 99.9%. Which argument best defends 99.5%?

Constraints: launch phase, 4 developers shipping 5 releases a week; no
revenue yet; the closest competitor publishes no SLO.

### Options

- A) At 0.5% errors the service sits inside the 0.01–1% background error rate of ISPs, so users see the errors as their own network's
- B) In this phase of the product's life rapid feature development matters more than the extra nine, as it did for YouTube in 2006
- C) Each extra nine costs roughly 100× the previous increment, so 99.9% would cost the team most of its year
- D) The value of the extra nine is revenue × 0.4%, which for this app rounds to nothing and cannot pay for the work

### Answer

B

### Why

The embracing-risk chapter places a service on the risk continuum by its
business phase: YouTube got "a lower availability target than for our
enterprise products because rapid feature development was correspondingly
more important" while it was still changing and growing. With 5 releases a
week from 4 developers, budget for change is the point of the target. The
Probe's answer is in the same chapter: paying enterprise customers depend on
the service for their work, so Apps for Work carries a 99.9% external target,
a stronger internal one, and contract penalties.

### Tradeoffs

- A) breaks at the direction of the argument — the chapter says errors fall into the noise once they are driven below the ISP background rate, and 0.5% sits inside that band, not under it.
- B) fits — accept: about 3.6 hours of unavailability a month that product must be willing to explain, and a target to revisit once users start paying.
- C) wins when the cost of the next nine has been estimated for this system — the 100× figure describes increments at high reliability, and here nobody has costed 99.9%.
- D) wins when revenue per request is known, as for Ads — here there is no revenue, so the calculation says nothing either way.

### Probe

Eighteen months later the app sells team plans to businesses on annual
contracts; what changes in the argument?

## sre-BR-01-slo-target-defense-q02

```yaml
id: sre-BR-01-slo-target-defense-q02
format: predict-output
difficulty: 4
tags: [cost-benefit, availability-value, equal-value-requests]
source: https://sre.google/sre-book/embracing-risk/
last-verified: 2026-09-28
status: verified
```

### Stem

Finance asks whether the storefront should move from 99.5% to 99.9% at a
cost of one engineer-quarter and a second database replica. This model
follows the SRE book's calculation; what does it print?

Constraints: $4M revenue a quarter; every request carries the same value; the
cost figure is per quarter.

### Code

```python
revenue_q = 4_000_000            # revenue per quarter, equal value per request
current, proposed = 0.995, 0.999
gain = proposed - current
value = revenue_q * gain
cost = 150_000                   # one engineer-quarter plus a second database replica
print(f"availability gain={gain:.3%} value=${value:,.0f} cost=${cost:,} verdict={'fund' if value > cost else 'do not fund'}")
```

### Options

- A) `gain=0.400% value=$1,600,000` and `verdict=fund`, since the gain is 0.4 of the revenue
- B) `gain=0.004% value=$160` and `verdict=do not fund`, since the gain is four thousandths of a percent of revenue
- C) `gain=0.400% value=$64,000` and `verdict=do not fund`, once the quarter's value is annualised
- D) `gain=0.400% value=$16,000` and `verdict=do not fund`, since the extra nine recovers 0.4% of revenue

### Answer

D

### Why

The SRE book's example is revenue × the availability increase: $1M × 0.0009
= $900 for 99.9% → 99.99%, and the nine is worth funding only when it costs
less than that. Here 0.004 × $4M = $16,000 a quarter against $150,000, so the
model says no. The Probe's answer is the model's own caveat: it assumes "each
request has equal value"; when failures cluster on checkout requests worth
many times an average page view, the value of the nine rises with that
multiple and the verdict can flip.

### Why not

- A) Multiplies by 0.4 instead of 0.004; the gain is four tenths of a percent of revenue.
- B) Drops two orders of magnitude, reading 0.004 as 0.004%.
- C) Annualises the value but not the cost; both are per quarter in the script.

### Verified-output

```
availability gain=0.400% value=$16,000 cost=$150,000 verdict=do not fund
```

Python 3.13.11 (darwin/arm64); cross-checked as 4,000,000 × 0.004 = 16,000.

### Probe

The outages so far have all hit the checkout path at peak hour, where a
request is worth about 200 page views; does the verdict hold?

## sre-BR-01-slo-target-defense-q03

```yaml
id: sre-BR-01-slo-target-defense-q03
format: what-breaks
difficulty: 5
tags: [current-performance, redesign-room, overachieving]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-28
status: verified
```

### Stem

Your API measured 99.993% last quarter, and product proposes writing 99.99%
into the SLO "since we already meet it"; you want to keep 99.9%. Which
choice defends against the proposal?

Constraints: next quarter's migration to a cheaper datastore is estimated to
cost 25 minutes of partial errors at cutover; users are worldwide consumers
with no maintenance window; the error budget policy freezes releases when
the target is missed.

### Scenario

Under 99.99% the 30-day budget is 4.3 minutes; the cutover alone would miss
the target and freeze releases for the rest of the window.

### Options

- A) Keep 99.9%, whose 43-minute budget holds the cutover, and spend some surplus deliberately so clients cannot build on it
- B) Adopt 99.99% now and postpone the migration until the design can cut over in under 4 minutes
- C) Adopt 99.95% as a midpoint, with a 21.6-minute budget that leaves room for smaller changes
- D) Adopt 99.99% but announce the cutover as planned maintenance and exclude that maintenance window from the SLI measurement

### Answer

A

### Why

The SLO chapter's first rule for targets is "don't pick a target based on
current performance", because adopting measured values "may lock you into
supporting a system that requires heroic efforts to meet its targets, and
that cannot be improved without significant redesign"; a target with a
43-minute budget is what lets the migration happen. The Probe's answer is the
chapter's "don't overachieve": since users build on delivered performance,
keep a safety margin internally but exercise the published budget, as Chubby
does with planned outages, so no client comes to depend on 99.993%.

### Tradeoffs

- A) fits — accept: a published target below what the system delivers today, and a deliberate spend of budget that will look odd on a dashboard. The migration fits inside the budget with room for a bad release.
- B) breaks at the migration — the cheaper design is the reason for the quarter, and a 4-minute budget forbids the cutover indefinitely, which is the lock-in the chapter warns about.
- C) wins when the cutover is expected to cost under 20 minutes — here the estimate is 25, over a 21.6-minute budget, so the midpoint freezes releases the same way.
- D) wins when users accept announced windows, as the Ads Frontend's business-hours customers did — here consumers use the service around the clock, so the window is an outage by another name.

### Probe

Three client teams already assume the 99.993% they have been getting; how
do you stop them building on it without tightening the SLO?

## sre-BR-01-slo-target-defense-q04

```yaml
id: sre-BR-01-slo-target-defense-q04
format: debug-snippet
difficulty: 4
tags: [sli-implementation, measurement-point, coverage]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate's SLO document reports 99.97% for a month in which the load
balancer returned 502 for 40 minutes while every application task was
healthy. What is the defect in the specification?

### Code

```
SLO: checkout availability
SLI:  ratio of requests answered with a non-5xx status
      measured from the checkout application's request log
target: 99.9% over a rolling 4 weeks
excluded: requests that never produced an application log line
```

### Options

- A) Non-5xx should be 2xx only, so that 4xx responses count as failures against the target
- B) A rolling 4-week window should be a calendar month so that finance reporting lines up
- C) The SLI is measured behind the load balancer, so failures in front of the application are not counted
- D) The log-based SLI counts retries as separate requests, inflating the denominator and hiding the failures

### Answer

C

### Why

The workbook's SLI implementations for the same specification differ in
quality and coverage: application logs, load balancer metrics, black-box
probes and client instrumentation, and its own example picks the load
balancer because it is "closer to the user's experience than those from the
application server's logs". A 502 produced at the balancer never reaches the
application, and this specification then excludes it explicitly, which is
how 40 minutes of failure became 99.97%. The Probe's answer is the next step
on the same axis: the balancer still misses DNS, CDN and client-side
failures, so the fullest measure is taken in the client.

### Why not

- A) The workbook counts 5xx against the SLO and treats everything else as success; 4xx mostly reflect what the user asked for.
- B) Rolling windows keep an outage at the end of a month from being forgotten the next day; the window is not the source of the 40 missing minutes.
- D) A retry is a real request that a user waited for; counting it is correct, and it does not explain missing failures.

### Probe

The team moves the SLI to the load balancer; what still fails without
appearing in it?

## sre-BR-01-slo-target-defense-q05

```yaml
id: sre-BR-01-slo-target-defense-q05
format: order-steps
difficulty: 4
tags: [first-slo, iteration, target-setting]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is setting the first SLO for a service that has run for two years
without one. Order the work so the target you publish can be defended.

### Steps

- A) Decide who the users are and which of their journeys matter
- B) Set a target loose enough to tighten later, owned by the product owner
- C) Measure current performance on the chosen SLIs as a baseline
- D) Choose a few SLIs shaped as good events over total events
- E) Review the SLO on a schedule and change it as the measurements improve

### Answer

A, D, C, B, E

### Why

The workbook starts from the users whose happiness the SLO stands for, then
picks a handful of ratio SLIs, then measures: current performance "can be a
good place to start if you don't have any other information", provided it
does not become the target by default. The SRE book's "perfection can wait"
favours a loose target that is tightened over a strict one that must be
relaxed, and ownership sits with whoever can trade velocity for reliability.
The Probe's answer is the workbook's decision matrix: with the SLO met and
toil low, low customer satisfaction is the signal to tighten.

### Probe

Six months in, the SLO is met every month; what evidence would make you
tighten it?

## sre-BR-01-slo-target-defense-q06

```yaml
id: sre-BR-01-slo-target-defense-q06
format: what-breaks
difficulty: 4
tags: [sla-margin, internal-slo, service-credits]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-28
status: verified
```

### Stem

Your API's contract promises 99.9% a month with 10% service credits below
it. You chose an internal SLO of 99.95% with alerts on the internal number;
a colleague calls the margin wasted budget. Which choice do you defend?

Constraints: the worst month so far held one 40-minute outage; on-call
reaches a page within 15 minutes; product will not renegotiate the contract
this year.

### Scenario

Under an internal SLO equal to the contract, the first alert that the month
is at risk arrives when credits are already owed.

### Options

- A) Set the internal SLO to 99.9%, the contract number, so that the team spends the full budget the customers were promised
- B) Keep 99.95% internally so chronic problems trip an alert while 21 minutes of margin remain before credits
- C) Set the internal SLO to 99.99% so that a single 40-minute outage cannot bring the month near the contract
- D) Raise the contract to 99.95% to match the internal target, since the service already delivers it

### Answer

B

### Why

The SLO chapter's "keep a safety margin" is exactly this: "a tighter
internal SLO than the SLO advertised to users gives you room to respond to
chronic problems before they become visible externally", and to make
reimplementations that trade performance for cost. A 40-minute outage is
0.09% of a month, so at 99.95% the team learns it is halfway to credits with
time to act. The Probe's answer is the chapter's other tactic: the unspent
margin invites over-reliance, so exercise it by throttling or planned
degradation rather than letting clients build on 99.95%.

### Tradeoffs

- A) wins when the contract carries no credits and the team wants the whole promised budget for change — here credits start at 99.9%, so with nothing between the alert and the contract the month is already in credit territory when the team finds out.
- B) fits — accept: the team acts as if the budget were half its contractual size, and the last 0.05% is never spent on features.
- C) wins when the service's worst months cost under 4 minutes — here one historical outage is ten times that, so 99.99% is a standing emergency.
- D) breaks at the historical outage — 40 minutes exceeds a 99.95% contract's 21.6-minute budget, so a repeat now costs credits it did not before.

### Probe

The margin is never spent; what stops clients from building on the 99.95%
they observe?

## sre-BR-01-slo-target-defense-q07

```yaml
id: sre-BR-01-slo-target-defense-q07
format: cloze-config
difficulty: 4
tags: [latency-grades, histogram-buckets, prometheus-rules]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your latency SLO has two grades, 90% of requests under 100 ms and 99% under
400 ms, and you are writing the recording rule for the tail grade. Fill in
the bucket boundary it reads.

Constraints: the histogram has buckets at 0.1, 0.2, 0.4 and 1 seconds; the
alert below compares the tail grade's ratio with 0.99.

### Config

```yaml
groups:
  - name: latency-slo
    rules:
      - record: job:slo_latency_tail_good:ratio_rate5m
        expr: |
          sum by (job) (rate(http_request_duration_seconds_bucket{job="api", le="____"}[5m]))
          /
          sum by (job) (rate(http_request_duration_seconds_count{job="api"}[5m]))
      - alert: LatencyTailGradeMissed
        expr: job:slo_latency_tail_good:ratio_rate5m{job="api"} < 0.99
        labels:
          severity: page
```

### Answer

`0.4`

### Why

A latency SLI in the workbook is the proportion of requests faster than a
threshold, and a cumulative histogram bucket `le="0.4"` counts exactly the
requests that took 400 ms or less; dividing by the count gives the tail
grade's ratio, compared with its 99% target. The Probe's answer is the
workbook's reason for two grades: "if 90% of users' requests return within
100 ms, but the remaining 10% take 10 seconds, many users will be unhappy",
so one grade guards the typical request and the other the tail, and a single
tail target would let the typical request slow to 390 ms unnoticed.

### Verified-output

```
Checking latency_grade.yml
  SUCCESS: 2 rules found
```

promtool 3.15.0 (prom/prometheus image, linux/arm64), with `0.4` filled in.

### Probe

Product asks why the SLO is not simply "p99 under 400 ms"; what does the
two-grade form catch that the single tail target misses?

## sre-BR-01-slo-target-defense-q08

```yaml
id: sre-BR-01-slo-target-defense-q08
format: what-breaks
difficulty: 4
tags: [hundred-percent, bucketing, slo-ownership]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Product wants the payments service's SLO written as "no failed payment,
ever". What do you propose instead?

Constraints: the service handles capture, refunds and statement downloads on
the same API; 4 releases a week; no contract mandates a number; the error
budget policy freezes releases on a miss.

### Scenario

In the first week under a 100% target a deploy returned one 502; the policy
froze releases, and no one was empowered to decide when to lift the freeze.

### Options

- A) Keep the 100% target but limit it to the capture endpoint and exempt the rest
- B) Set 99.99% for every endpoint of the service, owned by product with a written budget policy
- C) Set 99.99% for capture and 99.9% for refunds and statements, owned by product with a written budget policy
- D) Set 99.999% for capture, since payments are the one path where users tolerate no errors

### Answer

C

### Why

The workbook's case against 100% is that the budget is zero: "an SLO of
100% means you only have time to be reactive", and any target below it
"needs to be owned by someone in the organization who is empowered to make
tradeoffs between feature velocity and reliability". Its bucketing advice
then gives each class its own target, so capture is guarded at 99.99% while
statement downloads keep a budget for the same 4 releases a week. The Probe's
answer is that ownership clause: the product owner, not the on-call, decides
to relax or hold a target after a bad quarter.

### Tradeoffs

- A) breaks at the first capture error — a single 502 on the guarded endpoint is a miss with no budget to absorb it, so the freeze returns and still has no owner.
- B) wins when every endpoint has the same user impact — here a failed statement download and a failed capture cost users very differently, and one number spends capture's budget on downloads.
- C) fits — accept: two SLIs to run and a budget policy that product must actually enforce, with a 4.3-minute monthly budget on capture.
- D) wins when a contract demands it and every capture change is canaried at 1% with automated rollback — here no contract exists, and a 26-second budget cannot carry 4 releases a week.

### Probe

Capture misses 99.99% for two months running; who decides whether to lower
it, and on what?

## sre-BR-01-slo-target-defense-q09

```yaml
id: sre-BR-01-slo-target-defense-q09
format: predict-output
difficulty: 4
tags: [budget-consumption, outage-shapes, user-impact]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is comparing two incidents against the checkout budget: a
20-minute full outage, and a week of 0.5% errors from a bad cache node. What
does this model print for the two?

Constraints: 2,000 requests per second; 99.9% over 28 days.

### Code

```python
rps, days, slo = 2000, 28, 0.999
total = rps * 86400 * days
budget = total * (1 - slo)
outage = rps * 20 * 60                       # 20 minutes of 100% errors
drizzle = rps * 86400 * 7 * 0.005            # 0.5% errors for a week
print(f"budget={budget:,.0f} errors")
print(f"outage: {outage:,} errors = {outage/budget:.0%} of budget")
print(f"drizzle: {drizzle:,.0f} errors = {drizzle/budget:.0%} of budget")
```

### Options

- A) outage 50% and drizzle 12.5%, since 0.5% for a week is a twentieth of the outage rate
- B) outage 5% and drizzle 125%, since 20 minutes is 0.05% of the window
- C) outage 50% and drizzle 50%, since both incidents are a quarter of the window at their rates
- D) outage 50% and drizzle 125%, since the week of 0.5% errors is a quarter of the window at five times the budget rate

### Answer

D

### Why

The budget is 0.1% of 4.84 million requests; 20 minutes of full failure is
2.4 million errors, half of it, while 0.5% errors over a quarter of the window
is 5× the budget rate for a quarter of the time, 125%. The workbook computes
incident size the same way, an outage's errors over the budget, and its
footnote is the Probe's answer: a four-hour outage every 30 days "would
probably result in fewer unhappy users" than a constant 0.5% error rate, "but
our error budget treats them the same", because the budget is an
approximation of user satisfaction, not a measurement of it.

### Why not

- A) Divides the drizzle by twenty as if the two ran for the same time; the drizzle runs for a week and the outage for 20 minutes.
- B) Compares the outage's duration with the window instead of its errors with the budget; a full outage burns at 1,000× the budget rate.
- C) Assumes matching totals; the drizzle's rate is a fifth of a percent, but it runs 500 times longer than the outage.

### Verified-output

```
budget=4,838,400 errors
outage: 2,400,000 errors = 50% of budget
drizzle: 6,048,000 errors = 125% of budget
```

Python 3.13.11 (darwin/arm64); the outage share was cross-checked as 2,000 × 1,200 / 4,838,400 = 0.496.

### Probe

Users would rather have which of the two, and why does the budget not say
so?

## sre-BR-01-slo-target-defense-q10

```yaml
id: sre-BR-01-slo-target-defense-q10
format: mcq
difficulty: 4
tags: [slo-decision-matrix, tightening, customer-satisfaction]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your search API has met its 99.9% SLO for four quarters, its on-call handles
about one page a month, and the quarterly survey shows customers unhappy
with search reliability. What do you do with the SLO?

Constraints: the SLI is measured at the load balancer and has been reviewed;
alerts have fired only on real incidents; the team follows the workbook's
SLO decision matrix.

### Options

- A) Tighten the SLO to 99.95% so the budget reflects what customers already expect
- B) Loosen the SLO to 99.5% so the team can ship more features that address the complaints
- C) Reduce alert sensitivity so that the on-call is paged less and has time for user research
- D) Relax the release gates and ship faster, since the SLO is met and toil is low

### Answer

A

### Why

The workbook's SLO decision matrix reads three dimensions: with the SLO met,
toil low and customer satisfaction low, the action is "tighten SLO", because
a met SLO that leaves customers unhappy is set below what they need. The
Probe's answer is the same table: with toil high instead, the row Met / High /
Low still tightens, while Met / High / High reduces alert sensitivity if the
pages are false positives and otherwise loosens temporarily while fixing the
product.

### Tradeoffs

- A) fits — accept: a smaller budget for releases and a higher bar on-call must hold. The target moves toward what customers already expect.
- B) wins when the SLO is missed and customers are nonetheless satisfied, the matrix's "loosen" row — here it is met and they are not.
- C) wins when pages are false positives producing high toil — here one page a month, all real, so sensitivity is not the problem.
- D) wins when customers are satisfied and the met SLO leaves room to move faster — here the survey says the opposite.

### Probe

Suppose the on-call were also drowning in pages; does the answer change?
