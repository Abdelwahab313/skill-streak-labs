---
lesson: sre-L2-01-error-budget-policy
title: Error budget policy
skill: sre
track: slos-budgets
level: L2
status: verified
version-pin: "none; practice facts cite sre.google (SRE book, workbook)"
question-count: 12
updated: 2026-09-28
---

## sre-L2-01-error-budget-policy-q01

```yaml
id: sre-L2-01-error-budget-policy-q01
format: mcq
difficulty: 2
tags: [policy-approval, stakeholders, enforcement]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your SRE lead has drafted the checkout service's first error budget policy
and wants the CTO to sign it so that it carries weight. Whose approval does
the policy need to work?

Constraints: 40 engineers; the checkout service has a product manager and a
development team; the SREs will defend the SLO.

### Options

- A) The CTO alone, so that a freeze has executive authority behind it
- B) The product manager, the development team and the SREs, each signing off
- C) The SRE team alone, since it owns the SLI and the alerting
- D) The on-call rotation, since it takes the pages when the budget burns

### Answer

B

### Why

"Getting the error budget policy approved by all key stakeholders — the
product manager, the development team, and the SREs — is a good test for
whether the SLOs are fit for purpose", and "if all three parties do not
agree to enforce the error budget policy, you need to iterate on the SLIs
and SLOs until all stakeholders are happy". Each party signs because each
party has to act when the budget runs out.

### Tradeoffs

- A) wins when the organization is small enough that the CTO is the product owner making velocity trades — here a product manager and a dev team exist and have agreed to nothing.
- B) fits — accept: a slower approval, and the chance that one party forces the SLO to be relaxed first. Every party that must act under the policy has agreed to act.
- C) breaks at the first freeze — a development team that never agreed to stop releasing will not, and the policy becomes a report instead of a decision tool.
- D) breaks at authority — the rotation cannot deprioritize features or approve a production freeze.

## sre-L2-01-error-budget-policy-q02

```yaml
id: sre-L2-01-error-budget-policy-q02
format: mcq
difficulty: 2
tags: [release-policy, budget-remaining, slo-miss-policy]
source: https://sre.google/workbook/error-budget-policy/
last-verified: 2026-09-28
status: verified
```

### Stem

The checkout error budget stands at 85% spent with two weeks left in the
four-week window, and Friday's release carries a large feature launch. What
does the policy call for?

Constraints: your team adopted the workbook's example error budget policy
verbatim; the service is within SLO; the release policy already applies its
usual canary.

### Options

- A) Ship Friday under the normal release policy
- B) Halt the launch until the budget has recovered
- C) Slow releases to one per week until the window rolls over
- D) Escalate to the CTO for a decision on the launch

### Answer

A

### Why

The example policy's first clause: "If the service is performing at or above
its SLO, then releases (including data changes) will proceed according to
the release policy." Its halt fires only when the budget for the preceding
four weeks is exceeded; 85% spent is a warning for the release's canary, not
a trigger.

### Tradeoffs

- A) fits — accept: a launch that goes wrong exceeds the budget and halts the releases after it. The example policy releases per the release policy while the service is at or above SLO.
- B) wins when the four-week budget is exceeded, the policy's only halt trigger — here 15% remains.
- C) wins when your policy adopts graduated responses near exhaustion, which the SRE book names as a subtler alternative to on/off control — the example policy has no such clause.
- D) breaks at the escalation clause — it covers disagreements about the budget calculation or the actions it defines, and there is none.

## sre-L2-01-error-budget-policy-q03

```yaml
id: sre-L2-01-error-budget-policy-q03
format: debug-snippet
difficulty: 2
tags: [policy-contents, concrete-actions, escalation-path]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

A reviewer says the draft error budget policy below has no teeth, and asks
you to name the defect before it goes to the product manager. What is it?

Constraints: the SLO is approved; the policy is meant to drive decisions
when the budget is exhausted.

### Code

```
Error budget policy - Checkout API (draft v0.2)

SLO: 99.9% of requests succeed, four-week rolling window.

When the error budget is exhausted, the team should consider
prioritizing reliability work over new features until things
improve. Any disagreements will be discussed in the weekly sync.
```

### Options

