---
lesson: sre-L3-02-rollback-or-roll-forward
title: Rollback or roll forward
skill: sre
track: release-safety
level: L3
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items; concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L3-02-rollback-or-roll-forward-q01

```yaml
id: sre-L3-02-rollback-or-roll-forward-q01
format: mcq
difficulty: 3
tags: [rollback, generic-mitigation, roll-forward]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
also: [kubernetes-L1-02-deployments-services]
```

### Stem

Twenty minutes into the rollout of checkout v42, at 60% of the fleet, the
error ratio on v42 is 12% against 0.3% on v41, and the author has already
found the bug: a one-line fix. What do you do first?

Constraints: SLO 99.9% over 30 days; a rollback to v41 takes 3 minutes and was
exercised last week; a fixed build takes 25 minutes to build, test and canary;
v42 carried no schema or data-format change.

### Options

- A) Pause the rollout at 60% so the exposure stops growing, and ship the one-line fix through the normal pipeline
- B) Roll the whole fleet back to v41 now, and bring the fix in later as v43 through the usual canary stages
- C) Hot-patch the one-line fix straight onto the 60% running v42, skipping the canary to save 20 minutes
- D) Drain traffic away from the v42 instances at the load balancer and keep them up for debugging until the fix lands

### Answer

B

### Why

Rolling back is the workbook's generic mitigation when an outage correlates
with a release: it ends the burn in the 3 minutes the tested path takes,
without needing the cause. Its roll-forward example, a deployment with no
rollback option where the team must "find defects in the production version,
patch them, and deploy a new version during the outage", is the case it says
"will almost certainly prolong the user impact of the bug"; here the rollback
exists, so roll-forward only adds 22 minutes of exposure.

### Tradeoffs

- A) breaks at the 25 minutes the fix needs to reach production — 60% of traffic keeps failing at 12% the whole time, about 7% of the monthly budget against 1% for a rollback (q05).
- B) fits — accept: the fix waits for a full build, test and canary cycle, and v43 is a new rollout. Three more minutes of exposure end the burn.
- C) wins when no rollback path exists, the workbook's roll-forward case — here a tested 3-minute rollback exists, and an uncanaried patch is a second unreviewed change during an outage.
- D) wins when the cause is unknown and a failing instance must be preserved as evidence — here the bug is found, and draining 60% of the fleet leaves 40% to carry all traffic.

## sre-L3-02-rollback-or-roll-forward-q02

```yaml
id: sre-L3-02-rollback-or-roll-forward-q02
format: what-breaks
difficulty: 4
tags: [roll-forward, irreversible-migration, rollback]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
also: [kubernetes-L1-02-deployments-services]
```

### Stem

Orders v42 shipped with a migration that rewrote `orders.status` from a text
column to a smallint enum and dropped the text column; ten minutes after the
rollout finished, 8% of order updates fail in the new enum mapping. Pick the
way back to a healthy service.

Constraints: v41 reads and writes the text column only; the table holds 40
million rows and the migration ran for 35 minutes; the failing mapping is a
20-line function with a unit test that reproduces the bug; a hotfix build
takes 20 minutes.

### Scenario

`kubectl rollout undo` was run at once; every v41 pod crash-loops on startup
because its ORM finds no `orders.status` text column.

### Options

- A) Keep v41 rolling out and run the migration in reverse first, re-creating the text column from the enum values
- B) Roll back to v41 and restore last night's database snapshot, which still has the text column, then replay today's orders
- C) Roll forward: put v42 back to stop the crash loop, fix the mapping function, and ship it as v43 through the canary
- D) Pause the rollback halfway so v41 and v42 pods share traffic, with v41 serving reads while v42 handles writes

### Answer

C

### Why

A rollback undoes the pod template, not the data: the Kubernetes docs note
that only the Deployment's Pod template is rolled back, and the table no
longer has the column v41 needs. A destructive schema change removes the
rollback path, which is the situation the workbook's roll-forward example
describes: the only fix is a new version that works against the data as it
now is. v42 already does for 92% of updates, so restoring it stops the crash
loop while the 20-minute fix is built.

### Tradeoffs

