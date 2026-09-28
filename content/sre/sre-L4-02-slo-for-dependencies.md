---
lesson: sre-L4-02-slo-for-dependencies
title: SLOs across dependencies
skill: sre
track: slos-budgets
level: L4
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items, Python 3 for computations; concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L4-02-slo-for-dependencies-q01

```yaml
id: sre-L4-02-slo-for-dependencies-q01
format: predict-output
difficulty: 4
tags: [composite-availability, critical-dependencies, serial-chain]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your checkout calls auth, inventory and a payments gateway in series, each a
critical dependency, and the team's own code is assumed perfect. What does
this model print?

Constraints: the three published SLOs are 99.9%, 99.9% and 99.5%; failures
are independent.

### Code

```python
deps = {"auth": 0.999, "inventory": 0.999, "payments-gateway": 0.995}
composite = 1.0
for name, a in deps.items():
    composite *= a
budget_min = (1 - composite) * 30 * 24 * 60
print(f"composite={composite:.6f} ({composite:.2%})")
print(f"unavailability budget over 30d = {budget_min:.0f} min")
```

### Options

- A) `composite=0.997667 (99.77%)` and 101 min, the mean of the three targets
- B) `composite=0.995000 (99.50%)` and 216 min, the weakest dependency's target
- C) `composite=0.999000 (99.90%)` and 43 min, the strongest dependency's target
- D) `composite=0.993011 (99.30%)` and 302 min, the product of the three targets

### Answer

D

### Why

A critical dependency is one whose unavailability makes your service
unavailable, so the checkout is up only when all three are, and independent
probabilities multiply: 0.999 × 0.999 × 0.995 = 0.993011, about 99.30%,
which is 302 minutes of allowed unavailability in 30 days before the team's
own code fails once. The workbook's rule follows: a critical dependency's
guarantee must be at least as high as the dependent action's, and a chain
of them sits below the weakest link.

### Why not

- A) Averages the targets; a chain fails when any link fails, so it is worse than every link.
- B) Takes the weakest link alone, which holds only if the other two never fail while it is up.
- C) Takes the strongest link, as if the other two were not in the request path.

### Verified-output

```
composite=0.993011 (99.30%)
unavailability budget over 30d = 302 min
```

Python 3.13.11 (darwin/arm64); cross-checked as 1 − (0.001 + 0.001 + 0.005) = 0.993, within rounding of the product.

## sre-L4-02-slo-for-dependencies-q02

```yaml
id: sre-L4-02-slo-for-dependencies-q02
format: mcq
difficulty: 4
tags: [engineer-around, graceful-degradation, dependency-gap]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Product has set the browse-and-add-to-cart journey at 99.95%, and the
inventory service it depends on for stock counts publishes 99.9%. What do you
do?

Constraints: the inventory team says its target will not change this year;
stock shown on product pages may be up to 10 minutes stale; the journey has
no other critical dependency below 99.99%.

### Options

- A) Ask the inventory team to commit to 99.95% for the endpoints the journey calls
- B) Deploy the inventory service in a second zone and count the pair as 99.9999%
- C) Serve product pages from a stock cache with a 10-minute TTL and degrade when inventory is down
- D) Lower the journey's target to 99.9% so that it matches the published target of the dependency it cannot exceed

### Answer

C

### Why

The workbook's answer to a critical dependency that cannot reasonably provide
the availability a journey needs is to engineer around it: use a different
component or "add sufficient defenses (caching, offline store-and-forward
processing, graceful degradation, etc.)". With a 10-minute staleness
allowance, a cache turns inventory from a critical dependency into one whose
outage costs freshness, so its 99.9% no longer caps the journey.

### Tradeoffs

