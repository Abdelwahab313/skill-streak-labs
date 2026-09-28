---
lesson: sre-L2-02-symptom-based-alerts
title: Alerting on symptoms
skill: sre
track: alerting-observability
level: L2
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items; concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L2-02-symptom-based-alerts-q01

```yaml
id: sre-L2-02-symptom-based-alerts-q01
format: mcq
difficulty: 2
tags: [symptom-vs-cause, cause-alerts, dashboards]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
also: [system-design-L3-07-observability-slos]
```

### Stem

The page "database connections above 80% of the pool" fires most nights
during the backup and after every deploy, and the on-call now acknowledges
it without looking. What do you change?

Constraints: the checkout SLI (error ratio and latency) has never moved
during those pages; pool exhaustion has caused two real outages in the past
year; one on-call rotation.

### Options

- A) Page on the checkout SLI; pool usage goes to a dashboard and a ticket
- B) Raise the pool threshold from 80% to 95% so nightly backups stay under it
- C) Silence the pool alert during the nightly backup window and after deploys
- D) Keep the page but require the condition to hold for 30 minutes before firing

### Answer

A

### Why

Pool usage is a cause; failed checkouts are the symptom. The book's rule is
"it's better to spend much more effort on catching symptoms than causes",
and a page that a human learns to ignore erodes the reflex to respond to the
one that matters. A cause-level condition still earns a ticket so the two
real outages a year get investigated in daytime.

### Tradeoffs

- A) fits — accept: a slow-growing pool leak is caught by a ticket, hours later than a page would. The page now fires only when users are affected.
- B) breaks at the next real leak — a slow query fills the pool to 94% for an hour with no page, and the two outages a year still start from a cause nobody was told about.
- C) wins when the backup is the only false-positive source — here deploys also spike it, and every new source needs its own silence.
- D) breaks at a real exhaustion — the 30-minute wait delays the page while checkouts fail, and a pool that dips below 80% for one evaluation resets the timer.

## sre-L2-02-symptom-based-alerts-q02

```yaml
id: sre-L2-02-symptom-based-alerts-q02
format: debug-snippet
difficulty: 3
tags: [for-duration, flapping, alert-recall]
source: https://sre.google/workbook/alerting-on-slos/
last-verified: 2026-09-28
status: verified
trap: true
```

### Stem

Yesterday the checkout API failed every request for five minutes out of
every ten between 09:00 and 11:00, spending 50% of the monthly budget, and
the page below never fired. What is the defect?

Constraints: SLO 99.9% over 30 days; rules evaluated every minute; 600
requests per minute.

### Code

```yaml
      - record: job:slo_errors_per_request:ratio_rate5m
        expr: sum(rate(slo_errors[5m])) by (job) / sum(rate(slo_requests[5m])) by (job)
      - alert: CheckoutHighErrorRate
        expr: job:slo_errors_per_request:ratio_rate5m{job="checkout"} > 0.001
        for: 10m
        labels:
          severity: page
```

### Options

- A) The 5-minute window is too short to see a burn spread over two hours; use `ratio_rate1h` instead
- B) `for: 10m` restarts whenever the ratio dips under 0.001, so 5-minute spikes cannot fire
- C) The threshold of 0.001 is the SLO itself, so the rule can only fire on total outages
- D) The rule needs `keep_firing_for: 10m` so that a spike that clears stays visible to the pager

### Answer

B

### Why

The workbook's third approach uses a duration and rejects it: "If the metric
even momentarily returns to a level within SLO, the duration timer resets.
An SLI that fluctuates between missing SLO and passing SLO may never
alert." Its figure is this exact pattern: "A series of 100% error spikes
lasting 5 minutes every 10 minutes never triggers an alert, despite
consuming 35% of the error budget." Prometheus documents the same
mechanism: an alert is pending until the expression has been active for the
whole `for` duration.

### Why not

- A) A longer window would smooth the spikes into a steady 50% ratio and fire; but the defect that silenced this rule is the duration, and the workbook's remedy is burn-rate windows, not duration.
- C) 0.001 is the threshold the workbook starts from; a five-minute total outage exceeds it a thousandfold and still did not fire.
- D) `keep_firing_for` extends an alert after it has fired; this one never reached firing.

### Verified-output

