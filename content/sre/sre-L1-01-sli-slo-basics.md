---
lesson: sre-L1-01-sli-slo-basics
title: SLIs & SLOs
skill: sre
track: slos-budgets
level: L1
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items; concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L1-01-sli-slo-basics-q01

```yaml
id: sre-L1-01-sli-slo-basics-q01
format: mcq
difficulty: 2
tags: [sli-ratio, latency-sli, error-budget]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is writing its first latency SLI for the search API, and a
teammate proposes exporting the raw p99 latency per minute. Which SLI form do
you choose?

Constraints: the SLI must feed an error budget and burn-based alerts; the
target the product manager wants is "search answers within 300 ms".

### Options

- A) The mean latency of all search requests, computed per minute
- B) The raw p99 latency of search requests, per minute
- C) The share of search requests served in under 300 ms
- D) The CPU utilization of the search fleet at peak

### Answer

C

### Why

The workbook recommends "treating the SLI as the ratio of two numbers: the
number of good events divided by the total number of events", giving a scale
from 0% to 100% where the error budget is simply 100% minus the SLO. For
latency that is "the proportion of requests that were faster than some
threshold"; a raw percentile has no such budget arithmetic.

### Tradeoffs

- A) breaks at a slow tail — a healthy mean hides 1% of requests at several seconds, and a mean cannot be turned into a count of bad events.
- B) wins when the team only needs a dashboard line to eyeball — here the SLI must feed a budget, and a p99 value cannot say how many requests were bad.
- C) fits — accept: one fixed threshold that must be revisited as the product changes. Good over total lends itself to an error budget and to alerting tooling.
- D) breaks at the user — CPU is a cause the fleet can run hot on while every search returns in 50 ms, or idle on while a lock stalls them.

## sre-L1-01-sli-slo-basics-q02

```yaml
id: sre-L1-01-sli-slo-basics-q02
format: cloze-config
difficulty: 1
tags: [slo-window, recording-rule, availability-sli]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your availability SLO is stated over a four-week rolling window, and a
teammate is adding the recording rule that computes the SLI the SLO document
describes. Fill in the range so the SLI covers the SLO's window.

Constraints: Prometheus 3.x; SLO "99.9% of API requests succeed over a
rolling four weeks"; 5xx responses count as failures.

### Config

```yaml
groups:
  - name: slo
    rules:
      - record: job:slo_availability:ratio_rate4w
        expr: sum(rate(http_requests_total{host="api", status!~"5.."}[____])) / sum(rate(http_requests_total{host="api"}[____]))
```

### Answer

`4w` (accepted: `28d`)

### Why

An SLO names both a target and the window it is measured over; the SLI that
reports compliance must aggregate over the same window, or the number on the
dashboard answers a different question from the one the SLO asks. The
workbook computes its availability SLI as successful over total requests
with `rate(...[7d])` for a seven-day view, and recommends a four-week rolling
window as a general-purpose interval.

### Verified-output

```
Checking l101_q02_rules.yml
  SUCCESS: 1 rules found
```

promtool 3.15.0 (prom/prometheus image), `promtool check rules` on the rule with `4w` filled into both ranges.

## sre-L1-01-sli-slo-basics-q03

