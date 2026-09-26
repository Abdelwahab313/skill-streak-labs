---
lesson: aws-cloud-BR-02-security-tradeoffs
title: Security tradeoffs
skill: aws-cloud
track: security-compliance
level: BR
status: verified
version-pin: "CLF-C02"
question-count: 10
updated: 2026-09-26
---

## aws-cloud-BR-02-security-tradeoffs-q01

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q01
format: what-breaks
difficulty: 5
tags: [scp-guardrails, velocity, governance]
source: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html
last-verified: 2026-09-26
status: verified
```

### Stem

Security proposes SCPs requiring a central team's approval for every new
service any team wants to use (default-deny allowlist of ~20 services).
Platform engineering counters with a broader deny-list blocking only
specific dangerous actions (leave-organization, disable-logging, unused
Regions). For a 40-team engineering org shipping daily, which position is
the defensible one under stated constraints, and why?

### Scenario

If the allowlist ships as proposed: every one of the 40 teams' new-service requests queues behind a central review; the review team is 3 people; median approval time in comparable orgs runs 2-6 weeks.

### Options

- A) Both simultaneously, since more policy layers always mean more security
- B) The deny-list guardrails — a default-deny allowlist makes the security team a synchronous dependency of every experiment, and the resulting queue pressure breeds shadow workarounds; guardrails block the catastrophic and irreversible while detective controls (Config, Security Hub) cover the rest
- C) Neither — SCPs are legacy; IAM boundaries in each account replace org controls
- D) The allowlist — every AWS service carries its own IAM actions, data paths, and misconfiguration modes, so any service that has not passed central review is an unacceptable and unquantifiable risk; a 2-6 week approval queue is simply the price of safety, and teams that plan their roadmaps ahead will barely notice the delay

### Answer

B

### Why

The tradeoff is prevention-versus-velocity, and the failure mode of
over-prevention is *invisible*: teams route around a slow gate (personal
accounts, resold quotas from approved services), converting governed risk
into ungoverned risk. Guardrails-plus-detection keeps the org inside the
blast-radius limits that matter (can't disable CloudTrail, can't leave the
org, can't operate in unmonitored Regions) while the paved road stays
faster than the workaround. The flip condition: a regulated enclave (PCI
scope, FedRAMP) where the allowlist's cost is justified — scoped to that
OU, not the whole org.

### Why not

- A) Layering *both* imposes the allowlist's queue anyway — "more layers"
  without a cost model is not a position.
- C) SCPs and permission boundaries compose; neither replaces the other,
  and only SCPs bind account root and future identities.
- D) Prices velocity at zero and assumes teams wait rather than route
  around — both empirically false.

### Probe

Eighteen months in, a team uses an allowed service in a novel way that
causes a data exposure the allowlist would have caught. Defend the
guardrail model to the postmortem review — or amend it.

## aws-cloud-BR-02-security-tradeoffs-q02

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q02
format: what-breaks
difficulty: 5
tags: [least-privilege, iam-granularity, maintainability]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
last-verified: 2026-09-26
status: verified
```

### Stem

Pursuing perfect least privilege, a platform team generates per-
microservice IAM policies pinned to exact resource ARNs, refreshed by a
weekly access-analyzer job that removes any permission unused for 30 days.
Six months later, what breaks, and what does the mature position look
like?

### Scenario

200 services; policies average 300 lines; the removal job runs weekly;
quarterly DR exercises and rare-path code (year-end jobs, incident
tooling) exist.

### Options

- A) The automation deletes permissions for *rare but legitimate* paths (DR failover, year-end batch, break-glass tooling) that fire less often than the 30-day window — discovered as AccessDenied during exactly the high-stakes events; mature least privilege distinguishes unused-and-unneeded from unused-because-rare, and treats those paths with explicit allow-listing and rehearsal
- B) Nothing breaks — unused permissions are by definition safe to remove
- C) IAM rejects policies over 100 lines, so the approach fails at authoring time
- D) The job breaks because IAM has no API for last-accessed data