- A) wins when the migration was expand-only, both columns kept — a rollback then works without touching data; here the text column is gone, and the reverse migration is a second 35-minute change during an outage.
- B) wins when the rows written since the snapshot are disposable — here they are customers' orders, stored only in the enum form the snapshot cannot hold.
- C) fits — accept: 8% of updates keep failing for the 20 minutes the hotfix takes, plus its canary. v42 is the only version that can read the table.
- D) breaks at v41 startup — the ORM check fails before any read is served, so a half-rolled-back fleet is a half-sized fleet.

## sre-L3-02-rollback-or-roll-forward-q03

```yaml
id: sre-L3-02-rollback-or-roll-forward-q03
format: mcq
difficulty: 3
tags: [feature-flags, config-rollback, what-touched-it-last]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

At 03:10 you are paged: since a 02:40 config push that turned on the
`smart_ranking` flag, search p99 rose from 300 ms to 2.4 s; the flag's code
shipped dark in a binary two weeks ago. What is your mitigation?

Constraints: flag pushes propagate in about 1 minute; a binary rollback takes
12 minutes across 400 instances; the 02:40 push changed only that flag; one
person is on call.

### Options

- A) Push the config again with `smart_ranking` off and confirm p99 recovers before doing anything else
- B) Roll the binary back to the build before the flag existed, so the code path cannot run at all
- C) Restart the 400 instances in waves to clear whatever state the new ranking has built up
- D) Raise the search deadline from 1 s to 3 s so fewer requests time out while you investigate

### Answer

A

### Why

The workbook separates feature launches from binary releases so that a
feature that misbehaves can be disabled on its own: "you can selectively
disable those features until the next build/release cycle can deploy a new
binary". The flag is also what touched the system last. Turning it off undoes
the change in 1 minute; a binary rollback undoes two weeks of releases in 12.

### Tradeoffs

- A) fits — accept: the ranking code stays in the binary, dark, until a fix ships, and the flag is the only thing that changed.
- B) wins when the binary itself is the suspect, for example when a flag flip and a rollout coincide — here the binary has served for two weeks, and the rollback takes 12 minutes instead of 1.
- C) breaks at the first restarted wave — instances come back with the flag still on, so p99 stays at 2.4 s and each wave takes capacity out of service.
- D) wins when the slowness comes from a dependency you cannot touch and a 2.4 s answer is still useful — here the cause is your own flag, so a longer deadline only hides the burn.

## sre-L3-02-rollback-or-roll-forward-q04

```yaml
id: sre-L3-02-rollback-or-roll-forward-q04
format: debug-snippet
difficulty: 3
tags: [intended-changes, dynamic-config, rollback]
source: https://sre.google/workbook/monitoring/
last-verified: 2026-09-28
status: verified
```

### Stem

The 03:10 page says checkout errors are at 30%; the on-call rolled the binary
back at 03:22 and errors did not move. The change panel of the dashboard reads
as below. What does it tell you to do?

### Code

```
# dashboard panel "intended changes", checkout, last 60 min
time   binary_version   flag_version   dynamic_config_version   error_ratio
02:30  v41              f-118          c-2207                    0.3%
02:45  v41              f-118          c-2207                    0.3%
02:58  v42              f-118          c-2207                    0.3%
03:04  v42              f-118          c-2211                   28.9%
03:10  v42              f-118          c-2211                   30.4%   <- page
03:22  v41              f-118          c-2211                   29.8%   <- rollout undo
03:30  v41              f-118          c-2211                   30.1%
```

### Options

- A) The errors started with dynamic config c-2211, not with the binary; roll the dynamic config back to c-2207
- B) The binary rollback has not propagated yet; `rollout undo` needs another 10 minutes before the error ratio reacts
- C) v42 wrote state that v41 cannot read; roll forward to v42 and hotfix it there instead of staying on v41
- D) The panel is four to five minutes stale, as metrics pipelines are; wait for fresh samples before concluding

### Answer

A

### Why

The workbook's advice for diagnosing an SLO alert is to monitor the version
of the binary, the flags and the dynamic configuration, so that an outage can
be tied to the change that caused it. Here v42 served at 0.3% for six minutes;
the step to 28.9% lines up with c-2211 at 03:04, and the binary rollback at
03:22 changed nothing because the binary was never the trigger. The config is
what to roll back.

### Why not

- B) The panel shows the fleet on v41 at 03:22 and again at 03:30, with errors unchanged across eight minutes; the rollback has landed.
- C) v42 ran clean before c-2211 and the errors survived the rollback in both directions; the timeline points at config, not at a data-format change.
- D) A stale panel would still show the pre-rollback binary; this one shows v41 for two samples with a stable error ratio.

## sre-L3-02-rollback-or-roll-forward-q05

```yaml
id: sre-L3-02-rollback-or-roll-forward-q05
format: predict-output
difficulty: 3
tags: [error-budget, exposure, rollback]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is writing the rollback policy for checkout and scripted the three
responses it keeps arguing about. What does the script print?