```yaml
id: sre-L1-01-sli-slo-basics-q03
format: predict-output
difficulty: 2
tags: [error-budget, request-based-budget, incident-share]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate wants to know how much of the four-week error budget yesterday's
incident spent, and writes the script below. What does it print?

Constraints: 2,400,000 requests in the four-week window; availability SLO
99.5%; the incident failed 900 requests.

### Code

```python
requests, slo, incident_errors = 2_400_000, 0.995, 900
budget = requests * (1 - slo)
print(f"budget={budget:.0f} errors, incident spent {incident_errors/budget:.1%}")
```

### Options

- A) `budget=1200 errors, incident spent 75.0%`
- B) `budget=12000 errors, incident spent 7.5%`
- C) `budget=120000 errors, incident spent 0.8%`
- D) `budget=12000 errors, incident spent 0.1%`

### Answer

B

### Why

With a ratio SLI, "the error budget is 100% minus the SLO": 0.5% of 2,400,000
requests is 12,000 allowed failures over the window. The workbook's own
example is a 99.9% SLO on 3 million requests giving 3,000 errors, where an
outage of 1,500 errors "costs 50% of the error budget"; here 900 of 12,000 is
7.5%.

### Why not

- A) Uses 0.05% instead of 0.5% for the budget, the off-by-ten that comes from reading 99.5% as 99.95%.
- C) Uses 5% for the budget, reading 99.5% as 95%.
- D) Divides the incident by total requests instead of by the budget; 900 of 2,400,000 is 0.04%, and the budget is the denominator that matters.

### Verified-output

```
budget=12000 errors, incident spent 7.5%
```

Python 3.12 (darwin/arm64); checked a second way as 2,400,000 − 0.995 × 2,400,000 = 12,000 and 900 × 100 / 12,000 = 7.5.

## sre-L1-01-sli-slo-basics-q04

```yaml
id: sre-L1-01-sli-slo-basics-q04
format: mcq
difficulty: 2
tags: [slo-ownership, product-owner, reliability-tradeoffs]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team has measured the API at 99.7% and drafted a 99.5% availability SLO;
the SRE who wrote the monitoring is about to sign it off alone. Who should
own the target?

Constraints: 40-person company with a product manager for the API; 3 backend
developers ship weekly; one SRE.

### Options

- A) The SRE who built the monitoring, since they can see the SLI
- B) The on-call rotation as a group, since they answer the pages
- C) The largest customer's account team, since they feel the misses
- D) The product manager, who trades feature velocity against reliability

### Answer

D

### Why

The workbook: "Once you have an SLO target below 100%, it needs to be owned by
someone in the organization who is empowered to make tradeoffs between
feature velocity and reliability. In a small organization, this may be the
CTO; in larger organizations, this is normally the product owner (or product
manager)." The SRE measures; the target is a business decision.

### Tradeoffs

- A) wins when there is no product function and the engineers building the system are its business owners — here a product manager exists.
- B) breaks at the first dispute — the rotation can defend a target but cannot deprioritize a feature, so its number has no teeth.
- C) breaks at the second customer — one account's wishes belong in an SLA negotiation, not in the service-wide target.
- D) fits — accept: the product manager must learn what the SLI counts and sit in the review loop. The target is a velocity-versus-reliability trade they are empowered to make.

## sre-L1-01-sli-slo-basics-q05

```yaml
id: sre-L1-01-sli-slo-basics-q05
format: mcq
difficulty: 2
tags: [aspirational-slo, slo-refinement, error-budget-policy]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Support tickets show users are unhappy at the API's current 99.5%, and your
team believes 99.9% is what they need, but the multi-zone work to get there
takes two quarters. What do you do with the SLO now?

Constraints: the error budget policy halts releases when the budget is
exhausted; the multi-zone work ships through the same release process; the
product manager wants progress toward 99.9% reported every month from now on.

### Options

- A) Set 99.9% now and let the policy run, since being out of budget is the whole point
- B) Keep 99.5% enforced and track 99.9% as an aspirational SLO exempt from the policy
- C) Set 99.9% now and suspend the policy until the multi-zone work has landed
- D) Keep 99.5% and revisit the target once the multi-zone work has shipped

### Answer

B

### Why

The workbook names this case: when a tighter SLO is needed but meeting it
takes time, "you can make the refined SLO an aspirational SLO — measured and
tracked alongside your current SLO, but explicitly called out in your error
budget policy as not requiring action". Progress toward 99.9% is visible
without "a perpetual state of emergency".

### Tradeoffs

- A) breaks at day one — the service is permanently out of SLO, so the policy halts releases, including the multi-zone releases that would fix it.
- B) fits — accept: two numbers to report, and the enforced one still describes a service users are unhappy with. The gap is tracked without freezing the fix.
- C) breaks at the policy's credibility — an SLO whose policy is switched off is "another KPI or reporting metric, rather than a decision-making tool".
- D) wins when users are content at 99.5% — here they are not, and with no 99.9% target tracked there is no monthly progress to report.

## sre-L1-01-sli-slo-basics-q06

```yaml
id: sre-L1-01-sli-slo-basics-q06
format: mcq
difficulty: 2
tags: [sli-implementation, measurement-source, first-slo]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your two-person team must have an availability SLI in place within two weeks,
and the options on the table are listed below. Which implementation do you
start with?