### Answer

A

### Why

Access-analyzer-driven tightening treats absence of use as absence of
need; the base-rate error concentrates risk in the tail — the permissions
that matter most (recovery, incident response) are used least. The
defensible design: automated tightening for steady-state permissions,
explicitly annotated exemptions for rare paths, and DR/break-glass
rehearsals that double as permission validation. Least privilege is a
*process with a memory*, not a pruning script.

### Why not

- B) Ignores rare-path legitimacy — the exact confusion the scenario is
  built to expose.
- C) The managed-policy character limit (6,144) is real but the line
  figure is invented and not the failure mode here.
- D) Last-accessed data APIs exist (IAM Access Analyzer / service-last-
  accessed); the job runs fine — that is the problem.

### Probe

The security lead argues rehearsals are too expensive to run quarterly
and the DR permissions should just be granted broadly and permanently.
Which side of that trade do you take, with what compensating control?

## aws-cloud-BR-02-security-tradeoffs-q03

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q03
format: mcq
difficulty: 5
tags: [encryption-key-ownership, kms, operational-cost]
source: https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

A compliance officer demands customer-managed KMS keys (CMKs) with annual
manual rotation and per-team key isolation for *all* data at rest,
including CI caches and reproducible build artifacts. Engineering proposes
AWS-managed keys for reproducible/derived data and CMKs only where key
policies must express real control boundaries (customer data, secrets,
regulated stores). Who has the defensible position?

### Options

- A) Engineering — encryption-at-rest is table stakes either way; CMKs earn their operational cost (policy management, rotation, cross-account grants, deletion risk) only where you need key-level access control, auditability, or revocation, and spending that budget on CI caches dilutes attention from the keys that matter
- B) The compliance officer — customer-managed keys put rotation schedules, key policies, and deletion entirely in the company's hands, and more customer control over key material is always more security; applying the strictest arrangement uniformly to every store, including CI caches and build artifacts, also removes any chance of a team misclassifying data into the weaker tier
- C) Engineering, but for the wrong goal — AWS-managed keys should be used everywhere including customer data
- D) Neither — encryption at rest is unnecessary inside a VPC

### Answer

A

### Why

The BR-grade distinction is *what a CMK actually buys*: not stronger
cryptography (same AES-256 either way) but governable key policy —
who can use it, cross-account grants, revocation as a kill switch,
CloudTrail per-use auditing. Where no such boundary is needed, the CMK is
pure liability (a deletable key in front of re-creatable data, more
policies to maintain). Security budgets are attention budgets; uniform
maximalism spends them uniformly, which is to say badly.

### Why not

- B) "More control = more security" ignores that control surfaces are
  also failure and misconfiguration surfaces.
- C) Overshoots into the opposite error: customer-data keys *do* need
  revocation, scoped grants, and audit — the CMK case is real there.
- D) Network placement and at-rest encryption address unrelated threats;
  this is a non-sequitur.

### Probe

A customer's contract now demands the right to revoke AWS's ability to
decrypt their data on 24 hours' notice. Which key arrangement satisfies
that, and what does it cost you operationally?