Constraints: as in the script; Python 3.13.

### Code

```python
# Error budget spent by a bad release under three responses.
# SLO 99.9% over 30 days; 100 requests/s; the new version fails 30% of its requests;
# the rollout is at 40% of the fleet when the page fires at t=0.
BUDGET = 0.001 * 100 * 30 * 24 * 3600      # failed requests allowed in 30 days
RPS, SHARE, FAIL = 100, 0.40, 0.30

def spent(minutes_at_share, share=SHARE):
    return RPS * share * FAIL * 60 * minutes_at_share / BUDGET

plans = {
    "rollback (bad version gone after 4 min)":              spent(4),
    "roll forward (fix built, canaried and out in 25 min)":  spent(25),
    "pause at 40% and debug for 60 min":                    spent(60),
}
for name, share_spent in plans.items():
    print(f"{name}: {share_spent:.1%} of budget")
```

### Options

- A) `2.8%`, `17.4%` and `41.7%` of budget, in that order
- B) `3.7%`, `23.1%` and `55.6%` of budget, in that order
- C) `1.1%`, `6.9%` and `16.7%` of budget, in that order
- D) `9.3%`, `57.9%` and `138.9%` of budget, in that order

### Answer

C

### Why

The budget is 0.1% of 259.2 million requests, 259,200 failures. Each minute
at 40% of the fleet failing 30% costs 100 × 0.4 × 0.3 × 60 = 720 failures,
0.28% of the budget, so 4, 25 and 60 minutes cost 1.1%, 6.9% and 16.7%. The
workbook's canary model says the same: impact on the budget is directly
proportional to the traffic exposed to defects, and to how long it stays
exposed.

### Why not

- A) Counts the whole fleet as failing at 30%, ignoring that only 40% runs the bad version.
- B) Counts every request served by the bad version as failed, ignoring the 30% failure rate.
- D) Treats each minute as a full-outage minute against the 43.2-minute budget, ignoring both share and failure rate.

### Verified-output

```
rollback (bad version gone after 4 min): 1.1% of budget
roll forward (fix built, canaried and out in 25 min): 6.9% of budget
pause at 40% and debug for 60 min: 16.7% of budget
```

Python 3.13.11 (darwin/arm64); the same figures were derived a second time as failures per minute over the 259,200-failure budget.

## sre-L3-02-rollback-or-roll-forward-q06

```yaml
id: sre-L3-02-rollback-or-roll-forward-q06
format: cloze-config
difficulty: 4
tags: [canary-analysis, control-population, prometheus-rules]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your canary auto-rollback fired correctly at the 5% stage of a release that
fails 20% of its requests, then went silent at the 50% stage of the same
release. Fill the blank with the recording rule the canary must be compared
against.

Constraints: `job:` covers every instance of the job; `control:` covers the
instances not running the canary; Prometheus 3.x.

### Config

```yaml
groups:
  - name: canary
    rules:
      - record: version:http_errors:ratio_rate5m
        expr: |
          sum by (version) (rate(http_requests_total{job="checkout", status=~"5.."}[5m]))
          /
          sum by (version) (rate(http_requests_total{job="checkout"}[5m]))
      - record: job:http_errors:ratio_rate5m
        expr: |
          sum by (job) (rate(http_requests_total{job="checkout", status=~"5.."}[5m]))
          /
          sum by (job) (rate(http_requests_total{job="checkout"}[5m]))
      - record: control:http_errors:ratio_rate5m
        expr: |
          sum by (job) (rate(http_requests_total{job="checkout", status=~"5..", version!="canary"}[5m]))
          /
          sum by (job) (rate(http_requests_total{job="checkout", version!="canary"}[5m]))
      - alert: CanaryRollback
        expr: |
          version:http_errors:ratio_rate5m{version="canary"}
          / on() group_left() ____:http_errors:ratio_rate5m{job="checkout"}
          > 2
        labels:
          action: rollback