- A) The window should be a calendar month so that budget reports line up with the finance calendar
- B) The policy restates the SLO, which belongs only in the SLO document and will drift out of sync
- C) It names no concrete action, no owner for it and no escalation path, so exhaustion changes nothing
- D) It lacks the boilerplate paragraph explaining what an error budget is to readers who are new to the idea

### Answer

C

### Why

The workbook: "To make error budget enforcement decisions, you need to start
with a written policy. This policy should cover the specific actions that
must be taken when a service has consumed its entire error budget for a
given period of time, and specify who will take them", plus "a clear
escalation path to follow if there is disagreement". "Should consider" and
"the weekly sync" commit nobody to anything, so compliance is "simply
another KPI".

### Why not

- A) Rolling windows are the workbook's recommendation; a calendar month is a choice for the SLO document, not a policy defect.
- B) The example policy summarizes the service and the budget arithmetic; a brief restatement is expected context.
- D) The workbook marks the error budget overview as optional, "depending upon the audience's level of error budget experience".

## sre-L2-01-error-budget-policy-q04

```yaml
id: sre-L2-01-error-budget-policy-q04
format: cloze-config
difficulty: 2
tags: [budget-arithmetic, request-based-budget, policy-background]
source: https://sre.google/workbook/error-budget-policy/
last-verified: 2026-09-28
status: verified
```

### Stem

You are filling in the background section of the policy so that readers can
check the budget arithmetic. Fill in the number of allowed errors.

Constraints: availability SLO 99.95%; 2,500,000 requests in the four-week
window.

### Config

```
Background
  An error budget is 1 minus the SLO of the service.
  A 99.95% SLO service has a 0.05% error budget.
  If our service receives 2,500,000 requests in four weeks, a 99.95%
  availability SLO gives us a budget of ____ errors over that period.
```

### Answer

`1250` (accepted: `1,250`)

### Why

The example policy's background states the rule and an instance of it: "An
error budget is 1 minus the SLO of the service ... If our service receives
1,000,000 requests in four weeks, a 99.9% availability SLO gives us a budget
of 1,000 errors over that period." At 99.95% the budget is 0.05% of the
requests, so 2,500,000 × 0.0005 = 1,250 failures before the window is out
of SLO.

### Verified-output

```
== L2-01 q04 budget errors
1249.9999999998624 1250.0
```

Python 3.12 (darwin/arm64), computed as 2,500,000 × (1 − 0.9995) and as 2,500,000 − 0.9995 × 2,500,000.

## sre-L2-01-error-budget-policy-q05

```yaml
id: sre-L2-01-error-budget-policy-q05
format: predict-output
difficulty: 3
tags: [rolling-window, release-halt, budget-recovery]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
trap: true
```

### Stem

The policy halts releases while the service is out of SLO, and a teammate
asks how long a two-hour full outage keeps checkout out of SLO. What does
the script print?

Constraints: SLO 99.9% over a 28-day rolling window; constant request rate;
no other errors before or after; the outage ran from 00:00 to 02:00 on
day 3.

### Code

```python
SLO, WINDOW_MIN = 0.999, 28 * 24 * 60
budget_min = (1 - SLO) * WINDOW_MIN                 # full-outage minutes per window
outage_start, outage_end = 3 * 24 * 60, 3 * 24 * 60 + 120
t = outage_end
while True:
    lo = t - WINDOW_MIN
    overlap = max(0, min(outage_end, t) - max(outage_start, lo))
    if overlap <= budget_min:
        break
    t += 1
print(f"budget {budget_min:.2f} min; back within SLO {(t - outage_end) / 1440:.1f} days "
      f"after the outage ends (day {t / 1440:.1f})")
```

### Options

- A) `budget 40.32 min; back within SLO 0.0 days after the outage ends (day 3.1)`
- B) `budget 40.32 min; back within SLO 1.0 days after the outage ends (day 4.1)`
- C) `budget 40.32 min; back within SLO 14.0 days after the outage ends (day 17.1)`
- D) `budget 40.32 min; back within SLO 28.0 days after the outage ends (day 31.1)`

### Answer

D

### Why

