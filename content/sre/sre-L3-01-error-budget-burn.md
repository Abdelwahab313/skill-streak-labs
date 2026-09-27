---
lesson: sre-L3-01-error-budget-burn
title: Error budget burn & burn-rate alerts
skill: sre
track: slos-budgets
level: L3
status: verified
version-pin: "Prometheus 3.15.0 (promtool)"
question-count: 12
updated: 2026-09-27
---

## sre-L3-01-error-budget-burn-q01

```yaml
id: sre-L3-01-error-budget-burn-q01
format: order-steps
difficulty: 3
tags: [burn-rate-alerts, alert-precision, reset-time, alert-recall]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

Your team is replacing the checkout API's 10-minute error-rate page one change
at a time. Order the designs so each one fixes the main weakness of the one
before it.

Constraints: SLO 99.9% over 30 days; every step keeps the same SLO.

### Steps

- A) Page when the 1-hour error ratio exceeds the rate that spends 5% of budget in an hour
- B) Page when the 10-minute error ratio reaches 0.1%
- C) Page on 14.4× over 1h and 5m or 6× over 6h and 30m; ticket on 1× over 3d and 6h
- D) Page when the 36-hour error ratio exceeds 0.1%
- E) Page on 14.4× over 1h or 6× over 6h; ticket on 1× over 3 days

### Answer

B, D, A, E, C

### Why

The 10-minute rule has low precision: 0.1% errors for 10 minutes pages while
spending 0.02% of the budget, up to 144 pages a day. The 36-hour window fixes
precision but keeps firing for 36 hours after a full outage. A 1-hour window at
the 5%-in-an-hour burn rate keeps the budget spend fixed with a reset of 58 minutes, but a 35× burn never
alerts while it exhausts the budget in 20.5 hours. Adding burn rates restores
recall, and ANDing each long window with a short one (1/12 its length) lets the
alert stop minutes after the errors stop.

## sre-L3-01-error-budget-burn-q02

```yaml
id: sre-L3-01-error-budget-burn-q02
format: cloze-config
difficulty: 3
tags: [burn-rate, budget-share, prometheus-rules]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

Your team wants the checkout page to fire once one hour of errors has spent 5%
of the 30-day error budget, using a single window. Fill in the burn-rate
multiplier.

Constraints: SLO 99.9% over 30 days; one 1-hour window; page at 5% of budget
spent.

### Config

```yaml
groups:
  - name: slo
    rules:
      # recording rule job:slo_errors_per_request:ratio_rate1h =
      #   sum(rate(slo_errors[1h])) by (job) / sum(rate(slo_requests[1h])) by (job)
      - alert: CheckoutErrorBudgetBurn
        expr: job:slo_errors_per_request:ratio_rate1h{job="checkout"} > ____ * 0.001
        labels:
          severity: page
```

### Answer

`36` (accepted: `36.0`)

### Why

Burn rate is how fast the service spends budget relative to the SLO: a share
of budget over a window needs burn = share × period / window = 0.05 × 720 h /
1 h = 36, the value the workbook states for 5% in one hour. Multiplying by
0.001 (1 − SLO) turns the burn rate into the error ratio the recording rule
measures, here 3.6%.

### Verified-output

```
Checking rules_36.yml
  SUCCESS: 5 rules found
```

promtool 3.15.0 (prom/prometheus image, linux/arm64); the checked group holds this alert with `36` filled in, plus the four ratio_rate recording rules (5m, 30m, 1h, 6h).

## sre-L3-01-error-budget-burn-q03

```yaml
id: sre-L3-01-error-budget-burn-q03
format: cloze-config
difficulty: 3
tags: [multiwindow-alerts, short-window, reset-time]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

You are adding a short window to each pair of the checkout page so that it
stops firing soon after a fix. Fill in the short window for the 6-hour pair,
using the workbook's ratio between long and short windows.

Constraints: SLO 99.9% over 30 days; page pairs 14.4× over 1 hour and 6× over
6 hours; recording rules exist for 5m, 30m, 1h and 6h.

### Config

```yaml
      - alert: CheckoutErrorBudgetBurn
        expr: |
          (
            job:slo_errors_per_request:ratio_rate1h{job="checkout"} > (14.4*0.001)
          and
            job:slo_errors_per_request:ratio_rate5m{job="checkout"} > (14.4*0.001)
          )
          or
          (
            job:slo_errors_per_request:ratio_rate6h{job="checkout"} > (6*0.001)
          and
            job:slo_errors_per_request:ratio_rate____{job="checkout"} > (6*0.001)
          )
        labels:
          severity: page