```

### Answer

`control`

### Why

The workbook's canary is an A/B comparison of the canary against the control,
and it warns that monitoring which reasons about the whole service is not
enough to analyze a canary. Compared with the whole job, the canary is part
of its own baseline: at 5% the fleet ratio is 1.5% and the canary is 13× it,
but at 50% the fleet ratio is 10.25% and the canary is 1.95× it, under the 2×
threshold. Against the control the ratio is 40× at both stages.

### Verified-output

```
Checking rules.yml
  SUCCESS: 5 rules found

  SUCCESS
```

promtool 3.15.0 (prom/prometheus image, linux/arm64); `promtool test rules` with canary at 20% errors and control at 0.5%: at 5% of 1,000 rpm the job-based and control-based alerts both fire; at 50% only the control-based one fires, the job-based ratio evaluating to 1.9512.

## sre-L3-02-rollback-or-roll-forward-q07

```yaml
id: sre-L3-02-rollback-or-roll-forward-q07
format: order-steps
difficulty: 3
tags: [release-branch, cherry-pick, roll-forward]
source: https://sre.google/sre-book/release-engineering/
last-verified: 2026-09-28
status: verified
```

### Stem

After rolling checkout back to v41, your team must get the fix for v42's bug
into production. Order the steps.

Constraints: releases are cut from a release branch, never from mainline head;
mainline has taken 30 unrelated commits since v42 was cut.

### Steps

- A) Canary the rebuilt release at 5% and compare it with the control
- B) Submit the fix to mainline
- C) Cherry-pick the fix onto the v42 release branch
- D) Re-run the test suite against the release branch
- E) Widen the rollout to 100% in stages

### Answer

B, C, D, A, E

### Why

The SRE book's release process submits bug fixes to mainline and cherry-picks
them into the release branch, which "avoids inadvertently picking up unrelated
changes submitted to the mainline since the original build occurred", the 30
commits here. Tests run again on the branch because, after cherry picks, "the
release branch may contain a version of the code that doesn't exist anywhere
on the mainline". The rebuilt release then goes out like any other: canary,
then stages.

## sre-L3-02-rollback-or-roll-forward-q08

```yaml
id: sre-L3-02-rollback-or-roll-forward-q08
format: what-breaks
difficulty: 4
tags: [blue-green, rollback-speed, rolling-update]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
also: [kubernetes-L1-02-deployments-services]
```

### Stem

The payments API's rollback must complete within 30 seconds of the decision;
last week's took 7 minutes. Which change meets the target?

Constraints: 40 pods; a new pod passes readiness after a 90 s cache warm-up,
without which its p99 triples for its first minute; the Deployment uses a
rolling update with `maxSurge: 25%` and `maxUnavailable: 0`; the cluster has
capacity for a second full copy of the fleet, and the idle cost is accepted.

### Scenario

`kubectl rollout undo` replaces pods in waves of 10, each wave waiting 90 s
for readiness before the next starts: 4 waves, about 6 minutes, before the
last v42 pod is gone.

### Options

- A) Raise `maxUnavailable` to 50% so the rollback replaces 20 pods per wave and finishes in two waves
- B) Set `maxSurge: 100%` so the rollback starts all 40 v41 pods at once and completes in a single 90 s wave
- C) Cut readiness to 30 s by removing the warm-up from the readiness probe, so each wave takes a third as long
- D) Run blue/green: keep the previous version's 40 pods warm and roll back by switching the Service selector

### Answer

D

### Why

Any rollback that creates pods waits at least one readiness period, 90 s
here, so no rolling-update setting reaches 30 s. The workbook's blue/green
deployment keeps two full instances of the system, one serving and one ready,
so "rollback is a trivial reversal of the router change"; its stated downside,
twice the resources, is the cost the constraints accept.

### Tradeoffs

- A) wins when the fleet runs at under half its capacity, so losing 20 pods for 90 s is harmless — here 20 pods leave service before their replacements are warm, and the rollback still takes two 90 s waves, not 30 s.
- B) wins when a 90-second rollback is acceptable — the doubled capacity is needed only during the rollout; here 30 s rules out any path that waits for readiness.
- C) breaks at the first request to a cold pod — readiness now passes before the cache is warm, so p99 triples on every new pod for a minute, on every rollout as well as every rollback.
- D) fits — accept: 80 pods running at all times and a router switch as the rollback step. Nothing is created or warmed at rollback time.

## sre-L3-02-rollback-or-roll-forward-q09

```yaml
id: sre-L3-02-rollback-or-roll-forward-q09
format: mcq
difficulty: 3
tags: [resume-rollout, root-cause, business-hours]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Rolling v42 back stopped the errors at 03:30; at 09:00 Friday the developer
proposes resuming the v42 rollout with the retry count raised, since the
errors were "probably the flaky inventory client". What do you decide?