A rolling window carries the outage until it ages out: "if you have a large
outage on the final day of a month, your user doesn't suddenly forget about
it on the first day of the following month". The budget is 0.1% of 40,320
minutes, 40.32 minutes, and the window is within SLO only once no more than
40.32 of the outage's 120 minutes remain inside it, 27.97 days after it
ended. Under a halt-while-out-of-SLO policy that is a freeze of almost the
whole window, which is why the example policy's halt is a serious step.

### Why not

- A) Treats the budget as a daily allowance that resets at midnight; the window is 28 days long.
- B) Assumes budget is "earned back" at the SLO's rate, so a day of clean traffic pays off the outage; a rolling SLI has no repayment, only expiry.
- C) Halves the window as if the outage sat in its middle; the window is measured back from now, so the outage leaves it a full 28 days after it happened.

### Verified-output

```
budget 40.32 min; back within SLO 28.0 days after the outage ends (day 31.1)
```

Python 3.12 (darwin/arm64); checked a second way as (40,320 − 40.32) minutes = 27.97 days.

## sre-L2-01-error-budget-policy-q06

```yaml
id: sre-L2-01-error-budget-policy-q06
format: order-steps
difficulty: 2
tags: [policy-rollout, stakeholder-agreement, documentation]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is introducing its first error budget policy for the payments API;
order the workbook's steps from a drafted SLO to an enforceable policy.

Constraints: the SLO is drafted but not agreed; the product manager, the dev
lead and the SRE lead are the stakeholders.

### Steps

- A) The team defending the SLO confirms the agreed target is achievable without heroic effort
- B) Product and development agree a target that is good enough for users
- C) Write the policy: the actions on exhaustion, who takes them, and the escalation path
- D) Get the policy approved by the product manager, the developers and the SREs
- E) Publish it with authors, approvers, the approval date and a revisit date

### Answer

B, A, C, D, E

### Why

The workbook's preconditions for an error budget approach run in this order:
SLOs "that all stakeholders in the organization have approved as being fit
for the product", then agreement from "the people responsible for ensuring
that the service meets its SLO" that it can be met under normal
circumstances, then the commitment "formalized in an error budget policy".
The policy is approved by the same three parties and documented with its
authors, reviewers, approvers, approval date and revisit date.

## sre-L2-01-error-budget-policy-q07

```yaml
id: sre-L2-01-error-budget-policy-q07
format: mcq
difficulty: 3
tags: [slo-decision-matrix, slo-coverage, tighten-slo]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

At the quarterly review the payments API has met its SLO all quarter, the
on-call took two pages in three months, and support shows rising complaints
about failed payments. What does the workbook's decision matrix call for?

Constraints: SLO met; toil low; customer satisfaction low.

### Options

- A) Loosen the SLO, since it is being met with room to spare
- B) Increase alerting sensitivity so that pages arrive sooner
- C) Tighten the SLO so that the failures customers see start spending budget
- D) Offload toil and fix the product before touching the SLO

### Answer

C

### Why

Table 2-5's row for SLO met, toil low, satisfaction low is "Tighten SLO". A
met SLO next to unhappy customers means the objective lacks coverage: "If
your SLIs indicated a problem, but your SLOs didn't prompt anyone to notice
or respond, you may need to tighten your SLO", and the failures customers
report must start consuming budget before the policy can act on them.

### Tradeoffs

- A) wins when the SLO is missed while customers are happy, the matrix's loosen row — here it is met and customers are unhappy.
- B) wins when the SLO is missed with low toil and unhappy customers — here the SLO is met, so more sensitive alerts have nothing to fire on.
- C) fits — accept: a tighter target the team must now defend, and budget spent on failures it used to ignore. It is the matrix's row for met, low toil, low satisfaction.
- D) wins when toil is high — here the on-call took two pages in a quarter.

## sre-L2-01-error-budget-policy-q08

```yaml
id: sre-L2-01-error-budget-policy-q08
format: mcq
difficulty: 2
tags: [release-halt, security-exception, p0-exception]
source: https://sre.google/workbook/error-budget-policy/
last-verified: 2026-09-28
status: verified
```

### Stem

Checkout exceeded its four-week budget on Monday and releases are halted; on
Wednesday a security patch for a library CVE and a finished feature are both
waiting in the same release train. What ships?