```

### Answer

`30m`

### Why

The workbook's guideline is a short window 1/12 the length of the long one, so
6 hours pairs with 30 minutes, as 1 hour pairs with 5 minutes. The long window
proves the budget share was spent; the short window proves the burn is still
happening, so the ANDed pair clears soon after the errors stop instead of when
the long window empties.

### Verified-output

```
Checking rules.yml
  SUCCESS: 5 rules found
```

promtool 3.15.0 (prom/prometheus image, linux/arm64); the checked group holds this alert with `30m` filled in, after the four ratio_rate recording rules.

## sre-L3-01-error-budget-burn-q04

```yaml
id: sre-L3-01-error-budget-burn-q04
format: predict-output
difficulty: 4
tags: [multiwindow-alerts, reset-time, prometheus-rules]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
trap: true
```

### Stem

The checkout API failed every request from minute 10 to minute 20, then
recovered fully. At which evaluation minute does the page below first stop
firing?

Constraints: rules evaluated every minute; 600 requests per minute throughout;
rule and input exactly as shown.

### Code

```yaml
# rules.yml, one group: ratio_rate5m/30m/1h/6h recording rules, each
#   sum(rate(slo_errors[W])) by (job) / sum(rate(slo_requests[W])) by (job)
- alert: CheckoutErrorBudgetBurn
  expr: |
    (
      job:slo_errors_per_request:ratio_rate1h{job="checkout"} > (14.4*0.001)
    and
      job:slo_errors_per_request:ratio_rate5m{job="checkout"} > (14.4*0.001)
    )
    or
    (
      job:slo_errors_per_request:ratio_rate6h{job="checkout"} > (6*0.001)
    and
      job:slo_errors_per_request:ratio_rate30m{job="checkout"} > (6*0.001)
    )
  labels:
    severity: page

# promtool test input (interval 1m)
input_series:
  - series: 'slo_requests{job="checkout"}'
    values: '0+600x120'
  - series: 'slo_errors{job="checkout"}'
    values: '0x10 600+600x9 6000x100'
```

### Options

- A) Minute 24, when the 5-minute window stops holding errors
- B) Minute 49, when the 30-minute window stops holding errors
- C) Minute 79, when the 1-hour window stops holding errors
- D) Minute 379, when the 6-hour window stops holding errors

### Answer

B

### Why

Each pair fires only while both of its windows exceed the threshold, and the
page is the OR of the pairs. At minute 24 the 1h pair releases because its 5m
leg is empty, but ten minutes of full outage spent about 23% of the budget, so
the 6h ratio stays far above 0.6% and the 6h pair holds the page until its 30m
leg empties at minute 49. The workbook's "ceasing to fire five minutes later"
describes the 1-hour pair alone.

### Why not

- A) The workbook's five-minute reset for the 1h pair, applied to a rule that
  also carries the slower 6h pair.
- C) Assumes the long window sets the reset time; the ANDed short window
  releases each pair first.
- D) Same long-window assumption, applied to the 6-hour pair.

### Verified-output

```
  SUCCESS
```

promtool 3.15.0 (prom/prometheus image, linux/arm64), `promtool test rules` on the rule and input above, asserting the page firing at minutes 11, 24 and 48 and absent at minute 49; the same input on the 1h pair alone asserts firing at 23 and absent at 24.

## sre-L3-01-error-budget-burn-q05

```yaml
id: sre-L3-01-error-budget-burn-q05
format: debug-snippet
difficulty: 3
tags: [multiwindow-alerts, alert-precision, reset-time]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

Since a teammate's refactor, the checkout page fires on 5-minute blips of 2%
errors that spend 0.23% of the budget, and keeps firing about an hour after
every rollback. Which diagnosis fits?

Constraints: SLO 99.9% over 30 days; the page should need 2% of budget spent
and clear within minutes of recovery.

### Code

```yaml
      - alert: CheckoutErrorBudgetBurn
        expr: |
          job:slo_errors_per_request:ratio_rate1h{job="checkout"} > (14.4*0.001)
          or
          job:slo_errors_per_request:ratio_rate5m{job="checkout"} > (14.4*0.001)
        labels:
          severity: page
```

### Options