Constraints: a rollout takes 6 hours to reach 100%; the weekend has one
on-call and no paid coverage beyond that; the bug has not been reproduced and
root cause is unconfirmed.

### Options

- A) Resume the rollout today with the retry change, and stop it again at the first sign of the same errors
- B) Keep v42 out of production until the root cause is found and reproduced, then release the fix on Monday
- C) Resume the rollout on Monday morning without the fix, watching the canary stage for an hour before widening
- D) Resume today but cap the rollout at 25% over the weekend, so at most a quarter of users can be affected

### Answer

B

### Why

The workbook's review of the Google Home outage covers this exactly: the
release was resumed after a mitigation, reached 100% on a weekend when
developers were away, and failed again because the first mitigation had not
addressed the root cause. Its conclusions are to postpone the rollout "until
the root cause was fully determined" and to roll out during business hours
or with a paid out-of-hours rotation. A raised retry count is a guess, not a
fix.

### Tradeoffs

- A) breaks at the weekend — a 6-hour rollout started Friday lands at 100% with one unpaid on-call, the workbook's outage replayed.
- B) fits — accept: v42's features wait at least a working day, and the developer spends Friday reproducing instead of shipping.
- C) wins when the root cause is confirmed to be outside v42 — then only the timing matters and Monday's canary is right; here nothing has been reproduced.
- D) wins when a paid rotation is watching the 25% — the workbook's alternative to business-hours rollouts; here the weekend is uncovered.

## sre-L3-02-rollback-or-roll-forward-q10

```yaml
id: sre-L3-02-rollback-or-roll-forward-q10
format: what-breaks
difficulty: 3
tags: [rollback-rehearsal, change-review, test-induced-emergency]
source: https://sre.google/sre-book/emergency-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Next Tuesday your team will revoke all access to one of its 100 MySQL
databases for two hours to flush out hidden dependencies. Pick what the plan
must include before you approve it.

Constraints: the revoke is a permissions change applied with the same tool as
production ACL pushes; the tool's rollback path has never been run against
this database class; 30 teams depend on the cluster; a staging copy of the
tool and cluster exists.

### Scenario

During the test, services nobody expected lose access; the rollback of the
permissions change fails, and access is restored an hour later by re-granting
permissions on the replicas by hand.

### Options

- A) A timed rehearsal of the permissions rollback in staging before the production test is scheduled
- B) A canary: revoke access for one dependent team's accounts first, then the rest, so the blast radius grows in steps
- C) A copy of the pre-change grants stored beside the tool, so any engineer can re-apply them by hand
- D) A second responder from the database team on the bridge for the two hours, so escalation is immediate

### Answer

A

### Why

The SRE book's test-induced emergency ran this way: the rollback of the
permissions change "was unsuccessful", and among the lessons, "because we
hadn't tested our rollback procedures in a test environment, these procedures
were flawed, which lengthened the outage. We now require thorough testing of
rollback procedures before such large-scale tests." A rollback is a change
like any other; the first time it runs must not be during the incident.

### Tradeoffs

- A) fits — accept: a day of preparation and a staging run of the ACL tool. The rollback is known to work, and timed, before anyone depends on it.
- B) wins when the dependencies you hunt are declared per team — here they are hidden, so no chosen team's accounts reveal the others.
- C) breaks at the first hand-typed grant under pressure — a manual re-apply is a third, untested procedure, and the scenario's hour is what it costs.
- D) wins when the rollback is known to work and response time is the risk — here the rollback itself is the unknown, and a second responder cannot repair a broken procedure faster.

## sre-L3-02-rollback-or-roll-forward-q11

```yaml
id: sre-L3-02-rollback-or-roll-forward-q11
format: mcq
difficulty: 4
tags: [client-rollout, server-side-mitigation, quota]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Mobile app 4.8 has rolled out to 50% of devices over three days; it refreshes
a config endpoint every 30 s instead of every 30 min, and the endpoint's
servers are at their quota. What do you do first?

