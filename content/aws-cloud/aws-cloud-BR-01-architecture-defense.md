---
lesson: aws-cloud-BR-01-architecture-defense
title: "Architecture choice: defend it"
skill: aws-cloud
track: technology-services
level: BR
status: verified
version-pin: "CLF-C02"
question-count: 10
updated: 2026-09-26
---

## aws-cloud-BR-01-architecture-defense-q01

```yaml
id: aws-cloud-BR-01-architecture-defense-q01
format: mcq
difficulty: 4
tags: [serverless-vs-containers, tradeoff-defense]
source: https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
last-verified: 2026-09-26
status: verified
```

### Stem

You chose ECS on Fargate over Lambda for an API averaging 150 req/s around
the clock with p99 < 120 ms, payload processing of 30–90 s per request for
5% of traffic, and a 4-person team. A reviewer pushes Lambda "for less ops."
Which argument best defends your choice under these constraints?

### Options

- A) The 90-second processing tail and steady 24/7 load hit Lambda where it is weakest — duration-billed cost at high duty cycle and per-request latency variance — while Fargate serves the flat load from committed, always-warm capacity
- B) Lambda cannot serve HTTP APIs without putting API Gateway in front of it, and at 150 req/s around the clock the per-request API Gateway charges stack on top of every invocation — that pricing line alone rules Lambda out before any architectural comparison even starts
- C) Fargate is newer technology than Lambda, so it is the safer default
- D) Lambda's 15-minute timeout makes the 90-second requests impossible

### Answer

A

### Why

The defense hangs on workload shape: ~100% duty cycle means Lambda's
scale-to-zero premium is pure cost (see the GB-second math), and the long-
request tail inflates it further, while flat load is Fargate's ideal —
right-sized tasks plus Compute Savings Plans. The probe layer: latency —
warm containers give steadier p99 than a mix of warm/cold Lambda paths at
this rate. Constraint changes that flip the key: spiky low-duty-cycle
traffic, or a team unable to own container patching.

### Why not

- B) ALB can front Lambda; the API Gateway claim is factually wrong, and a
  cost quibble is not the architectural argument.
- C) Novelty is not an argument, and Fargate is not newer in any relevant
  sense.
- D) 90 s fits comfortably in 900 s — overstating the opponent's weakness
  loses the defense.

### Probe

At what traffic shape would you concede and move this API to Lambda —
and which single metric would you watch to detect that shift?

## aws-cloud-BR-01-architecture-defense-q02

```yaml
id: aws-cloud-BR-01-architecture-defense-q02
format: what-breaks
difficulty: 5
tags: [dynamodb-vs-rds, access-patterns, migration-regret]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-general-nosql-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

You defended DynamoDB over Aurora for an ordering system, citing known
access patterns and unlimited scale. Twelve months later the business asks
for ad-hoc cross-entity reporting ("orders joined to refunds by region and
promo code, weekly cuts"). What breaks first in the choice, and what is
the defensible recovery?

### Scenario

Single-table design keyed to the original five access patterns; reporting
questions arrive weekly and change shape monthly; the transactional
workload itself remains a perfect DynamoDB fit.

### Options

- A) The weekly report scans push DynamoDB past its provisioned read capacity, and the resulting throttling begins to degrade the transactional workload as well — the only durable fix is an immediate migration of the whole ordering system to Aurora, where read replicas can absorb the reporting load
- B) The original choice was wrong, and the whole system should be rebuilt on Aurora
- C) Nothing breaks — GSIs can express any relational query if you add enough of them
- D) The reporting need breaks the "known access patterns" premise — but the recovery is not a migration: stream DynamoDB changes into S3/a warehouse (export or Streams→Firehose) and serve analytics there, keeping OLTP where it excels

### Answer

D

### Why

The BR-grade insight is separating the workload that invalidated the
premise from the workload that didn't: transactions still match the design;
*analytics* never belonged on the key-value store. CDC into an analytical
store (DynamoDB→S3 export, Streams, zero-ETL integrations) answers the new
requirement without abandoning a working system. Conceding the boundary —
"DynamoDB was chosen for OLTP; OLAP goes elsewhere" — is the defense.

### Why not

- A) Report *volume* is not the issue; report *shape* (ad-hoc joins) is —
  and Aurora-for-everything re-imports DynamoDB's original scaling
  problem.
- B) Rebuilding a healthy OLTP system to serve a weekly report is the
  overcorrection a panel is testing for.
- C) GSIs materialize known patterns; ad-hoc weekly-changing questions
  would demand unbounded GSI sprawl at write-amplification cost.

### Probe

Your CDC pipeline adds ~5 minutes of staleness to reports. The CFO demands
real-time numbers. What do you push back with, and where would you
genuinely cave?

## aws-cloud-BR-01-architecture-defense-q03

```yaml
id: aws-cloud-BR-01-architecture-defense-q03
format: what-breaks
difficulty: 5
tags: [multi-region, complexity-cost, availability]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