- A) The windows are joined with `or`, so either window alone fires the page
- B) The 5-minute window is too short; the 1-hour pair needs `ratio_rate30m`
- C) The threshold must read `> 14.4`, because rules compare burn rates directly
- D) The rule lacks `for: 5m`, so short blips page before they are confirmed

### Answer

A

### Why

A multiwindow pair must require both windows: the 1h leg proves 2% of the
budget is gone and the 5m leg proves the burn is still on. With `or`, the 5m leg
alone pages on a 2% blip (burn 20× for five minutes), and after a rollback the
1h leg alone keeps paging until the hour of errors ages out. Replacing `or`
with `and` fixes both symptoms.

### Why not

- B) Borrows the 6h pair's short window; 1/12 of one hour is 5 minutes.
- C) Confuses burn rate with error ratio; the recording rule yields a ratio of at
  most 1, so `> 14.4` never fires.
- D) The workbook advises against durations for SLO alerts, and `for` does
  nothing about the hour-long firing after recovery.

### Verified-output

```
Checking rules_or.yml
  SUCCESS: 5 rules found

  SUCCESS

  SUCCESS

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image, linux/arm64), 600 requests per minute; tests assert: 2% errors from minute 10 to 15 fire the `or` rule at minute 15 but not the `and` version; after 100% errors from minute 10 to 20, the `or` rule still fires at minute 78 and clears at 79.

## sre-L3-01-error-budget-burn-q06

```yaml
id: sre-L3-01-error-budget-burn-q06
format: what-breaks
difficulty: 4
tags: [burn-rate, low-slo-target, alert-tuning]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

Your team copied the fleet's page rule to a batch-ingest API whose SLO is 90%
over 30 days, swapping 0.001 for 0.1. Which page set pages within an hour of
the outage below?

Constraints: SLO 90% over 30 days, set by product and not open to change; a
full outage must page within 60 minutes.

### Scenario

At 02:00 the ingest API starts failing every request and keeps failing.

### Options

- A) 14.4× over 1h and 5m, or 6× over 6h and 30m, the fleet rule as copied
- B) 7.2× (1% of budget) over 1h and 5m, or 6× over 6h and 30m
- C) 6× over 6h and 30m only, dropping the 1-hour pair from the rule
- D) Raise the SLO to 99%, then keep the fleet's 14.4× and 6× pairs

### Answer

B

### Tradeoffs

- A) breaks at the first hour of a full outage — 14.4× needs a 144% error ratio under a 90% SLO, so only the 6h pair fires, after 3.6 hours.
- B) fits — accept: a per-service burn rate outside the fleet standard, the kind of exception the workbook warns becomes toil at scale. 7.2× needs 72% errors, so it pages 44 minutes in, with about 1% of the budget spent.
- C) wins when a page 3.6 hours into a full outage is acceptable for batch ingest — here it must land within the hour.
- D) wins when product agrees users need 99%, where 14.4× is a reachable 14.4% error ratio — here product has fixed the target at 90%.

### Why

A burn rate is the error ratio divided by 1 − SLO, so under a 90% SLO a full
outage burns at most 10×, and one hour of it spends only 1.4% of the budget;
the workbook notes the 2%-in-an-hour page "could never fire". Choosing a share
reachable in an hour, 1% (burn = 0.01 × 720 h / 1 h = 7.2), restores a page
inside 60 minutes while the 6h pair still catches slower burns.

### Verified-output

```
  SUCCESS

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image, linux/arm64), 6 hours of clean traffic then 100% errors; tests assert the copied rule absent at +60 and +216 minutes and firing at +217, and the 7.2× rule absent at +43 and firing at +44.

## sre-L3-01-error-budget-burn-q07

```yaml
id: sre-L3-01-error-budget-burn-q07
format: mcq
difficulty: 3
tags: [extreme-availability, canary, error-budget]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

Your team's payments-auth service has signed a contract for 99.999%
availability per 30 days, at 2,000 requests per second. Which approach defends
that target?

Constraints: target contractual and fixed; a full outage spends the whole
budget in 26 seconds; backend releases ship daily.

### Options

- A) Page on 14.4× over 1h and 5m, and auto-roll back on that page
- B) Track 99.999% as an aspirational SLO beside a 99.99% committed one
- C) Page on every failed request, so that no error goes unexamined
- D) Release each change to 1% of users first, then widen in stages

### Answer

D

### Tradeoffs