Constraints: policy verbatim from the workbook's example; the service is
still out of SLO.

### Options

- A) Both, since they are already bundled in the same release train
- B) Neither, until the service is back within its SLO
- C) The feature first, since it was canaried before the halt began
- D) The security patch alone, under the policy's exception

### Answer

D

### Why

The example policy's halt is not total: "we will halt all changes and
releases other than P0 issues or security fixes until the service is back
within its SLO". The patch qualifies and ships; the feature does not, so it
waits, and it cannot ride along in a bundle without turning the exception
into a loophole.

### Tradeoffs

- A) breaks at the bundle — the feature rides the exception, and the policy halts all changes other than P0 issues or security fixes.
- B) wins when the policy has no security exception — the example policy has one, and holding a CVE fix is its own risk.
- C) breaks at the halt — canary status does not lift it; only being back within SLO does.
- D) fits — accept: unbundling the patch into its own release, and a finished feature that waits. The exception exists for exactly P0 issues and security fixes.

## sre-L2-01-error-budget-policy-q09

```yaml
id: sre-L2-01-error-budget-policy-q09
format: predict-output
difficulty: 2
tags: [budget-driven-prioritization, reliability-projects, incident-cost]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

Product asks which reliability project to fund first, rollback automation
or a replicated database, and you score each by the error budget it would
save per year. What does the script print?

Constraints: 97% availability SLO with a budget of 109,897 errors per four
weeks; a bad release costs 14,066 errors and happens 3 times a year; the
database host fails once in five years and costs 72,000 errors.

### Code

```python
budget = 109_897
for name, per_year, errors in [("rollback automation", 3, 14_066),
                               ("replicated database", 0.2, 72_000)]:
    print(f"{name}: {per_year * errors / budget:.2f} budgets per year")
```

### Options

- A) `rollback automation: 0.13 budgets per year` then `replicated database: 0.38 budgets per year`
- B) `rollback automation: 0.38 budgets per year` then `replicated database: 0.13 budgets per year`
- C) `rollback automation: 0.13 budgets per year` then `replicated database: 0.66 budgets per year`
- D) `rollback automation: 0.38 budgets per year` then `replicated database: 0.66 budgets per year`

### Answer

B

### Why

The workbook prices incidents in budget: a bad release "used 13% of our
error budget", a database restore 65%, and with "two or three bad releases
that require rollbacks per year" against one server failure in five years,
"bad pushes cost twice as much error budget as database failures". Per year
that is 3 × 14,066 / 109,897 = 0.38 budgets against 0.2 × 72,000 / 109,897 =
0.13, so the release problem is funded first.

### Why not

- A) Ranks by cost per incident, where the database outage's 65% beats a release's 13%; the yearly frequency reverses it.
- C) Reports the database outage's 65% per event as if it happened every year.
- D) Same error for the database line; only the release line is a yearly figure.

### Verified-output

```
rollback automation: 0.38 budgets per year
replicated database: 0.13 budgets per year
```

Python 3.12 (darwin/arm64); checked a second way as 42,198 / 109,897 = 0.384 and 14,400 / 109,897 = 0.131.

## sre-L2-01-error-budget-policy-q10

```yaml
id: sre-L2-01-error-budget-policy-q10
format: what-breaks
difficulty: 3
tags: [escalation-path, calculation-dispute, freeze]
source: https://sre.google/workbook/error-budget-policy/
last-verified: 2026-09-28
status: verified
```

### Stem

SRE's dashboard shows checkout at 104% of its four-week budget and the
freeze is on; the dev lead's dashboard shows 92% for the same SLI with a
different aggregation and asks to ship. What happens next under a
well-formed policy?

Constraints: the policy names the CTO as decider for disputes about the
budget calculation; the SLI definition itself is agreed; both dashboards are
in the room.

### Scenario

The freeze is announced on Monday; on Tuesday the dev lead posts the 92%
figure and a release request.

### Options

- A) The dispute goes to the CTO named in the policy while the freeze stands
- B) SRE's number stands because SRE owns the SLI and the dashboards
- C) The freeze is lifted until the two teams agree on one calculation
- D) The SLO approval loop is reopened and the SLI re-agreed before any freeze

### Answer

A

### Why

The example policy: "In the event of a disagreement between parties
regarding the calculation of the error budget or the specific actions it
defines, the issue should be escalated to the CTO to make a decision." The
workbook requires the policy to carry "a clear escalation path to follow if
there is disagreement on the calculation", so that neither side settles it by
force or by shipping.

### Tradeoffs

- A) fits — accept: a day or two of freeze that may prove unnecessary, and the CTO's time. The escalation path exists for exactly a calculation dispute.
- B) breaks at buy-in — a policy enforced by one party against the other's data stops being the joint decision tool, and the dev team goes back to the approval stage.
- C) breaks at the users — releases resume while the service may be out of SLO, the situation the policy exists to prevent.
- D) wins when the SLI definition itself is contested, which belongs in the SLO approval loop — here the SLI is agreed and the argument is about one window's arithmetic.

## sre-L2-01-error-budget-policy-q11

```yaml
id: sre-L2-01-error-budget-policy-q11
format: mcq
difficulty: 2
tags: [review-cadence, slo-document, slo-maturity]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