```
Checking l202_q02_rules.yml
  SUCCESS: 2 rules found

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image), `promtool test rules` with 600 requests per minute and errors at 100% for minutes 10 to 14 of every 10 from minute 10; asserts the ratio at 1 at minute 15 and 0 at minute 20, and the alert absent at minutes 20, 45, 90 and 120. A second case with sustained 100% errors from minute 10 asserts the alert absent at minute 20 and firing at 21.

## sre-L2-02-symptom-based-alerts-q03

```yaml
id: sre-L2-02-symptom-based-alerts-q03
format: cloze-config
difficulty: 2
tags: [severity, tickets-vs-pages, slow-burn]
source: https://sre.google/sre-book/service-best-practices/
last-verified: 2026-09-28
status: verified
```

### Stem

You are adding the slow-burn rule for checkout, which catches a burn that
would exhaust the budget in a month, and a teammate asks what severity to
route it to. Fill in the label.

Constraints: the fleet routes `page` to the pager and the other severity to
the bug tracker; a 1× burn spends the budget in 30 days, so a human must act
within a few days, not now.

### Config

```yaml
      - alert: CheckoutSlowBurn
        expr: job:slo_errors_per_request:ratio_rate3d{job="checkout"} > 1 * 0.001
        labels:
          severity: ____
        annotations:
          summary: "checkout is spending budget at 1x over 3 days"
```

### Answer

`ticket`

### Why

Appendix B allows monitoring "only three output types": pages ("A human must
do something now"), tickets ("A human must do something within a few days")
and logging. A 1× burn threatens the SLO over weeks, so it is a ticket; the
workbook's multiwindow example likewise routes its 3-day rule to a ticket
and reserves paging for the fast burns.

### Verified-output

```
Checking l202_q03_rules.yml
  SUCCESS: 2 rules found
```

promtool 3.15.0 (prom/prometheus image), `promtool check rules` on the alert with `ticket` filled in, preceded by its `ratio_rate3d` recording rule.

## sre-L2-02-symptom-based-alerts-q04

```yaml
id: sre-L2-02-symptom-based-alerts-q04
format: mcq
difficulty: 2
tags: [email-alerts, alert-routing, tickets]
source: https://sre.google/sre-book/service-best-practices/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team's alerts alias receives about 200 emails a day, and a "disk 90%
full" warning sat unread in it for six days until the volume filled. What
do you do with the email alerts?

Constraints: 4 engineers; a pager and a bug tracker exist; most of the 200
are informational.

### Options

- A) Add keyword filters so that only the important emails reach the team's inbox
- B) Forward the alias to a chat channel so the whole team sees every message
- C) Route each condition to a page if urgent or a ticket if it can wait, and drop the rest
- D) Replace the stream with a daily digest of the day's alerts, sent each morning

### Answer

C

### Why

Appendix B: "Putting alerts into email and hoping that someone will read all
of them and notice the important ones is the moral equivalent of piping them
to /dev/null." Every condition worth a human is either a page or a ticket;
the book's monitoring chapter adds that the rest belongs on "a dashboard
that monitors all ongoing subcritical problems". A disk that fills in a
week is a ticket, which a bug tracker would have shown open for six days.

### Tradeoffs

- A) breaks at the filter list — it needs "eternal human vigilance" to keep current, and the next new condition lands outside it.
- B) breaks at the same volume — 200 messages a day in a channel are skimmed the way 200 emails are.
- C) fits — accept: an explicit severity decision per condition and some conditions demoted to a dashboard nobody is paged about. Each thing worth a human has a queue with an owner.
- D) wins when nothing in the stream ever needs action inside a day — here the disk warning needed a ticket with an owner, not a place in tomorrow's digest.

## sre-L2-02-symptom-based-alerts-q05