## aws-cloud-BR-02-security-tradeoffs-q04

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q04
format: what-breaks
difficulty: 5
tags: [break-glass, mfa, availability-vs-control]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
last-verified: 2026-09-26
status: verified
```

### Stem

To eliminate standing admin access, an org routes *all* privileged access
through a just-in-time approval system: every elevation needs a second
approver and expires in 1 hour. There is no other path. What breaks, and
in which incident?

### Scenario

03:00 Regional incident; the approval system runs on the same
infrastructure that is down; one on-call engineer, approvers asleep;
elevation tokens expire mid-remediation every hour.

### Options

- A) Nothing breaks — just-in-time elevation with a second approver and short expiry is the recommended end state for privileged access, and keeping it as the *only* path is precisely the point: any standing credential, however sealed or alarmed, reintroduces the insider risk the design exists to eliminate, so "no exceptions" is the correct posture
- B) Approval latency is the only flaw; auto-approving all requests fixes it
- C) The circular dependency detonates: the JIT system is unavailable during the class of incident that most needs elevation — the missing piece is a monitored, sealed break-glass path (offline credentials in a vault, alarmed on use) that trades a small standing risk for recoverability
- D) The 1-hour expiry is the only flaw; 8-hour tokens fix the design

### Answer

C

### Why

Access control that can lock out the firefighters is a self-DoS waiting
for its trigger; every serious framework pairs JIT/least-privilege with a
break-glass procedure *because* the dependency graph of "who can fix the
system that grants access" must terminate outside the system. The
defensible design prices the break-glass risk honestly: sealed
credentials, physical/vault controls, loud alarms and mandatory
postmortem on any use — a small, observable standing risk purchased
against the unbounded cost of unrecoverable lockout.

### Why not

- A) Mistakes the happy path for the whole design space — the 03:00
  scenario is not an edge case at scale, it is a certainty.
- B) Auto-approval is the abolition of the control, not a fix to it.
- D) Longer tokens ease one symptom while the approval system is still
  down at hour zero.

### Probe

Security argues the break-glass credentials themselves are the org's
biggest insider threat. Design the controls around them — storage,
splitting, detection, drill cadence — and name the residual risk you
accept.

## aws-cloud-BR-02-security-tradeoffs-q05

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q05
format: what-breaks
difficulty: 5
tags: [detection-tuning, alert-fatigue, signal-noise]
source: https://docs.aws.amazon.com/guardduty/latest/ug/findings_suppression-rule.html
last-verified: 2026-09-26
status: verified
```

### Stem

A security team pipes every GuardDuty finding (all severities), all Config
noncompliance, and all Security Hub controls into the on-call pager to
"never miss anything." Three months later a real credential-exfiltration
finding sat unacknowledged for 9 hours. What is the defensible redesign
principle?

### Scenario

Current state: ~1,400 pages/week to a 6-person rotation; acknowledgment median 4 hours; the exfiltration finding was severity 8 and sat in the same queue as S3-bucket-logging-disabled notifications.

### Options

- A) Reduce GuardDuty coverage so fewer findings are generated
- B) Route by consequence, not existence: page only on high-confidence/high-impact classes, batch the rest into daily triage and auto-remediation, and use suppression rules for known-benign patterns — a detection program's output is *response latency on true positives*, which alert volume directly destroys
- C) The 9-hour miss proves detection tools don't work; move budget to prevention only
- D) Add a second on-call rotation dedicated to security findings so twice the page volume can be acknowledged in parallel — 1,400 pages a week is simply an understaffing problem, and with twelve responders instead of six the median acknowledgment time falls below the window in which a severity-8 finding can sit unseen, without touching any routing logic that might accidentally drop a true positive

### Answer

B

### Why

Alert fatigue is a signal-processing failure: pager value is measured in
attention, a fixed resource, so undifferentiated routing spends it on
low-severity noise until real signals queue behind it. The mature program
engineers the *pipeline* — severity/confidence thresholds for paging,
suppression for accepted patterns, auto-remediation for mechanical fixes,
metrics on time-to-acknowledge for the classes that matter. "Never miss
anything" as a routing policy guarantees missing the thing that matters.

### Why not

- A) Reduces *visibility* to fix a *routing* problem — the findings were
  right, the plumbing was wrong.
- C) Prevention-only concedes the entire post-breach timeline; the failure
  was triage design, not detection's existence.
- D) Scales the spend, not the signal-to-noise ratio; both rotations
  fatigue.

### Probe

Your CFO asks for the metric proving the new routing is safer, not just
quieter. Which two numbers do you put on the dashboard, and what trend in
them would force you to widen paging again?