The first SLO document and error budget policy for the payments API go live
on Monday, and a teammate proposes the standard annual review. What review
cadence do you set?

Constraints: the targets were derived from four weeks of data; the team has
never run a budget policy before.

### Options

- A) Annually, together with the team's other operational documents
- B) After every incident that spends a share of the budget
- C) Once per release, so that the numbers track the product
- D) Monthly at first, then quarterly once the targets have held

### Answer

D

### Why

"How often you review an SLO document depends on the maturity of your SLO
culture. When starting out, you should probably review the SLO frequently —
perhaps every month. Once the appropriateness of the SLO becomes more
established, you can likely reduce reviews to happen quarterly or even less
frequently." Targets set on four weeks of data are the least established
kind.

### Tradeoffs

- A) wins when the SLO culture is mature and the targets have held for quarters — the workbook's later cadence, not the first one.
- B) breaks at quiet months — a target set on four weeks of data goes unexamined until something breaks, and postmortems already carry incident-driven changes.
- C) breaks at churn — weekly releases would re-litigate targets that need weeks of data to judge.
- D) fits — accept: a monthly meeting to hold while the targets settle. New SLOs are reviewed frequently and relaxed to quarterly later.

## sre-L2-01-error-budget-policy-q12

```yaml
id: sre-L2-01-error-budget-policy-q12
format: what-breaks
difficulty: 3
tags: [dependency-outages, policy-gaps, recorded-decisions]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

A CDN outage pushed the storefront over its four-week budget, the
developers argue the freeze should not apply because nothing they own
failed, and the policy says nothing about dependencies. What do you change
in the policy?

Constraints: the product manager and the dev lead have not agreed to either
approach; the next CDN incident is a matter of time.

### Scenario

Two days of argument in the weekly sync; the freeze is applied on Monday and
lifted on Tuesday.

### Options

- A) Adopt the freeze-regardless-of-cause rule now and apply it to this outage
- B) Decide which school the policy follows for dependency misses, record it, and get it approved
- C) Adopt the no-freeze-for-dependency-outages rule now, since the team did not cause the miss itself
- D) Escalate this outage and every future dependency outage to the CTO case by case

### Answer

B

### Why

The workbook names both schools ("your team should not halt releases ... as
your system didn't cause the issue" and "enact a change freeze ... regardless
of the cause"), says the second "will make your users happier", and then
tells you to "decide what is most appropriate for your service and its
dependencies, and record that decision for posterity in your documented
error budget". A policy silent on the case re-runs the argument at every
dependency outage.

### Tradeoffs

- A) wins when the stakeholders have agreed to it — the workbook favours this school for users, but a rule imposed mid-argument has no approval behind it.
- B) fits — accept: this outage is settled by escalation, and the recorded decision may go against your team's preference. The next CDN outage has a rule waiting for it.
- C) wins when freezing is impractical for the dependency in question, which the workbook allows — again only as an approved, recorded choice.
- D) breaks at the CTO's calendar — escalation is for disagreements about calculation or actions; a missing rule is a policy gap that recurs every time.