- A) wins when the owning team can take on the tighter target and manage it as its own SLO — here it has declined for the year.
- B) breaks at the first shared failure domain — the workbook warns the two instances share dependencies, control planes and fate, so the multiplied number is "deceptive".
- C) fits — accept: stock counts on product pages lag by up to 10 minutes and the cache is one more component to run. Inventory unavailability no longer fails the journey.
- D) wins when product accepts that the journey is bounded by inventory — here product set 99.95%, and a defense makes it reachable.

## sre-L4-02-slo-for-dependencies-q03

```yaml
id: sre-L4-02-slo-for-dependencies-q03
format: debug-snippet
difficulty: 4
tags: [dependency-table, composite-availability, unreachable-target]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate's SLO review for the checkout API concludes "every dependency is
at or above our target, so 99.9% is safe". What is wrong with the table?

Constraints: every listed dependency is critical; the API's own failures
are not yet in the table.

### Code

```
service          SLO      critical   note
checkout API     99.90%   target     measured at the load balancer
  auth           99.90%   yes        token check on every request
  orders-db      99.95%   yes        one primary, one region
  session-cache  99.90%   yes        cart lives here, no fallback
  platform       99.90%   yes        cluster ingress and nodes
verdict: each dependency >= 99.90%, target is safe
```

### Options

- A) The critical dependencies multiply to 99.65%, under the 99.9% target, so the target fails before any bug of the API's own counts
- B) The platform row should be removed, because the API runs on the platform rather than making requests to it
- C) The session cache should be marked non-critical, since a cache by definition has the database behind it
- D) A row for the API's own code at 99.99% should be added, which brings the composite back up to 99.9%

### Answer

A

### Why

The check "each dependency is at least our target" is the wrong test: the API
is up only when all four are, so their availabilities multiply, 0.999 ×
0.9995 × 0.999 × 0.999 = 0.9965, and the API cannot reach 99.9% even with
perfect code. The workbook's rule is that each critical dependency must be at
least as reliable as the dependent action, and a chain of them needs more;
the fix is to loosen the target, make dependencies non-critical with
defenses, or get tighter commitments.

### Why not

- B) A platform whose unavailability takes the API down is a critical dependency by the workbook's definition, whatever the direction of the calls.
- C) Criticality is about behaviour, not category; the note says the cart lives there with no fallback, so an outage fails the journey.
- D) Multiplying by another factor below one lowers the composite further, to 99.64%; own failures spend budget, they do not add any.

### Verified-output

```
product=0.99650 target=0.999 gap=+0.00250
approx 1-sum: 0.9965
```

Python 3.13.11 (darwin/arm64): the product of the four listed targets, and the same figure as one minus the sum of their unavailabilities.

## sre-L4-02-slo-for-dependencies-q04

```yaml
id: sre-L4-02-slo-for-dependencies-q04
format: cloze-config
difficulty: 4
tags: [budget-allocation, dependency-burn, prometheus-rules]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your checkout errors carry a `cause` label, and you have agreed with the
inventory team that its failures may spend 40% of the checkout budget. Fill
in inventory's share of the error ratio so the 6-hour page fires at a 6×
burn of that share.

Constraints: checkout SLO 99.9% over 30 days; the workbook's 6× over 6 hours
page; the recording rule already divides errors by cause by all requests.

### Config

```yaml
groups:
  - name: dependency-budget
    rules:
      - record: job_cause:slo_errors_per_request:ratio_rate6h
        expr: |
          sum by (job, cause) (rate(slo_errors_total[6h]))
          / on (job) group_left
          sum by (job) (rate(slo_requests_total[6h]))
      - alert: InventoryBudgetBurn
        expr: job_cause:slo_errors_per_request:ratio_rate6h{job="checkout", cause="inventory"} > 6 * ____
        labels:
          severity: page
```

### Answer

`0.0004` (accepted: `.0004`, `4e-4`)

### Why

The checkout budget is 1 − 0.999 = 0.001 of requests; 40% of it is 0.0004,
the error ratio inventory may cause on average over the window. The
workbook's burn-rate alerts compare a window's error ratio with a multiple
of the budget, so an inventory-attributed ratio above 6 × 0.0004 = 0.24%
over 6 hours means inventory is spending its allocation six times faster
than agreed, and the page names the dependency rather than the service.