```yaml
id: sre-L2-02-symptom-based-alerts-q05
format: what-breaks
difficulty: 3
tags: [instance-alerts, redundancy, symptom-pages]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

The API fleet autoscales between 80 and 200 replicas, and the page "instance
down for 5 minutes" fires at every scale-down and every deploy. Which
alerting design replaces it?

Constraints: the fleet is provisioned N+2; the API's SLI is measured at the
load balancer; one on-call for 30 services.

### Scenario

A deploy replaces 40 replicas; the on-call gets 40 pages, all resolved by
the time they open the laptop.

### Options

- A) Keep the instance page but require the condition to hold for 15 minutes before firing
- B) Inhibit the instance page while a deploy or scale-down is in progress
- C) Page on the instance alert only during business hours and ticket it at night
- D) Page on the load balancer SLI; ticket when healthy replicas fall below the N+2 floor

### Answer

D

### Why

A lost replica is not user-visible in an N+2 fleet, so it fails the book's
first question for a page: does the rule detect a condition that is "urgent,
actionable, and actively or imminently user-visible"? The symptom is the
SLI; the imminent case the book does flag is redundancy running out
("Zero-redundancy (N + 0) situations count as imminent"), which the floor
ticket covers before it becomes N+0.

### Tradeoffs

- A) breaks at the page that stays — 15 minutes after a deploy the on-call still gets 40 resolved pages, and a real full outage now waits 15 minutes.
- B) wins when deploys and scale-downs are the only source of replica churn — here hosts also fail on their own, and every new churn source needs its own inhibition.
- C) breaks at nights — an instance alert that is noise by day is noise by night, and the ticket queue fills with resolved events.
- D) fits — accept: a single failed replica is never paged, and the floor ticket must be tuned as the fleet's N changes. Pages mean users are affected; the floor catches redundancy before it is gone.

## sre-L2-02-symptom-based-alerts-q06

```yaml
id: sre-L2-02-symptom-based-alerts-q06
format: mcq
difficulty: 2
tags: [rote-pages, automation, pager-load]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

A page fires about three times a week and its runbook is one line: restart
the ingest worker. What do you do with it?

Constraints: the restart has resolved it every time for six months; the
root cause is unknown; the worker's backlog is user-visible after 20
minutes.

### Options

- A) Automate the restart and open a ticket-level alert for the root cause
- B) Keep the page, since a human confirms that the restart worked each time
- C) Add the restart to a twice-daily on-call checklist and drop the page
- D) Route the page to the developer team that owns the worker

### Answer

A

### Why

"Every page response should require intelligence. If a page merely merits a
robotic response, it shouldn't be a page." The book's Gmail story shows the
same shape, a scheduler bug with a scriptable response, and its verdict:
"Pages with rote, algorithmic responses should be a red flag", to be
automated while someone finds the root cause.

### Tradeoffs

- A) fits — accept: automation that may paper over the bug unless the ticket is worked, the risk the book's managers are told to guard against. The rotation stops paying for a robot's job.
- B) breaks at pager fatigue — three rote pages a week train the on-call to skim, and the book counts every page against the "few times a day" a human can react with urgency.
- C) breaks at the 3 a.m. occurrence — a backlog that is user-visible after 20 minutes waits up to 12 hours for the next checklist.
- D) wins when the page needs the owning team's judgement — here the response is a restart anyone can script, and moving it only moves the toil.

## sre-L2-02-symptom-based-alerts-q07

```yaml
id: sre-L2-02-symptom-based-alerts-q07
format: predict-output
difficulty: 2
tags: [alert-states, pending, for-duration]
source: https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
last-verified: 2026-09-28
status: verified
```

### Stem

Instance `api-3` stopped reporting at minute 3; at minute 7 a teammate
queries the synthetic `ALERTS` series to see what the rule below has done.
What does the query return?

Constraints: Prometheus 3.x; rules evaluated every minute; the instance
stays down.

### Code

```yaml
      - alert: InstanceDown
        expr: up == 0
        for: 10m
        labels:
          severity: page

# promtool test input (interval 1m)
input_series:
  - series: 'up{job="api", instance="api-3:9100"}'
    values: '1 1 1 0x30'

# query at eval_time 7m
ALERTS{alertname="InstanceDown"}
```

### Options

- A) No series at all, because the alert has not fired yet and only firing alerts are stored
- B) `ALERTS{alertname="InstanceDown", alertstate="pending", instance="api-3:9100", job="api", severity="page"} 1`
- C) `ALERTS{alertname="InstanceDown", alertstate="firing", instance="api-3:9100", job="api", severity="page"} 1`
- D) `ALERTS{alertname="InstanceDown", alertstate="pending", instance="api-3:9100", job="api", severity="page"} 0`

### Answer

B

### Why

With `for: 10m`, Prometheus "will check that the alert continues to be
active during each evaluation for 10 minutes before firing the alert.
Elements that are active, but not firing yet, are in the pending state." For
pending and firing alerts it stores `ALERTS{alertname=..., alertstate=...}`
with "sample value ... set to 1 as long as the alert is in the indicated
active (pending or firing) state". Four minutes into a ten-minute wait, the
state is pending and the value is 1.

### Why not

- A) The series exists from the first active evaluation; only inactive alerts have no series.
- C) Firing needs the condition to hold for the full 10 minutes; it becomes firing at minute 13.
- D) The value is 1 while the alert is active in either state; the series goes stale, not to 0, when it clears.

### Verified-output