Constraints: web server access logs with status codes exist today; the
self-hosted load balancer exports no metrics; a prober takes three weeks to
set up; client-side JavaScript reporting takes two months.

### Options

- A) Compute the SLI from the web server logs that already exist
- B) Build the black-box prober and start measuring in three weeks
- C) Instrument the JavaScript client and measure where users are
- D) Wait for the service mesh rollout planned for next quarter

### Answer

A

### Why

"For your first SLIs, choose something that requires a minimum of
engineering work. If your web server logs are already available, but setting
up probes would take weeks and instrumenting your JavaScript would take
months, use the logs." A first SLI does not have to be right; it has to exist
so the feedback loop can start.

### Tradeoffs

- A) fits — accept: a server-side view that misses requests that never reach the server. Something measurable exists this week and can be refined later.
- B) wins when there is no traffic to log yet — here real traffic is already in the logs, and three weeks blows the deadline.
- C) wins when client-side failures such as broken JavaScript are the problem you must see — the workbook's later step, once a first SLI exists.
- D) breaks at the deadline — a quarter with no SLI to iterate on, for a data source that may slip again.

## sre-L1-01-sli-slo-basics-q07

```yaml
id: sre-L1-01-sli-slo-basics-q07
format: order-steps
difficulty: 1
tags: [getting-started, sli-selection, user-journeys]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team owns a mobile game's backend and has no SLOs; order the workbook's
getting-started steps for choosing the first SLIs.

Constraints: the product has an HTTP API, a league-table pipeline and an
avatar store, and the team wants no more than five SLI types.

### Steps

- A) Draw the architecture and group components into request-driven, pipeline and storage
- B) Choose one application to define SLOs for
- C) Decide who the users are whose happiness you are optimizing
- D) List the common tasks and critical activities those users perform
- E) Pick a handful of SLI types per component type from the workbook's table

### Answer

B, C, D, A, E

### Why

The workbook's starting recipe narrows before it measures: pick one
application, decide who its users are, then consider "the common ways your
users interact with your system". Only then does it draw the architecture
and group components, because the component types (request-driven, pipeline,
storage) decide which SLI types apply, and it caps the pick at "five or
fewer" SLI types that represent the most critical functionality.

## sre-L1-01-sli-slo-basics-q08

```yaml
id: sre-L1-01-sli-slo-basics-q08
format: mcq
difficulty: 2
tags: [pipeline-sli, freshness, sli-types]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Players complain that the leaderboard still shows yesterday's scores hours
after their matches, while the leaderboard API answers every request with a
200 in 40 ms. Which SLI type do you add for the pipeline that builds it?

Constraints: the pipeline runs every 15 minutes and writes a watermark with
each update; the API's availability SLI reads 100%.

### Options

- A) Availability of the leaderboard API, measured at the load balancer
- B) Correctness, the proportion of records that come out with the right value
- C) Freshness, the proportion of reads served from data updated within a threshold
- D) Coverage, the proportion of runs that processed a target amount of data

### Answer

C

### Why