### Verified-output

```
Checking dep_budget.yml
  SUCCESS: 2 rules found

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image, linux/arm64), `check rules` with `0.0004` filled in, then `test rules` at 600 requests per minute: 1 inventory error per minute (0.17%) asserts no alert at minute 400, 2 per minute (0.33%) asserts the page firing.

## sre-L4-02-slo-for-dependencies-q05

```yaml
id: sre-L4-02-slo-for-dependencies-q05
format: mcq
difficulty: 4
tags: [service-levels, infrastructure-slo, cost-tiers]
source: https://sre.google/sre-book/embracing-risk/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team runs the company's key-value store for 40 client teams and must
publish an SLO. Two clients serve user requests and need 99.99% with short
queues; the rest run batch analysis and care about throughput. What do you
publish?

Constraints: the infrastructure budget is fixed for the year; today one
cluster type serves everyone; the batch clients would pay from their own
budgets for capacity.

### Options

- A) One 99.99% availability SLO for every client, provisioned with slack capacity and short queues across the whole fleet, whatever the workload
- B) Two service levels: a low-latency tier at 99.99% with slack capacity, and a cheaper throughput tier with less redundancy
- C) One SLO at the level the strictest client needs, kept unpublished so that clients cannot build their designs on it
- D) A separate SLO negotiated with each of the 40 clients, enforced through per-client quotas on the shared fleet

### Answer

B

### Why

The SRE book's Bigtable case is exactly this split: engineering all
infrastructure to be ultra-reliable "is usually far too expensive", so it
offers low-latency clusters with slack and throughput clusters that run hot
with less redundancy at perhaps 10–50% of the cost. Explicitly delineated
service levels externalise the cost difference, which lets each client pick
the cheapest level that meets its need.

### Tradeoffs

- A) breaks at the fixed budget — slack for empty queues across 40 clients' worth of capacity costs several times a throughput fleet, and the batch clients gain nothing from it.
- B) fits — accept: two cluster configurations to run and a migration for the batch clients. The two user-facing clients get 99.99%, the rest get cheaper capacity.
- C) wins when nobody will build on the number, which is never true of infrastructure — the book's Chubby case shows clients build on delivered reliability whether or not it is published.
- D) wins when clients are few enough to negotiate with one by one — at 40 clients it is 40 targets to manage, and quotas do not change what one cluster type can deliver.

## sre-L4-02-slo-for-dependencies-q06

```yaml
id: sre-L4-02-slo-for-dependencies-q06
format: what-breaks
difficulty: 4
tags: [store-and-forward, pipeline-freshness, queue-dependency]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your order-events pipeline has a freshness SLO of 99.95% of events applied
within 5 minutes, and it consumes a shared message queue whose published SLO
is 99.9%. What do you change?

Constraints: the queue team owns its target; events are produced by 30
services you own; a producer may buffer up to two hours of events locally;
freshness may lag during a queue outage but no event may be lost.

### Scenario

A 40-minute queue outage last month left producers failing writes; 6% of
that day's events were lost and the freshness SLI spent 80% of the monthly
budget.

### Options

- A) Ask the queue team to raise its SLO to 99.99%, since the pipeline cannot exceed the queue
- B) Publish every event to two queue clusters, so the pipeline continues while one is down
- C) Loosen the freshness target to 99.9% so it sits at the queue's published level
- D) Add a local store-and-forward buffer in each producer that drains once the queue returns

### Answer

D

### Why

The workbook's defenses against a dependency with inherent reliability limits
include "offline store-and-forward processing": a producer that spools
events to local storage and replays them when the queue is back turns a queue
outage into a freshness lag rather than lost events. Freshness still misses
during the outage, but the constraint that no event is lost is met without
the queue changing, and the two-hour buffer covers outages far longer than
last month's.

### Tradeoffs

- A) wins when the queue team can commit to a tighter target and own it — here the target is theirs and unchanged, and even 99.99% does not stop events being lost during its outages.
- B) breaks at the shared failure domain — the workbook's warning about two zones applies: common dependencies and control planes fail both clusters together, and every event is now written twice.
- C) wins when product accepts freshness at the queue's level — here loosening the target does nothing about the lost 6% of events.
- D) fits — accept: local disk on 30 producers, replay logic and duplicate handling downstream. A queue outage delays events instead of losing them.

## sre-L4-02-slo-for-dependencies-q07

```yaml
id: sre-L4-02-slo-for-dependencies-q07
format: order-steps
difficulty: 4
tags: [dependency-review, slo-negotiation, error-budget-policy]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