Leadership demands active/active multi-Region "for five nines" on a B2B
SaaS whose contracts specify 99.9% and whose entire history contains one
4-hour Regional impairment. You chose single-Region multi-AZ plus
cross-Region pilot light. Which defense survives a board-level challenge?

### Scenario

If the demand is granted as stated: replication topology, conflict resolution, dual-write paths, and failover automation all enter the architecture at the team's current operational maturity, while the contractual SLO remains 99.9%.

### Options

- A) Five nines is impossible on AWS, so the demand is void
- B) The contracts say 99.9%, so even multi-AZ is over-engineering and single-AZ would maximize margin
- C) Multi-AZ already covers the failure classes behind ~99.99%; active/active adds a class of self-inflicted outages (replication conflicts, dual-write bugs, failover automation errors) that at our maturity would *lower* delivered availability while tripling run cost — pilot light covers the Regional tail risk at contract-appropriate RTO
- D) Active/active is correct and the pilot light choice should be reversed: downtime destroys customer trust in ways no spreadsheet captures, availability is effectively priceless for a B2B SaaS, and a second live Region is the only architecture that removes the Regional single point of failure outright — the added run cost is simply the price of operating at enterprise scale and should be accepted without further analysis

### Answer

C

### Why

The senior argument is that availability is *delivered by operations, not
promised by topology*: every distributed-systems layer added to chase nines
is also new failure surface, and industry postmortems are full of outages
caused by the failover machinery itself. Anchoring to the contractual SLO,
pricing the tail risk, and holding a rehearsed pilot light as the Regional
answer shows judgment; "more Regions = more nines" is the naive linearity a
bar-raiser probes.

### Why not

- A) False (some AWS services and architectures target it) and a dodge
  rather than a defense.
- B) Single-AZ trades a cheap, well-understood protection (multi-AZ)
  against the *most common* failure class for margin — the false economy
  at the other extreme.
- D) "Priceless" is the tell of an unpriced tradeoff — the panel wants the
  cost/risk arithmetic, not devotion.

### Probe

A prospect now offers 3× revenue contingent on a 99.99% contractual SLA
with Regional-failure carve-outs removed. Which parts of your architecture
and operations change first, in what order?

## aws-cloud-BR-01-architecture-defense-q04