- A) breaks at a full outage — the budget is gone in 26 seconds, less than many metric collection intervals, before the page or the rollback lands.
- B) wins when the tighter target is not yet promised to anyone — here it is contractual, so 99.999% is the committed SLO.
- C) wins when requests are rare, high-value one-offs that are not retried — here the budget allows about 1.2 failed requests a minute, each one a page.
- D) fits — accept: slower rollouts and the staging machinery to run them. A bad change seen by 1% of users burns the budget 100× slower, leaving 43 minutes to act.

### Why

At 99.999% over 30 days the budget is 26 seconds of full outage, and the
workbook warns that even an alert wired to automated resolution may see the
whole budget spent before it mitigates. The workbook's answer is to make
a 100% outage unlikely by design: a change that fails for a 1% slice spends
budget at 1% of the rate, so there are 43 minutes before exhaustion.

## sre-L3-01-error-budget-burn-q08

```yaml
id: sre-L3-01-error-budget-burn-q08
format: mcq
difficulty: 4
tags: [low-traffic, combining-services, synthetic-traffic]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

Your team's partner-export API gets 10 requests per hour, so one failed request
spends 13.9% of its 30-day budget and pages at once. Which change do you make?

Constraints: SLO 99.9% over 30 days, fixed by product; callers are partners'
integrations you do not control; a prober can only run exports against a test
tenant, whose job states real customers never share; the same binary serves
three other request types on the same database, 1,200 requests per hour
pooled.

### Options

- A) Run a prober that sends a synthetic export request every minute
- B) Ship client retries with exponential backoff and jitter to callers
- C) Pool the export SLI with the binary's three other request types
- D) Lower the SLO to 99%, so one failure stays under the page threshold

### Answer

C

### Tradeoffs

- A) breaks at a failure only real customers' job states reach — the test-tenant probes keep passing, dilute the ratio and hide it.
- B) wins when you own the client and can ship the retry logic — here the callers are partners' integrations.
- C) fits — accept: a full export-only outage burns the pooled budget at about 8×, so only the 6h pair pages, about 4.3 hours in.
- D) wins when product agrees a single failed export does not warrant a page — here product has fixed the target.

### Why

At 10 requests per hour the 30-day budget is about seven failed requests, so
any single failure looks like a major burn. Pooled at 1,200 requests per hour,
the budget grows to 864 failures and one failure spends about 0.12% of it (a
0.83× hourly burn), so only systemic failures page. The shared database makes
the pool a common failure domain, and the workbook lists pooling
alongside synthetic traffic, client changes and a lower SLO.

## sre-L3-01-error-budget-burn-q09

```yaml
id: sre-L3-01-error-budget-burn-q09
format: mcq
difficulty: 3
tags: [alerting-at-scale, request-classes, slo-targets]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

Your platform team is setting up SLO alerts for a service with 100 request
types, from login to background notification polling. How do you set the
targets and the alert parameters?

Constraints: 3 SREs own the alerts; login failures hurt users at once, polling
can fail for hours unnoticed; one on-call rotation.

### Options

- A) Give each request type its own SLO, window and burn-rate thresholds
- B) Put all 100 types under one SLO with a single set of alert parameters
- C) Group types into five availability classes; share one parameter set
- D) Set SLOs on the 5 busiest types only and leave the other 95 without

### Answer

C

### Tradeoffs

- A) breaks at the first fleet-wide retune — 100 independent window and burn-rate sets for 3 SREs to revisit, which the workbook says quickly becomes overwhelming.
- B) wins when the request types share one availability need — here login and polling tolerate very different failure rates.
- C) fits — accept: each class maps less precisely to any one request type's user experience than a bespoke SLO would.
- D) wins when the rest are invisible to users, like dark launches and alpha features — here login may well sit outside the busiest five.

### Why

The workbook advises deciding alert windows and burn rates once and applying
them to every service, and managing many SLOs by grouping request types into
classes of similar need (CRITICAL 99.99%, HIGH_FAST and HIGH_SLOW 99.9%, LOW
99%, NO_SLO). Targets differ per class, parameters do not, so 3 people can
reason about every page.

## sre-L3-01-error-budget-burn-q10

```yaml
id: sre-L3-01-error-budget-burn-q10
format: mcq
difficulty: 3
tags: [slo-window, rolling-window, error-budget]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-27
status: verified
```

### Stem