Pipelines have their own SLI types in the workbook's table: freshness ("the
proportion of the data that was updated more recently than some time
threshold"), correctness and coverage. The complaint is old data served
successfully, which an availability SLI on the API cannot see; the workbook
also suggests counting freshness on each read so the SLI tracks what users
saw.

### Tradeoffs

- A) breaks at stale-but-successful data — the API serves yesterday's table with a 200 in 40 ms, so availability stays at 100% while users are unhappy.
- B) wins when the complaint is wrong scores rather than old ones — here the numbers are right, just late.
- C) fits — accept: a watermark check on every read and a threshold to agree with product. It counts the exact thing players see.
- D) wins when whole batches skip records — here every run completes; the data is simply old by the time it is read.

## sre-L1-01-sli-slo-basics-q09

```yaml
id: sre-L1-01-sli-slo-basics-q09
format: what-breaks
difficulty: 2
tags: [measurement-point, load-balancer-sli, server-side-blind-spot]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your availability SLI is computed from the API servers' own request logs and
read 99.95% last month, yet support logged a "site down" storm during a
20-minute load balancer misconfiguration. Where do you move the SLI?

Constraints: the load balancer exports per-request status and latency
metrics; the mobile app ships quarterly; the API is the only backend.

### Scenario

A bad load balancer rule returned 502 to every client for 20 minutes; no
request reached the API servers, whose logs recorded a quiet, error-free
period.

### Options

- A) Keep the server logs and add a support-ticket count as a second SLI
- B) Compute the SLI from the load balancer's per-request metrics
- C) Compute the SLI from the API's health-check endpoint
- D) Compute the SLI from client-side reports in the mobile app

### Answer

B

### Why

An SLI measured where requests are handled cannot count requests that never
arrived. The workbook's example chooses load balancer monitoring because it
provides "SLIs that are closer to the user's experience than those from the
application server's logs", and lists moving the measurement closer to the
user as the way to improve an SLI's quality.

### Tradeoffs

- A) breaks at the lag — tickets arrive hours later and count only the users who complained, so the SLI still reads 99.95% for the outage.
- B) fits — accept: the SLI now includes load balancer faults the API team does not own. Every 502 the balancer returned is counted.
- C) breaks at the check itself — a health check measures one synthetic request, not the fraction of user requests that failed.
- D) wins when client-side failures must be seen and you can ship instrumentation — here the app releases quarterly, and the balancer already has the data.

## sre-L1-01-sli-slo-basics-q10

```yaml
id: sre-L1-01-sli-slo-basics-q10
format: debug-snippet
difficulty: 2
tags: [availability-sli, client-errors, recording-rule]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

The new availability SLI reads 88% for an API that users are happy with,
and the on-call is asked to find the defect in the recording rule below.
What is it?

Constraints: 12% of requests are 404s from a crawler hitting retired URLs;
5xx responses are below 0.01%.

### Code

```yaml
      - record: job:slo_errors_per_request:ratio_rate5m
        expr: sum(rate(http_requests_total{host="api", status=~"[45].."}[5m])) / sum(rate(http_requests_total{host="api"}[5m]))
```

### Options

- A) The regex counts 4xx client errors as failures; the SLI should count 5xx only
- B) The 5-minute window is too short for an SLI and inflates bursts of errors
- C) The rule sums across all hosts instead of grouping `by (host)`
- D) The denominator should exclude 5xx responses so the ratio is good over good-plus-bad

### Answer

A

### Why

The workbook's SLI implementation bases success on the status code: "5XX
responses count against SLO, while all other requests are considered
successful". A 404 for a retired URL is the server answering correctly, so
counting it as a failure charges the budget for the crawler's mistakes. In
the rerun below the same traffic reads 12% errors under `[45]..` and 0%
under `5..`.

### Why not

- B) The window changes smoothing, not the 12% level; the crawler's 404s are steady, so any window reads the same.
- C) The selector already restricts to `host="api"`; grouping would produce the same 88% per host.
- D) A ratio of good over total is what the workbook defines; removing 5xx from the denominator would inflate the SLI, not fix the 12%.