```yaml
id: aws-cloud-BR-01-architecture-defense-q04
format: what-breaks
difficulty: 5
tags: [microservices, monolith, organizational-fit]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

Against fashion, you kept a well-modularized monolith on ECS instead of
decomposing into 20 microservices, for a 9-engineer team shipping weekly.
A new VP mandates decomposition "for scale." Under the mandate, what breaks
first in practice, making your original argument concrete?

### Scenario

Nine engineers; one on-call rotation; the monolith's modules already have
clean interfaces; traffic fits comfortably on a modest ECS service.

### Options

- A) Once extraction starts, the monolith's modules turn out to be inseparable in practice — shared data models, hidden call cycles, and transactions spanning module boundaries surface everywhere — proving the decomposition mandate technically impossible and ending the initiative on feasibility grounds alone
- B) Nothing breaks — microservices strictly dominate monoliths at any team size
- C) ECS cannot run 20 services, forcing an EKS migration first
- D) Operational load multiplies ahead of any benefit: 20 deploy pipelines, 20 alarm sets, distributed tracing to debug what used to be a stack trace, and cross-service changes now need choreographed releases — with 9 engineers, feature velocity drops before "scale" ever materializes

### Answer

D

### Why

The defense is Conway-flavored arithmetic: microservices buy *independent
scaling and independent team deployment* at the price of distributed-
systems operations. With one team and no scaling pressure, the price is
paid and the product is worthless. The strong version concedes the flip
condition — decompose *when* team count or divergent scaling needs make
module boundaries into team boundaries, extracting services one at a time
along the already-clean seams.

### Why not

- A) Clean interfaces make extraction *feasible*; the argument is that it
  is currently *unprofitable*, not impossible.
- B) "Strictly dominates" ignores the entire cost side — the exact blind
  spot the question exposes.
- C) ECS runs thousands of services; the constraint is invented.

### Probe

Which single observable signal — organizational or technical — would make
you start extracting the first service, and which module goes first?

## aws-cloud-BR-01-architecture-defense-q05

```yaml
id: aws-cloud-BR-01-architecture-defense-q05
format: mcq
difficulty: 5
tags: [event-driven, synchronous, consistency-ux]
source: https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html
last-verified: 2026-09-26
status: verified
```

### Stem

You made checkout's payment confirmation *synchronous* (direct call to the
payment service) while everything downstream (email, loyalty, analytics,
fulfillment kickoff) is EventBridge-async. An architect argues for "fully
event-driven — put payment on the bus too." What is the strongest defense
of the hybrid?

### Options

- A) The user is standing at the point of sale of the decision: payment authorization is the one step whose outcome must be known before responding, and making it async just moves the wait into polling or a "pending" UX that the business explicitly rejected — async is for effects the user doesn't wait on
- B) The hybrid is indefensible; consistency demands one paradigm everywhere
- C) EventBridge cannot carry payment data at all under PCI DSS — cardholder data is prohibited from transiting a shared event bus, so the payment step is legally required to remain a direct synchronous call between the checkout and payment services, and the architect's fully-event-driven proposal is not even an option to evaluate, whatever its architectural merits
- D) Synchronous calls are always more reliable than events

### Answer

A

### Why

The tradeoff axis is *who waits*: request/response where the caller needs
the answer to proceed (auth result determines the next screen), async
where consumers act independently. Making payment async doesn't remove the
wait — it launders it through polling, WebSockets, or optimistic UX with
compensation flows, each a real cost the business already declined. Purity
arguments ("all events") ignore that the boundary placement *is* the
design skill.

### Why not

- B) Paradigm uniformity is aesthetics; systems mix both wherever the
  waiting semantics differ.
- C) PCI constrains *what* goes on the bus (tokenized references are
  fine), it doesn't forbid the pattern — a factual dodge.
- D) False in general (sync couples availability; retries and backpressure
  differ), and not the argument — the defense is about the waiting
  contract, not reliability rankings.

### Probe

The payment provider's p99 degrades to 8 seconds during their incidents,
hanging your checkout threads. Defend keeping it synchronous — or name
your circuit-breaker fallback and its UX cost.

## aws-cloud-BR-01-architecture-defense-q06

```yaml
id: aws-cloud-BR-01-architecture-defense-q06
format: what-breaks
difficulty: 5
tags: [caching, dynamodb, cost-vs-freshness]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html
last-verified: 2026-09-26
status: verified
```

### Stem

To cut a DynamoDB-heavy read bill, you added DAX with a 5-minute item TTL
in front of a product-catalog table (reads outnumber writes 500:1). Which
downstream assumption breaks the day merchandising starts flash sales, and
what does the incident look like?

### Scenario

Flash sales change price and inventory flags, written by a merchandising
tool straight to DynamoDB; the app reads through DAX with `Query`-based
category pages; the app was built when catalog data changed nightly; DAX
cache TTLs are 300 seconds;
merchandising expects price changes live "immediately".

### Options

- A) Nothing breaks — DAX is a write-through cache, so every price change written during the flash sale updates the cache at the same moment it updates the underlying table, and all customer reads keep returning the current values no matter which cache node happens to serve them; the 5-minute TTL is only a safety net for items that are never written at all
- B) DynamoDB throttles because DAX amplifies writes
- C) The freshness contract breaks: for up to 5 minutes, customers see old prices on cached pages while others see new ones, carts validate against stale values, and the pricing discrepancy becomes a trust/compliance incident — the cache TTL was an implicit product decision nobody surfaced
- D) DAX crashes under flash-sale read volume, since caches reduce capacity

### Answer

C

### Why

Write-through only helps writes that go *through* DAX, and even those
replicate to other nodes eventually. Writes made directly to DynamoDB never
touch the cache, and "updates to the item cache, or to the underlying
DynamoDB table, do not invalidate or modify the results stored in the query
cache" — so staleness up to the TTL is the contract. The BR lesson: a cache TTL is a
business-visible consistency decision disguised as an infrastructure knob
— defending the architecture requires having gotten merchandising to sign
the freshness budget, or event-driven invalidation for the fields that
can't tolerate one.

### Why not

- A) Overreads write-through — writes that bypass DAX and every cached
  `Query` result still serve stale entries within the TTL.
- B) DAX adds no writes to DynamoDB; write amplification is invented.
- D) Absorbing flash-sale read spikes is precisely what the cache is best
  at.

### Probe

Merchandising demands "price changes visible in under 5 seconds" but
finance keeps the cost target. Sketch the discriminating design: which
data stays TTL-cached and what handles the price field?

## aws-cloud-BR-01-architecture-defense-q07

```yaml
id: aws-cloud-BR-01-architecture-defense-q07
format: what-breaks
difficulty: 5
tags: [build-vs-buy, managed-services, differentiation]
source: https://docs.aws.amazon.com/msk/latest/developerguide/what-is-msk.html
last-verified: 2026-09-26
status: verified
```

### Stem

Your streaming platform runs on Kinesis Data Streams. A newly hired
principal engineer proposes self-managed Kafka on EC2: "more control, no
per-shard economics, and Kafka is the industry standard." Traffic is 40
MB/s steady, the data team is 5 people, and nothing in the product depends
on Kafka-specific features. What is the bar-raising response?

### Scenario

If the proposal is accepted as stated: the 5-person team takes on broker sizing, storage management, version upgrades, partition rebalancing, and 24/7 on-call for a self-managed Kafka cluster carrying 40 MB/s.

### Options

- A) Split the difference by running both pipelines in parallel indefinitely
- B) Reject it permanently — Kinesis is AWS-native and therefore superior in all cases
- C) Demand the tradeoff be priced in ops, not ideology: at this scale and team size, self-managed Kafka spends scarce engineer-hours on undifferentiated infrastructure (broker upgrades, rebalancing, storage ops) — the burden of proof is a named Kafka-only requirement or a costed economics gap, with MSK as the middle option if one appears
- D) Accept it — industry-standard technology is always the right long-term bet

### Answer

C

### Why

The defense pattern is shifting the debate from technology identity to
opportunity cost: 5 engineers × Kafka operations is the real price tag,
and "control" must name a control *needed*. Keeping MSK visible as the
concession path (if Kafka ecosystem needs materialize, buy it managed)
shows the choice is about undifferentiated heavy lifting, not vendor
loyalty — and defines in advance what evidence would change the decision.

### Why not

- A) Two streaming platforms doubles the ops burden the team can least
  afford — the worst of both.
- B) Mirror-image dogma — indefensible the moment a genuine Kafka-specific
  need appears.
- D) "Industry standard" without a requirement is fashion; the panel wants
  the requirement.

### Probe

The principal returns with a real requirement: exactly-once transactional
produce across two topics, which Kinesis doesn't offer. Walk your
decision tree from here.

## aws-cloud-BR-01-architecture-defense-q08

```yaml
id: aws-cloud-BR-01-architecture-defense-q08
format: what-breaks
difficulty: 5
tags: [step-functions, orchestration-choreography, debuggability]
source: https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