You are setting up the reliability requirements between your checkout
service and the six services it calls. Order the review so each step has the
inputs it needs.

### Steps

- A) Write into the error budget policy how a miss caused by a dependency is handled
- B) Compare each critical dependency's published SLO with what the journey requires
- C) Name the critical user journey and the target its product owner has set
- D) For each gap, choose between a defense in your service and a commitment from the owning team
- E) List the components whose unavailability makes the journey unavailable

### Answer

C, E, B, D, A

### Why

The workbook starts from a user-centric SLO and its owner, then draws the
architecture with its critical dependencies, defined as those whose
unavailability makes you unavailable. Only then can each dependency's
guarantee be checked against the journey's need, and a gap resolved by
engineering around it or by the owning team managing a tighter SLO. The
policy entry comes last because it records the decision each gap produced,
including which school the team follows when another team's dependency
causes a miss.

## sre-L4-02-slo-for-dependencies-q08

```yaml
id: sre-L4-02-slo-for-dependencies-q08
format: what-breaks
difficulty: 4
tags: [criticality-drift, fallbacks, composite-availability]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your product-page journey holds a 99.9% SLO with two critical dependencies at
99.99%. A feature team added a call to the recommendations service, SLO
99.5%, with a 5 s timeout and no fallback. What do you change?

Constraints: recommendations are personalised per session, so responses
cannot be shared or cached; a page without recommendations is acceptable to
product; the recommendations team will not raise its target this quarter.

### Scenario

Recommendations had a 20-minute outage; every product page failed for the
duration and the journey spent 46% of its monthly budget.

### Options

- A) Give the call a 300 ms deadline and render the page without recommendations when it fails
- B) Ask the recommendations team to commit to 99.9% and count it as a third critical dependency
- C) Cache the last recommendations response per session for an hour and serve it during outages
- D) Relax the journey's target to 99.4% so the new dependency fits inside the composite

### Answer

A

### Why

The workbook's definition makes a dependency critical when its unavailability
makes you unavailable, and a blocking call with no fallback did that: the
composite dropped to 0.9999 × 0.9999 × 0.995 = 99.48%, below the target.
Graceful degradation is the workbook's named defense; with a short deadline
and a page that renders without the widget, the service's quality SLI may
dip but its availability no longer depends on recommendations.

### Tradeoffs

- A) fits — accept: a quality SLI for the share of pages served without recommendations, and a 300 ms limit that drops slow recommendations even when the service is up.
- B) wins when the widget cannot be omitted and the owning team can commit — here it declined, and even at 99.9% the composite would be 99.88%, still under the target.
- C) wins when responses can be reused — here they are per session, so a first-time session has nothing cached and the outage still fails it.
- D) wins when product would rather lower the promise than lose the widget — here it accepts pages without recommendations, so the target can stand.

## sre-L4-02-slo-for-dependencies-q09

```yaml
id: sre-L4-02-slo-for-dependencies-q09
format: predict-output
difficulty: 4
tags: [budget-share, dependency-budget, own-failures]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your API promises 99.9% and sits on three critical dependencies that each
promise 99.99%. This model prints how much of the budget the dependencies may
consume if they run exactly at their targets; what does it print?