## aws-cloud-BR-02-security-tradeoffs-q06

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q06
format: what-breaks
difficulty: 5
tags: [centralized-egress, inspection, cost-bottleneck]
source: https://docs.aws.amazon.com/whitepapers/latest/building-scalable-secure-multi-vpc-network-infrastructure/centralized-egress-to-internet.html
last-verified: 2026-09-26
status: verified
```

### Stem

Security mandates that all egress from 60 VPCs pass through one
centralized inspection VPC (Transit Gateway → AWS Network Firewall → NAT).
The mandate is applied uniformly — including the data platform's 80 TB/day
S3-bound ETL traffic. What breaks, and what does the negotiated
architecture look like?

### Scenario

TGW data processing plus firewall processing plus NAT processing are all
per-GB; the ETL traffic is AWS-service-bound, high-volume, and
well-characterized; the actual exfiltration concern is generic internet
egress.

### Options

- A) Network Firewall cannot inspect TLS, so the whole centralized model is pointless
- B) Nothing breaks — uniform inspection is always worth any cost
- C) The Transit Gateway hits a hard 1 Gbps ceiling, making the design impossible
- D) Cost and throughput: three per-GB meters on 80 TB/day of *intra-AWS* traffic produce a five-to-six-figure monthly bill for inspecting flows that never touch the internet — the negotiated design keeps centralized inspection for true internet egress while AWS-bound traffic uses VPC endpoints with scoped endpoint policies, which are both cheaper and a *tighter* control for that class

### Answer

D

### Why

Uniformity is the anti-pattern: the control (deep inspection) is matched
to the wrong traffic class. S3-bound ETL through endpoint policies +
`aws:sourceVpce` bucket conditions gets *stronger* guarantees (path pinned
at both ends) than generic inspection provides, at near-zero marginal
cost. The security argument for the split is not "cheaper instead of
safer" but "each class gets the control that actually binds it" — which
is what makes it defensible to the mandate's owner.

### Why not

- A) SNI/certificate-based filtering and TLS-decrypt options exist;
  imperfect TLS visibility argues for tuning, not for abandoning
  centralized egress where it fits.
- B) "Any cost" is never a security position; unpriced mandates get
  quietly bypassed or eat the program's credibility.
- C) TGW scales far beyond that; the ceiling is invented.

### Probe

The data platform now also needs to call three external SaaS APIs from
the same pipelines. Does that traffic go through your endpoint path or
the inspection path — and what prevents the exception from swallowing the
rule over time?

## aws-cloud-BR-02-security-tradeoffs-q07

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q07
format: what-breaks
difficulty: 5
tags: [patching-cadence, availability, vulnerability-window]
source: https://docs.aws.amazon.com/systems-manager/latest/userguide/patch-manager.html
last-verified: 2026-09-26
status: verified
```

### Stem

After a critical RCE drops, the CISO wants emergency same-day patching of
all 2,000 production instances. The platform lead points out the fleet
serves a trading system in market hours and same-day blanket patching
means unrehearsed mid-day restarts. Which position is BR-defensible?

### Scenario

If the CISO's order executes as stated: SSM patch runs with reboots roll across all 2,000 instances during trading hours, including the matching-engine tier that has never been restarted outside a rehearsed weekend window.

### Options

- A) The platform lead's — never deviate from scheduled windows; attackers respect change freezes
- B) The CISO's — any hour of exposure to a critical CVE outweighs any availability consideration
- C) Patch nothing until the vendor releases a fully regression-tested cumulative update next quarter
- D) Neither extreme: triage exposure first — internet-facing and privilege-adjacent hosts patch immediately (with compensating controls like WAF rules or feature disablement bridging the gap), while isolated internal tiers ride the rehearsed maintenance-window pipeline; the vulnerability window and the self-inflicted-outage risk are *both* costs to price per tier

### Answer

D

### Why