You centralized a 9-step refund workflow in Step Functions (orchestration)
rather than chaining services through events (choreography), accepting the
coupling critique. Eight months later the team adds three more workflows
touching the same services. Where does the *choreography* alternative —
which the critics wanted — break at this new scale, vindicating the
choice?

### Scenario

Twelve services, four business workflows crossing them, one operations
team answering "where is refund #58312 stuck?" during incidents.

### Options

- A) EventBridge cannot support four workflows on one bus
- B) Emergent-process opacity: with choreography the workflow exists only as a runtime side effect of event subscriptions, so answering "where is this refund stuck / what happens if I retry step 6" requires archaeology across 12 services' logs — while each state machine's execution history answers it in one place
- C) Choreography would have been cheaper and just as debuggable: with consistent correlation IDs stamped on every event and centralized structured logging across the twelve services, tracing where refund #58312 is stuck becomes a single log query, so even at four workflows the orchestrator has not paid for its coupling and the original choice remains unvindicated
- D) Step Functions breaks first, because state machines cannot share services

### Answer

B

### Why

The orchestration-vs-choreography tradeoff tilts with *process complexity
and operational load*: choreography scales beautifully for loosely
related reactions, but multi-step business processes with cross-cutting
support needs (visibility, targeted retry, versioning a flow) demand the
process to exist *as an artifact*. The defense matures from "I prefer
central control" to "the execution history is our incident-response
interface" — a concrete operational asset the alternative structurally
lacks.