Constraints: installed apps cannot be downgraded from the server side; the
endpoint's quota can be raised 10× within 15 minutes; the store rollout can
be halted at its current percentage; 4.8 shows an error banner when a refresh
fails; the fix needs a new build and store review, 3 days.

### Options

- A) Submit 4.8.1 with the correct interval as an expedited store release and let the rollout continue meanwhile
- B) Answer 4.8 clients with 429 and a long Retry-After so the endpoint's servers stay inside their quota
- C) Halt the store rollout at 50% and wait for 4.8.1 before doing anything about the extra load
- D) Halt the store rollout at 50% and raise the endpoint's quota until 4.8.1 has replaced 4.8 on most devices

### Answer

D

### Why

A client release has no rollback: the workbook's Google Home incident, where
version 1.88 fetched data 50 times more often than expected, was mitigated
three times on the server by raising quota and by stopping the release, and
only the root-cause fix in a later client version ended it. Halting stops the
load from doubling; the quota raise is the only lever that acts on the devices
already running 4.8.

### Tradeoffs

- A) wins when the endpoint has headroom for the rollout to finish — here it is at quota, and the store review takes as long as the rollout.
- B) breaks at the error banner — every refused refresh is an error on 50% of devices, so the mitigation is itself the outage.
- C) wins when the servers can absorb the current 50% — here they are at quota already, and the installed 4.8s keep refreshing every 30 s for three days.
- D) fits — accept: 10× the serving cost for the days until 4.8.1 lands, and a rollout frozen halfway.

## sre-L3-02-rollback-or-roll-forward-q12

```yaml
id: sre-L3-02-rollback-or-roll-forward-q12
format: debug-snippet
difficulty: 4
tags: [canary-metrics, attribution, auto-rollback]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your canary pipeline rolled back three clean releases this month, and every
failure report looks like the one below. What is the defect?

Constraints: every node pool, the control's included, also runs other teams'
batch jobs and the platform's cron tasks on its nodes.

### Code

```
canary report: checkout v43, stage 1 (5% of instances, 30 min, 14:00-14:30)
metric                     canary    control   rule             verdict
http_5xx_ratio             0.30%     0.29%     canary <= 2.0x   pass
p99_latency_ms             410       404       canary <= 1.2x   pass
node_cpu_utilization       71%       58%       canary <= 1.1x   FAIL (1.22x)
rss_bytes_per_process      1.9 GB    1.8 GB    canary <= 1.1x   pass
note: canary instances are pinned to node pool "c-pool"; every node in that
      pool also runs the log compaction cron at :15 and :45
result: FAIL -> automatic rollback at 14:31
```

### Options

- A) The 1.1× CPU threshold is too tight for a 5% canary; widen it to 1.5× so normal variance stops failing releases
- B) `node_cpu_utilization` measures the whole node, cron included, so it is not attributable to the release; replace it with CPU time per request inside the process, or drop it
- C) The canary population is too small to give a stable CPU reading; move stage 1 to 20% of instances so the sample is representative
- D) The canary should run in the same node pool as the control; once it does, node-level CPU becomes attributable and the rule can stay

### Answer

B

### Why

The workbook requires canary metrics to be attributable: "a dramatic increase
in CPU usage of the system as a whole would make for a poor metric, as other
processes in the system (database load, log rotation, etc.) might be causing
that increase", and names CPU time spent serving the request as the better
metric. The report's user-facing metrics all pass; the failing one is a host
gauge polluted by the compaction cron. A noisy metric, the workbook adds, gets
the canary process disabled or ignored, which is where three false rollbacks
lead.

### Why not

- A) Widening the threshold keeps a metric that does not measure the release; the next cron schedule change moves the number again.
- C) A bigger canary does not remove the cron from the nodes; the workbook's size guidance is about representative traffic, not about host noise.
- D) Every pool runs other teams' batch jobs and cron tasks, so moving the canary beside the control swaps one source of node noise for another; the metric, not the pool, is the defect.