```
  SUCCESS
```

promtool 3.15.0 (prom/prometheus image), `promtool test rules` asserting the `ALERTS` sample with `alertstate="pending"` at 7m and `alertstate="firing"` at 14m, and the alert absent from `alert_rule_test` at 7m and present at 14m.

## sre-L2-02-symptom-based-alerts-q08

```yaml
id: sre-L2-02-symptom-based-alerts-q08
format: what-breaks
difficulty: 3
tags: [imminent-causes, resource-exhaustion, prediction-alerts]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

After moving to symptom-only paging, your team's database volume filled at
03:00 and the first page was the write-error SLI at 03:02. Which change do
you make to the paging rules?

Constraints: the volume grows 12 GB per hour on busy nights; adding space
takes 20 minutes; symptom pages stay as they are.

### Scenario

Free space fell from 60 GB to 0 over five hours while every SLI stayed
green; the first symptom arrived when writes started failing.

### Options

- A) Page whenever the volume is above 80% full, whatever the growth rate
- B) Rely on the write-error SLI page and keep the 20-minute fix as the documented runbook step
- C) Add a page for predicted exhaustion within four hours, next to the symptom pages
- D) Open a ticket at 80% full and let the daytime on-call add space the next day

### Answer

C

### Why

The book's preference for symptoms comes with a carve-out: "when it comes to
causes, only worry about very definite, very imminent causes", and its
footnote counts "nearly full" parts of a service as imminent. A volume whose
trend hits zero in four hours is exactly that, and paging on the prediction
leaves time for the 20-minute fix before the symptom exists.

### Tradeoffs

- A) breaks at the flat 85% disk — a volume that sits at 85% for months pages forever with nothing imminent, and one that fills from 70% in five hours pages late.
- B) breaks at 03:02 — the symptom page arrives after writes fail, and the 20-minute fix runs during a user-visible outage.
- C) fits — accept: one cause-based page and a prediction rule to tune as growth patterns change. It fires only when exhaustion is definite and imminent.
- D) wins when the fill rate gives days of warning — here 12 GB an hour turns 80% into full inside an hour on a busy night.

## sre-L2-02-symptom-based-alerts-q09

```yaml
id: sre-L2-02-symptom-based-alerts-q09
format: order-steps
difficulty: 2
tags: [alert-lifecycle, alertmanager, pending-firing]
source: https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
last-verified: 2026-09-28
status: verified
```

### Stem

A new teammate asks what happens between an alert expression becoming true
and the pager going off in your Prometheus and Alertmanager setup. Order the
stages.

Constraints: the rule has a `for` clause; Alertmanager is configured with
grouping and silences.

### Steps

- A) The expression returns one or more elements at an evaluation
- B) Prometheus sends the firing alert to Alertmanager
- C) The alert enters the pending state for those elements
- D) Alertmanager applies grouping, silences and inhibition, then notifies
- E) The `for` duration elapses with the alert still active, and it becomes firing

### Answer

A, C, E, B, D

### Why

An alert "counts as active" for each element the expression returns; with
`for` set, active elements are pending until the condition has held for the
whole duration, then firing. Prometheus itself is "not a fully-fledged
notification solution": it periodically sends firing alerts to Alertmanager,
which adds "summarization, notification rate limiting, silencing and alert
dependencies" before dispatching notifications.

## sre-L2-02-symptom-based-alerts-q10

```yaml
id: sre-L2-02-symptom-based-alerts-q10
format: mcq
difficulty: 3
tags: [measurement-point, edge-sli, per-backend-alerts]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

Your search service pages on each backend's error ratio, and last week one
backend erred on 10% of its requests while the load balancer had already
routed around it and users saw nothing. Which paging design do you keep?

Constraints: 3 backends behind a load balancer that exports per-request
status; the bad backend passed health checks; a page must mean users are
affected.

### Options

- A) Keep per-backend pages but fire only when two of the three backends exceed the ratio
- B) Keep per-backend pages with a 15-minute duration so short episodes clear
- C) Page on the load balancer's health-check failures instead of error ratios
- D) Page on the edge error ratio at the load balancer, and ticket per-backend ratios

### Answer

D

### Why

"Monitoring symptoms is easier the further 'up' your stack you monitor":
the edge sees what users got, including the balancer routing around a bad
backend. The book's paging questions ask whether the alert "definitely
indicate[s] that users are being negatively affected"; a backend's private
error ratio does not, so it becomes a ticket for daytime.

### Tradeoffs