### Why not

- A) A bus carries arbitrarily many rules/workflows; the limit is
  invented.
- C) Concedes without engaging the operational question the scenario
  poses — the stuck-refund query has no cheap choreography answer.
- D) Sharing services across state machines is routine; tasks are just
  invocations.

### Probe

Name the situation where you would still pick choreography over adding a
fifth state machine — what property of the interaction flips the answer?

## aws-cloud-BR-01-architecture-defense-q09

```yaml
id: aws-cloud-BR-01-architecture-defense-q09
format: order-steps
difficulty: 4
tags: [architecture-review, decision-process, adr]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/the-review-process.html
last-verified: 2026-09-26
status: verified
```

### Stem

A bar-raiser asks you to *show your work* for a contested architecture
decision. Order the steps of a defensible decision process, from first to
last.

### Steps

- A) Enumerate real alternatives, including the boring one, with honest costs for each
- B) Pin down the requirements and constraints that must be true (load shape, team, SLO, budget) — the things that would change the answer if they changed
- C) Record the decision with its rationale and the conditions that would trigger revisiting it (an ADR)
- D) Evaluate alternatives against the constraints, pricing tradeoffs in measurable terms (cost, latency, ops load, risk)
- E) Revisit when a trigger condition fires, rather than relitigating on opinion

### Answer

B, A, D, C, E

### Why

Constraints precede options: alternatives can't be honestly compared until
the decision's sensitivity is known ("what would flip this?"). Recording
trigger conditions converts future disagreements from taste contests into
evidence checks — the difference between a defended decision and a
defended ego. This process *is* what BR interviews grade: the pick matters
less than the demonstrated machinery behind it.

### Probe

A teammate says ADRs are bureaucracy for a 6-person startup. What is the
minimum viable version of this process you would actually enforce, and
what do you drop?

## aws-cloud-BR-01-architecture-defense-q10

```yaml
id: aws-cloud-BR-01-architecture-defense-q10
format: what-breaks
difficulty: 5
tags: [vendor-lock-in, portability, abstraction-cost]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html
last-verified: 2026-09-26
status: verified
```

### Stem

Your design uses DynamoDB, EventBridge, and Step Functions natively. The
CTO worries about lock-in and proposes an abstraction layer over every AWS
service "so we can leave in a month if needed." Which response demonstrates
senior judgment?

### Scenario

If the proposal is accepted as stated: every DynamoDB call, event publication, and state-machine interaction goes through an in-house compatibility layer that must be designed, tested, documented, and maintained alongside the product.

### Options

- A) Propose multi-cloud active/active deployment as the only honest hedge
- B) Price the insurance against the premium: portability layers cost a permanent tax (lowest-common-denominator features, double abstraction bugs, slower delivery) against a migration that may never happen — spend portability effort only where exit cost is genuinely catastrophic (data formats, egress paths), and accept lock-in where the managed service is the product's leverage
- C) Dismiss the concern — no company ever leaves its cloud provider
- D) Agree fully — every dependency on a proprietary API is unacceptable risk

### Answer

B

### Why

Lock-in is a *priced risk*, not a sin: the defensible position
distinguishes cheap, high-value exits (own your data model, exportable
formats, IaC) from expensive, low-probability ones (API-level
portability for services chosen precisely for their differentiated
capabilities). The abstraction layer is an insurance policy whose premium
— paid in velocity daily — usually exceeds the expected claim. Placing the
hedge where exit cost concentrates is the judgment being graded.

### Why not

- A) Multi-cloud active/active is the most expensive possible hedge —
  proposing it as the *only* honest option ignores the entire middle of
  the cost curve.
- C) Companies do migrate (acquisitions, regulation, pricing); dismissing
  the risk is as unpriced as maximizing against it.
- D) Absolutism that quietly forfeits the managed-service leverage the
  architecture was chosen for.

### Probe

The company is acquired by a GCP-committed parent and given 18 months.
Which of your three service choices is the expensive regret, and what
would you have done differently — if anything?