Exposure is not uniform, so response shouldn't be: reachable-by-attacker
is the variable that prices the vulnerability window per tier, and
compensating controls (virtual patching at the WAF, disabling the
vulnerable path, network isolation) buy time where restarts are genuinely
dangerous. The defensible answer demonstrates *both* risks quantified —
"unpatched exposure per tier" vs. "unrehearsed change failure rate" —
rather than letting either constituency's absolute win by volume.

### Why not

- A) Change discipline is a means, not an end; a critical RCE on exposed
  hosts is exactly what windows must flex for.
- B) Treats a mid-day trading outage as costless; the business impact of
  the cure can exceed the disease for unreachable tiers.
- C) An indefinite window on a known critical RCE is negligence dressed as
  prudence.

### Probe

Threat intel reports active exploitation in the wild targeting your
industry, but the compensating WAF rule shows a 0.02% false-positive
block rate on legitimate trades. Re-run your triage: what changes?

## aws-cloud-BR-02-security-tradeoffs-q08

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q08
format: what-breaks
difficulty: 5
tags: [secrets-rotation, blast-radius, automation-risk]
source: https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotate-secrets_schedule.html
last-verified: 2026-09-26
status: verified
```

### Stem

An org mandates automated 24-hour rotation for *every* secret, including
the shared credential that 40 legacy batch jobs read at startup from
config files baked at deploy time. Rotation goes live Friday evening.
What breaks, and what was the right sequencing?

### Scenario

The legacy jobs cache credentials for their lifetime and cannot re-fetch;
rotation invalidates the old credential immediately after creating the
new one; jobs launch from a Thursday deploy.

### Options

- A) Nothing breaks — when a rotation completes, Secrets Manager notifies its integrations and pushes the new credential out to every consumer that referenced the secret, including processes already running with a cached copy, so the batch jobs pick up Saturday's value automatically; the Friday go-live is safe by design, which is why the mandate scheduled no consumer-side changes at all
- B) Only cost breaks — rotation Lambdas are expensive at daily frequency
- C) Every legacy job authenticates with a dead credential by Saturday — rotation frequency outran the consumers' ability to refresh; the right sequencing is consumer-side readiness first (fetch-at-use from Secrets Manager, or dual-credential/two-user rotation so the previous secret stays valid one full cycle), then tighten the schedule
- D) The 24-hour frequency is impossible; Secrets Manager's minimum is 30 days

### Answer

C

### Why

Rotation is a *distributed coordination problem* wearing a checkbox's
clothes: the security value is real (bounded credential lifetime), but the
mechanism assumes every consumer can pick up the new value inside the
validity overlap. The alternating-users strategy exists precisely to give
laggard consumers a full cycle of grace. Mandate-first-fix-consumers-later
inverts the dependency and converts a security control into an
availability incident — the sequencing *is* the tradeoff skill.

### Why not

- A) No push mechanism rewrites a running process's cached config; consumers
  must fetch.
- B) Rotation Lambda cost is trivial; the failure is functional.
- D) Secrets Manager can rotate "as often as every four hours"; the
  30-day minimum is invented.

### Probe

One legacy vendor appliance cannot be changed at all — it reads a password
from its own disk. The mandate says 24-hour rotation, no exceptions. What
do you actually do?

## aws-cloud-BR-02-security-tradeoffs-q09

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q09
format: what-breaks
difficulty: 4
tags: [shift-left, pipeline-gates, developer-friction]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/sec-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

A security team adds a blocking scanner suite to CI: any medium-or-higher
finding fails the build. Within a quarter, teams carry 300-item exception
lists, auto-approved. What went wrong in the control design, and what is
the defensible gate policy?

### Scenario

Current state: the gate blocks on ~40% of builds; teams auto-approve exceptions in bulk to ship; new critical findings enter the same 300-item lists as three-year-old low-severity ones and receive identical (non-)attention.

### Options

- A) Blocking on unprioritized findings taught the org to bypass the gate — the defensible policy blocks only on high-confidence, newly *introduced* criticals (diff-aware), tracks the stock of existing findings as burn-down work with owners and SLAs, and treats exception volume itself as the health metric of the control
- B) Scanners should never block builds under any circumstances
- C) The threshold was too lenient — a gate that waves low-severity findings through teaches teams that some findings are ignorable, which is exactly where the exception culture started; blocking on every severity from day one would have kept the finding count pinned at zero and made 300-item exception lists unnecessary in the first place, since no build would ever have shipped carrying debt
- D) The exception lists prove developers cannot be trusted with security decisions

### Answer

A

### Why

A gate that fails most builds most days is a gate the org will re-engineer
into decoration — the 300-item auto-approved list *is* that re-engineering.
Diff-aware blocking ("don't add new criticals") aligns the gate with what
a developer can actually act on in the moment, while stock reduction is
managed as scheduled work. Watching exception volume as a leading
indicator is what separates a control that functions from one that merely
exists.

### Why not

- B) Overcorrection — never-blocking removes the only backstop against
  knowingly shipping fresh criticals.
- C) More blocking on the same unprioritized stream accelerates the bypass
  behavior, it doesn't prevent it.
- D) The developers responded rationally to a control that made shipping
  impossible; the design failed, not the people.

### Probe

Six months into burn-down, a team argues their 40 remaining legacy
findings are all unreachable code and wants a permanent waiver. What
evidence do you require, and who signs the residual risk?

## aws-cloud-BR-02-security-tradeoffs-q10

```yaml
id: aws-cloud-BR-02-security-tradeoffs-q10
format: mcq
difficulty: 5
tags: [data-residency, multi-region, compliance-vs-architecture]
source: https://aws.amazon.com/compliance/gdpr-center/
last-verified: 2026-09-26
status: verified
```

### Stem

Legal requires EU customer data to remain in EU Regions. The engineering
lead proposes full architectural duplication: every service, pipeline, and
ops tool cloned per jurisdiction, no shared control plane. A staff
engineer counters: partition the *data plane* by residency (EU data in EU
Regions, keys in EU KMS, access policies enforcing `aws:RequestedRegion`),
while keeping global shared *control* infrastructure (CI/CD, monitoring,
IAM tooling) that stores no customer data. Who is right, and on what
test?

### Options

- A) Neither — GDPR prohibits using US-headquartered cloud providers at all
- B) The staff engineer — residency obligations attach to the customer data, so the test for each component is "does it store or process in-scope data?"; duplicating data-free control planes multiplies operational surface and drift risk without adding a single compliance property
- C) The engineering lead — European regulators expect full physical and operational separation of everything a company runs per jurisdiction, shared tooling included; a duplicated stack with no shared control plane is the only architecture an auditor can certify without tracing individual data flows, an exercise that rarely survives discovery intact
- D) The staff engineer's model, but only if EU data is also mirrored to a US Region for DR

### Answer

B

### Why

Compliance boundaries are *data-flow* boundaries: the defensible
architecture traces which components touch in-scope data and applies
controls there (Region pinning via SCP conditions, EU-resident KMS keys,
scoped access with audit), while shared tooling that handles only
metadata/telemetry stays global. Full duplication is compliance theater
with real costs — two of everything means half the operational attention
per copy, and drift between copies becomes its own audit finding.

### Why not

- A) Misstates the legal landscape (transfer mechanisms and EU Regions
  exist for this); also a dodge of the architecture question.
- C) Overstates the typical obligation; residency and transfer rules
  govern the data, not the nationality of every supporting system — and
  where stricter sovereignty rules do apply, they still name the data and
  workloads, which is the same test.
- D) Mirroring EU data to a US Region violates the requirement the design
  exists to satisfy — DR for EU data means a *second EU* Region.

### Probe

Your global monitoring system ingests application logs, and a developer's
debug statement starts logging email addresses. The clean partition just
leaked. What is the systemic fix — not the one-off cleanup?