- A) breaks at two bad backends the balancer still routes around — users see nothing and the page fires anyway; and one bad backend during a traffic peak can hurt users with no page.
- B) breaks at a real outage — a 15-minute wait on a page that already misreads impact, and the routed-around backend still pages after 15 minutes.
- C) wins when health checks capture the failure — here the bad backend passed them while erring on 10% of requests.
- D) fits — accept: a backend that fails quietly is fixed the next morning from a ticket, not at 2 a.m. The page fires on what users experienced at the edge.

## sre-L2-02-symptom-based-alerts-q11

```yaml
id: sre-L2-02-symptom-based-alerts-q11
format: what-breaks
difficulty: 3
tags: [flapping-alerts, keep-firing-for, notification-noise]
source: https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
last-verified: 2026-09-28
status: verified
```

### Stem

During a partial outage the search error-ratio page resolved and re-fired
every two minutes for an hour, sending the on-call 30 resolve-and-fire
pairs. Which change stops the churn without delaying the first page?

Constraints: Prometheus 3.x; the rule has no `for` clause; the ratio
oscillates around the threshold while the outage lasts; one alert, one label
set.

### Scenario

The 5-minute error ratio reads 0.10, 0.10, 0, 0, 0.10, 0.10 against a
threshold of 0.05, minute by minute.

### Options

- A) Add `keep_firing_for: 10m` so the alert stays firing through the dips
- B) Add `for: 5m` so the alert fires only after a sustained breach
- C) Raise the threshold to 0.15 so the oscillation stays under it
- D) Group the alert in Alertmanager so repeated notifications are batched

### Answer

A

### Why

`keep_firing_for` "tells Prometheus to keep this alert firing for the
specified duration after the firing condition was last met. This can be used
to prevent situations such as flapping alerts, false resolutions due to lack
of data loss, etc." Without it, an alert "will deactivate on the first
evaluation where the condition is not met", so every two-minute dip resolved
the page and every return re-fired it.

### Tradeoffs

- A) fits — accept: the page stays open up to 10 minutes after a real recovery. The first page still fires on the first breach, and the dips no longer resolve it.
- B) breaks at the dips — the timer resets on every dip, so this ratio never fires at all, and the first page is delayed by five minutes when it does hold.
- C) breaks at the outage — a 10% error ratio is the incident, and a threshold above it hides it.
- D) wins when many alerts differ only by label and should share one notification — here one alert with one label set flaps, and grouping still sends a resolve for every dip.

### Verified-output

```
Checking l202_q11_rules.yml
  SUCCESS: 2 rules found

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image), `promtool test rules` with the ratio series `0.1 0.1 0 0` repeating; asserts the `keep_firing_for` rule firing at 3m and 11m, and an identical rule without the clause absent at 3m.

## sre-L2-02-symptom-based-alerts-q12

```yaml
id: sre-L2-02-symptom-based-alerts-q12
format: mcq
difficulty: 2
tags: [pipeline-alerts, freshness, symptom-pages]
source: https://sre.google/workbook/implementing-slos/
last-verified: 2026-09-28
status: verified
```

### Stem

The nightly report pipeline's "job failed" page woke the on-call at 02:10;
by the time they logged in, the scheduler's automatic retry had finished the
job and the report was on time. What do you page on instead?

Constraints: the pipeline auto-retries twice; the report must be fresh by
07:00; a run takes 40 minutes.

### Options

- A) Page on a job failure only when the second automatic retry has also failed
- B) Page when the freshness SLI shows the report past its deadline; ticket job failures
- C) Page on job failure but require the failure to persist for 30 minutes before the page fires
- D) Page when a run exceeds 60 minutes, since long runs tend to precede failures

### Answer

B

### Why

The workbook's SLI for a pipeline is freshness, "the proportion of the data
that was updated more recently than some time threshold"; a failed attempt
that the retry recovers leaves freshness intact, so it is not a symptom. Job
failures are causes that still deserve a ticket, because a retry that
succeeds tonight may not next week.

### Tradeoffs

- A) wins when retries are manual, so a failure needs a human to restart the job — here the scheduler retries on its own, and even two failures can leave time before 07:00.
- B) fits — accept: a watermark to export and a deadline to agree with the report's readers. The page fires only when the report is late, the thing users see.
- C) breaks at the event shape — a failure is a point event, so "persist for 30 minutes" either never holds or holds for a failure the retry already fixed.
- D) breaks at a run that never starts — a scheduler outage produces no long run and no page, while the report goes stale.