### Verified-output

```
Checking l101_q10_rules.yml
  SUCCESS: 2 rules found

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image), `promtool test rules` with 880 200s, 120 404s and 0 500s per minute; asserts the `[45]..` rule at 0.12 and a `5..` variant at 0 at minute 30.

## sre-L1-01-sli-slo-basics-q11

```yaml
id: sre-L1-01-sli-slo-basics-q11
format: mcq
difficulty: 2
tags: [few-slos, user-journeys, slo-scope]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate's SLO proposal for the checkout service lists 14 objectives: one
per endpoint plus CPU and memory. Which set do you take to the review?

Constraints: all 12 endpoints serve one checkout journey with the same
users; the team has to defend every SLO in planning meetings.

### Options

- A) The 14 objectives, so every endpoint has its own target
- B) SLOs on CPU and memory utilization, with endpoint SLOs later
- C) One composite health score that blends all 14 into a single SLO
- D) One availability and one latency SLO on the checkout journey

### Answer

D

### Why

The book's rule is "Have as few SLOs as possible": "Choose just enough SLOs
to provide good coverage of your system's attributes. Defend the SLOs you
pick: if you can't ever win a conversation about priorities by quoting a
particular SLO, it's probably not worth having that SLO." Endpoints that
serve the same journey for the same users share one user experience, so one
availability and one latency target cover it.

### Tradeoffs

- A) wins when endpoints serve distinct users with distinct needs, such as an interactive request next to a bulk export — here all 12 are one journey.
- B) breaks at the user — CPU and memory are causes; the book says to measure what users care about, and a hot CPU with fast checkouts is not a miss.
- C) breaks at the book's "keep it simple" rule — "complicated aggregations in SLIs can obscure changes to system performance, and are also harder to reason about".
- D) fits — accept: an endpoint-specific regression shows up only as a share of the journey's SLI. Two numbers the team can defend in every priority discussion.

## sre-L1-01-sli-slo-basics-q12

```yaml
id: sre-L1-01-sli-slo-basics-q12
format: what-breaks
difficulty: 2
tags: [sla, safety-margin, internal-slo]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-28
status: verified
also: [system-design-L3-07-observability-slos]
```

### Stem

Your API's contract promises 99.9% monthly availability with service credits,
and the team set its internal SLO to the same 99.9%. After this morning's
outage, what do you change?

Constraints: the outage lasted 30 minutes of the 43.2-minute monthly budget;
the error budget policy triggers on the internal SLO.

### Scenario

A 30-minute outage on day 6 leaves 13.2 minutes of monthly budget, and the
policy has not fired because the internal SLO is still met.

### Options

- A) Tighten the internal SLO to 99.95% so the policy acts before the contract is at risk
- B) Keep both at 99.9% and let the service credits cover any contractual breach
- C) Raise the contractual SLA to 99.95% so the team has a stronger incentive
- D) Drop the internal SLO and alert directly on the contract's 99.9% threshold

### Answer

A

### Why

The book's tactic is to "keep a safety margin": "Using a tighter internal SLO
than the SLO advertised to users gives you room to respond to chronic
problems before they become visible externally." With both at 99.9%, the
first policy action coincides with the moment credits become due; a 99.95%
internal target (21.6 minutes) would already have fired.

### Tradeoffs

- A) fits — accept: a stricter target to defend and earlier freezes than the contract requires. The policy acts while 13 minutes of contractual budget remain.
- B) wins when there is no contract and no penalty, where the SLO alone sets expectations — here credits are owed at the same moment the policy first acts.
- C) breaks at the contract — a tighter SLA raises the penalty without changing when the team reacts.
- D) breaks at detection — by the time the contract's threshold is crossed, the credit is already owed and no margin was left to act in.