Your team is picking the window for the checkout SLO whose budget drives
release freezes. Which window do you choose?

Constraints: weekend traffic is 3× weekday traffic; the budget should reflect
what users remember, including outages at a month's end; headcount planning
uses its own quarterly report.

### Options

- A) A 4-week rolling window, with weekly and quarterly summaries
- B) A 30-day rolling window, as in the workbook's alerting examples
- C) A 1-week rolling window, so freezes react to last week's errors
- D) A calendar quarter, lined up with the headcount planning cycle

### Answer

A

### Tradeoffs

- A) fits — accept: the window never lines up with calendar months, so business reporting needs its own roll-up.
- B) breaks at a window holding five weekends instead of four — with weekend traffic at 3×, the SLI shifts for reasons unrelated to reliability.
- C) wins when the budget only steers weekly bug priorities, where short windows allow quick course corrections — here it gates release freezes.
- D) wins when the budget feeds quarterly headcount decisions — here a separate report does that, and a calendar window forgets an outage on the quarter's last day.

### Why

Rolling windows match user experience: an outage on the last day of a month is
not forgotten on the first day of the next. An integral number of weeks keeps
the weekend count constant, which matters when weekend traffic differs, and the
workbook names a four-week rolling window as a good general-purpose interval.

## sre-L3-01-error-budget-burn-q11

```yaml
id: sre-L3-01-error-budget-burn-q11
format: mcq
difficulty: 3
tags: [error-budget-policy, postmortem, release-freeze]
source: https://sre.google/workbook/error-budget-policy/
last-verified: 2026-09-27
status: verified
```

### Stem

Monday's bad release spent 60% of the checkout API's four-week error budget
before a 40-minute rollback, and the service is back within SLO. Thursday's
feature release is next; what does your policy call for?

Constraints: your team adopted the workbook's example error budget policy
verbatim; 40% of the budget remains.

### Options

- A) Halt all releases except P0 and security fixes until budget recovers
- B) Ship Thursday and hold a postmortem with at least one P0 action item
- C) Ship Thursday and log the incident in the weekly SLO summary only
- D) Declare an emergency and move the whole team to reliability work

### Answer

B

### Tradeoffs

- A) wins when the budget for the preceding four weeks is exceeded, the only point at which the policy halts releases — here 40% remains.
- B) fits — accept: Monday's burn stays in the rolling window for four weeks, so one more incident its size exceeds the budget and halts releases.
- C) breaks at the policy's outage rule — a single incident over 20% of the four-week budget requires a postmortem with a P0 action item.
- D) wins when the service is out of SLO and leadership approves an emergency with exit criteria — here it is within SLO.

### Why

The example policy separates two triggers. Releases halt only when the
four-week budget is exceeded; a single incident that spends more than 20% of
it requires a postmortem with at least one P0 action item on the root cause.
At 60% spent the second trigger applies and the first does not.

## sre-L3-01-error-budget-burn-q12

```yaml
id: sre-L3-01-error-budget-burn-q12
format: mcq
difficulty: 4
tags: [error-budget-policy, dependencies, release-freeze]
source: https://sre.google/workbook/error-budget-policy/
last-verified: 2026-09-27
status: verified
```

### Stem

A 3-hour failure of the shared auth service, owned by another team, pushed the
checkout API to 115% of its four-week budget; the auth team has frozen its own
releases. What does your team do?

Constraints: your team adopted the workbook's example error budget policy
verbatim; no bug in checkout code contributed.

### Options

- A) Keep releasing on schedule, since checkout did not cause the miss
- B) Halt releases and move every engineer onto checkout reliability work
- C) Halt releases until the auth fix ships, then resume the same week
- D) Halt releases except P0 and security fixes; keep building features

### Answer

D

### Tradeoffs

- A) wins when your policy follows the school that does not halt for another team's failure — the example policy halts all changes whenever the budget is exceeded.
- B) wins when a code bug or procedural error in checkout exceeded the budget, which obliges reliability work — here the cause was auth.
- C) breaks at resume day — the 3-hour outage stays in the four-week window, so checkout ships while still over budget.
- D) fits — accept: finished features queue up unshipped until the service is back within SLO.

### Why

Under the example policy an exceeded four-week budget halts all changes other
than P0 and security fixes until the service is back within SLO, whatever the
cause. The cause decides the staffing: when another team's service caused the
outage and that team has frozen its own releases, your team may keep working
on features.