### Code

```python
slo = 0.999
deps = [0.9999, 0.9999, 0.9999]      # three critical dependencies
budget = 1 - slo
spent_by_deps = sum(1 - a for a in deps)
print(f"budget={budget:.4f} deps_take={spent_by_deps:.4f} share={spent_by_deps/budget:.0%} left_for_own_faults={budget-spent_by_deps:.4f}")
```

### Options

- A) `share=30%` with 0.0007 left, because three dependencies at 0.0001 each take 0.0003 of the 0.001 budget
- B) `share=3%` with 0.0010 left, because each extra nine is an order of magnitude and three of them are 3%
- C) `share=10%` with 0.0009 left, because only the single worst dependency counts against the budget
- D) `share=0%` with 0.0010 left, because a dependency one nine above the target is outside the budget

### Answer

A

### Why

Unavailabilities of critical dependencies add, to first order: three at
0.01% each are 0.03%, which is 30% of a 0.1% budget, leaving 0.07% for the
API's own releases, bugs and capacity. The workbook's dependency rule is
therefore a floor, not a guarantee: dependencies "at least as high" as the
target can still take most of the budget when there are several, which is
why the chain in q01 needs more from each link.

### Why not

- B) Treats a nine as a percentage point; 0.0001 is 10% of 0.001, and three of them are 30%.
- C) Assumes the worst dependency masks the others, as if their outages always overlapped.
- D) Reads "a nine above" as "free"; a dependency at 99.99% still fails 0.01% of the time, and that counts.

### Verified-output

```
budget=0.0010 deps_take=0.0003 share=30% left_for_own_faults=0.0007
```

Python 3.13.11 (darwin/arm64); cross-checked exactly as 1 − 0.999 / 0.9999³ = 0.0007 left for own faults.

## sre-L4-02-slo-for-dependencies-q10

```yaml
id: sre-L4-02-slo-for-dependencies-q10
format: what-breaks
difficulty: 4
tags: [sli-measurement-point, client-side-sli, dependency-negotiation]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-28
status: verified
```

### Stem

The auth team's dashboard shows 99.95% success for the month; your checkout
service, which calls auth on every request, measured 99.6% success on those
calls. Which number goes into the dependency agreement, and how do you get it?

Constraints: auth's SLI counts 5xx responses at its servers; your service
already exports per-call outcomes; the gap is mostly timeouts and connection
resets during auth's rollouts; the agreement must be one number both teams
can watch.

### Scenario

During each auth rollout, connections to draining tasks are reset for about
20 seconds; auth's servers never log those requests, so its SLI stays flat
while checkout errors spike.

### Options

- A) Use auth's server-side 99.95%, since it is the number the auth team owns, measures and already reports on its dashboard
- B) Add a black-box prober that calls auth every 10 seconds and use its success ratio
- C) Use the success ratio of checkout's calls to auth, measured at checkout, as the SLI both teams watch
- D) Send a stream of synthetic auth calls from checkout's namespace and count those

### Answer

C

### Why

The SRE book's guidance on collecting indicators is that server-side
measurement can "miss a range of problems that affect users but don't affect
server-side metrics", and the workbook's first improvement to an SLI is to
move measurement closer to the user. Auth's dependent here is checkout, so the
SLI checkout observes, including resets that never reach an auth server, is
the one that predicts checkout's budget; agreeing on it removes the 0.35%
dispute.

### Tradeoffs

- A) breaks at the rollout resets — requests that never reach a server are invisible to a server-side ratio, so the agreed number is 0.35% better than what checkout gets.
- B) wins when the client cannot be instrumented — here it already exports outcomes, and a prober every 10 seconds mostly misses 20-second reset windows and never sends checkout's request mix.
- C) fits — accept: auth's SLI now includes network and load-balancer failures it does not control, and each dependent measures a different number. The number is what checkout's budget sees.
- D) wins when real call volume is too low to measure — checkout calls auth on every request, so synthetic calls add load and a second SLI to reconcile.

## sre-L4-02-slo-for-dependencies-q11

```yaml
id: sre-L4-02-slo-for-dependencies-q11
format: mcq
difficulty: 4
tags: [shared-infrastructure, platform-slo, tiered-targets]
source: https://sre.google/workbook/slo-engineering-case-studies/
last-verified: 2026-09-28
status: verified
```

### Stem

Your platform team runs the ingress and cluster layer beneath 200 services,
and the selling services among them hold 99.95% SLOs with budgets they spend
on weekly releases. What availability target do you set for the platform?

Constraints: the platform is a critical dependency of every tenant; tenants
must keep most of their budgets for their own changes; each extra nine
roughly multiplies the platform's cost.

### Options

- A) 99.9%, the level most tenant services hold and the one the platform meets today
- B) 99.95%, the same as the strictest tenants, so no tenant is promised more than the platform
- C) 99.999%, so that platform failures are too rare to matter in any tenant's budget
- D) 99.99%, a nine above the strictest tenants, so the platform takes a fifth of their budget

### Answer

D

### Why

The Home Depot case study lands on 99.99% for shared infrastructure against
99.95% for selling systems, and the workbook's dependency rule explains why:
a critical dependency's guarantee must be at least as high as the dependent
action's, and at exactly the same level the platform could spend a tenant's
whole budget. At 99.99% the platform's 0.01% is a fifth of a selling
service's 0.05%, leaving four fifths for the tenant's own releases.

### Tradeoffs

- A) wins when no tenant promises more than the platform does — here the selling systems promise 99.95%, and a 99.9% platform alone may fail twice their whole budget.
- B) wins when tenants make no changes of their own to spend budget on — here they release weekly, and a platform at their level can consume everything they have.
- C) breaks at the platform's own operations — a 26-second monthly budget forbids any maintenance with impact, and the embracing-risk chapter puts each nine at up to 100× the cost.
- D) fits — accept: a 4.3-minute monthly budget, so platform changes must be canaried and maintenance zero-impact. Tenants keep 80% of their budgets.

## sre-L4-02-slo-for-dependencies-q12

```yaml
id: sre-L4-02-slo-for-dependencies-q12
format: mcq
difficulty: 4
tags: [aspirational-slo, dependency-commitment, error-budget-policy]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your search service is asked by a new dependent to reach 99.95%; it is at
99.9% today, and the work to get there, a second region and a new index
pipeline, takes two quarters. What target do you publish now?

Constraints: your error budget policy freezes releases when any committed SLO
is missed; the dependent's review needs a tracked 99.95% number this quarter
and will not accept "revisit later"; the improvement work is funded.

### Options

- A) Commit to 99.95% now and accept the release freeze until the second region ships
- B) Keep 99.9% committed and track 99.95% as an aspirational SLO exempt from the policy
- C) Keep 99.9% and revisit the number once the second region is in production
- D) Commit to 99.92% as a midpoint the current design can hold with tuning

### Answer

B

### Why

The workbook's answer to a tighter target you cannot yet meet is an
aspirational SLO: "measured and tracked alongside your current SLO, but
explicitly called out in your error budget policy as not requiring action".
Progress toward 99.95% is visible to the dependent's review from day one,
while the committed 99.9% keeps the policy from putting the team in "a
perpetual state of emergency" for two quarters.

### Tradeoffs

- A) breaks at the first week — the service is out of SLO by construction, so the policy freezes the very releases that build the second region.
- B) fits — accept: two numbers to report and a dependent that must plan on 99.9% until the aspirational line is met.
- C) wins when no dependent needs the tighter number yet — here the dependent's review needs a target to track now.
- D) wins when the midpoint is reachable with the current design — here the gap needs a second region, and a missed 99.92% triggers the same freeze.
