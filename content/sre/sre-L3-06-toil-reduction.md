---
lesson: sre-L3-06-toil-reduction
title: Measuring & reducing toil
skill: sre
track: postmortems-toil
level: L3
status: verified
version-pin: "none (practice facts, sre.google); computation items pin Python 3.13"
question-count: 12
updated: 2026-09-28
---

## sre-L3-06-toil-reduction-q01

```yaml
id: sre-L3-06-toil-reduction-q01
format: debug-snippet
difficulty: 3
tags: [toil-definition, overhead, measurement]
source: https://sre.google/sre-book/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team's first toil ledger, filled in by one engineer for last week, is
below. Which entries are misfiled?

### Code

```
week 38 — toil ledger, engineer: dk        hours   filed as
handled 5 pages (restart, drain, re-page)    6.0    toil
ran weekly cert-rotation script on 40 hosts  3.0    engineering ("it's scripted")
cleaned up 120 stale alert rules             6.0    toil ("grungy")
team meetings, 1:1s, quarterly goals         4.0    toil
designed the new rollout pipeline            9.0    engineering
answered 9 provisioning tickets by hand      5.0    toil
```

### Options

- A) Only the meetings are misfiled: they are overhead, and the other five entries are filed correctly as they stand
- B) Only the cert-rotation run is misfiled: a scripted task still counts as toil for the hands-on time it takes
- C) Three are misfiled: the cert-rotation run is toil, the alert cleanup is engineering, and the meetings are overhead
- D) Two are misfiled: the alert cleanup is engineering, and the provisioning tickets are overhead rather than toil

### Answer

C

### Why

The SRE book's definitions draw all three lines. Manual toil "includes work
such as manually running a script that automates some task ... the hands-on
time a human spends running that script (not the elapsed time) is still toil
time". Cleaning up the alerting configuration "may be grungy, but it's not
toil", because it leaves a permanent improvement. Team meetings and goal
setting are overhead, "work not directly tied to running a production
service". Pages and hand-answered tickets are toil as filed.

### Why not

- A) Misses the scripted run and the cleanup; "scripted" and "grungy" are the two intuitions the definition corrects.
- B) Gets the cert run right and misses the other two; overhead and lasting improvements are separate categories from toil.
- D) Provisioning tickets are the book's example of interrupt toil, tied directly to the service; overhead is HR paperwork and meetings.

## sre-L3-06-toil-reduction-q02

```yaml
id: sre-L3-06-toil-reduction-q02
format: predict-output
difficulty: 3
tags: [toil-floor, on-call-rotation, fifty-percent]
source: https://sre.google/sre-book/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

Your manager asks how much of each engineer's time the rotation itself
commits to toil, before any pages are counted. What does the script print?

Constraints: as in the script; Python 3.13.

### Code

```python
# Floor on toil from on-call alone: one week primary and one week secondary per cycle.
for rotation in (4, 5, 6, 8, 10):
    floor = 2 / rotation
    print(f"{rotation:2d}-person rotation: on-call floor {floor:.0%}")
```

### Options

- A) `25%`, `20%`, `17%`, `12%`, `10%` for 4, 5, 6, 8 and 10 people
- B) `50%`, `40%`, `33%`, `25%`, `20%` for 4, 5, 6, 8 and 10 people
- C) `50%`, `50%`, `33%`, `25%`, `25%` for 4, 5, 6, 8 and 10 people
- D) `40%`, `40%`, `33%`, `25%`, `20%` for 4, 5, 6, 8 and 10 people

### Answer

B

### Why

The SRE book's arithmetic: with one week of primary and one of secondary
on-call per cycle, "in a 6-person rotation, at least 2 of every 6 weeks are
dedicated to on-call shifts and interrupt handling, which means the lower
bound on potential toil is 2/6 = 33% of an SRE's time. In an 8-person
rotation, the lower bound is 2/8 = 25%." A 4-person rotation starts at the
50% cap before a single page, which is the number the manager needs.

### Why not

- A) Counts only the primary week; the secondary week is on-call time too.
- C) Rounds to the nearest shift as if rotations came in even sizes; 2/5 is 40% and 2/10 is 20%.
- D) Caps the 4-person floor at 40% as though the 50% rule limited the floor; the floor is what the rotation costs, and at 4 people it is the whole budget.

### Verified-output

```
 4-person rotation: on-call floor 50%
 5-person rotation: on-call floor 40%
 6-person rotation: on-call floor 33%
 8-person rotation: on-call floor 25%
10-person rotation: on-call floor 20%
```

Python 3.13.11 (darwin/arm64); 2/6 and 2/8 match the figures the SRE book states.

## sre-L3-06-toil-reduction-q03

```yaml
id: sre-L3-06-toil-reduction-q03
format: mcq
difficulty: 4
tags: [pager-load, toil-budget, rotation-size]
source: https://sre.google/workbook/on-call/
last-verified: 2026-09-28
status: verified
```

### Stem

Your 5-person rotation reports 70% toil: the on-call floor is 40%, pages
average 5 incidents per 12-hour shift against a budget of 2, and each page
takes about 40 minutes. What is the first move?

Constraints: hiring is frozen for two quarters; the feature roadmap is set
by product; page follow-up is currently "mitigate and move on"; the same 6
bugs account for 80% of pages.

### Options

- A) Open three requisitions to reach an 8-person rotation, which drops the on-call floor from 40% to 25%
- B) Hand the pager to the service's developers for one quarter so the SREs can spend the time on project work
- C) Retune the paging alerts, dropping or loosening them until the rotation lands inside 2 incidents per shift
- D) Pause feature work for a quarter to fix the 6 page-generating bugs, tracking a 21-day pager-load average

### Answer

D

### Why

This is the workbook's Connection SRE case: a pager budget of two incidents
per shift, five arriving, follow-up rare because "on-call engineers only had
time to mitigate immediate problems". Its answer was a project, approved by
management, in which "the team turned their full attention to reducing their
pager load", and its rule for the bug input is to "prioritize fixing existing
bugs above delivering new features". With 6 bugs behind 80% of pages, the
arithmetic favors the fix: 5 incidents at 40 minutes is over 3 hours per
shift, most of it from a known list.

### Tradeoffs

- A) wins when hiring is open — a larger rotation lowers the floor, but here it is frozen for two quarters, and 5 pages per shift would still break the budget at 8 people.
- B) breaks at the same 5 pages — the bugs page whoever holds the pager, and the workbook's joint-rotation team ended up ignoring duplicates rather than fixing them.
- C) wins when the pages are cause-based alerts that fire without user impact — here 80% trace to 6 real bugs, so loosening them pages late on real incidents; the count falls, the incidents do not.
- D) fits — accept: a quarter of product roadmap deferred, with management's approval to defend, and a 21-day average that needs weeks to show the effect.

## sre-L3-06-toil-reduction-q04

```yaml
id: sre-L3-06-toil-reduction-q04
format: what-breaks
difficulty: 3
tags: [root-cause, masking-automation, workaround]
source: https://sre.google/workbook/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

About a thousand of your machines a day break because a patched network
driver fills the root filesystem with logs; each is fixed by hand. Pick the
work you fund.

Constraints: each broken machine costs about $1 an hour while it is down;
the driver's owners run a release test suite that does not check log volume;
a script that truncates the logs and restarts syslog takes an afternoon to
write.

### Scenario

The truncation script ships and runs every morning; six months later the
driver's next release logs twice as much, the script falls behind, and
nobody has filed a bug against the driver.

### Options

- A) Ship the truncation script now and schedule a proper driver fix for next quarter, when the team has more time
- B) Patch the logging line in the driver and file a bug asking its test suite to check log volume, citing the $1,000-an-hour cost
- C) Ship the truncation script and add an alert for when it falls behind, so the team knows when the workaround stops working
- D) Move the driver's logs to a separate, larger partition so the root filesystem stops filling up with driver logs

### Answer

B

### Why

The workbook tells this story from the inside: the script "would waste time
(by not fixing the actual problem) and potentially cause more problems
later", and "if I fixed the symptom, there would be no incentive to fix the
root cause: the kernel team's release test suite didn't check the volume of
logs". The patch shipped that evening and the test suite was updated the
week after; "ideally, your organization should reward root-cause fixes over
fixes that simply mask a problem".

### Tradeoffs

- A) breaks at "next quarter" — the scenario is what deferral produces: a masked symptom removes the incentive, and the fix never gets scheduled.
- B) fits — accept: a day or two reading driver source and a cross-team bug to push, instead of an afternoon's script.
- C) wins when the root cause is outside anyone's reach, such as a vendor binary — here the source and its owners are in the building, and the alert only tells you when the masking fails.
- D) wins when the logs are wanted — a bigger disk for garbage still fills, later, and the driver keeps writing gigabytes of nonsense nobody reads.

## sre-L3-06-toil-reduction-q05

```yaml
id: sre-L3-06-toil-reduction-q05
format: mcq
difficulty: 3
tags: [self-service, ticket-toil, human-backed-interface]
source: https://sre.google/workbook/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team handles 15 tickets a week asking for a development VM; each takes
20 minutes of an engineer's time and every ticket asks for the same three
things: a size, an image and an owner. What do you build?

Constraints: 2 weeks of one engineer's time; rare requests for unusual
specs (about 1 in 20) still need judgment; the provisioning API exists.

### Options

- A) A structured request form that files a complete ticket, so the engineer handling it no longer has to ask for missing fields
- B) A full provisioning service covering every spec the team has ever been asked for, so no ticket is ever needed again
- C) A self-service script or form for the three-field request that provisions directly, and falls back to a ticket for anything else
- D) A rotation that batches the week's tickets into one afternoon, so the interrupts stop fragmenting everyone's project time

### Answer

C

### Why

The workbook's ladder goes from human-backed interfaces to self-service:
"rather than asking engineers to file a ticket to provision a new virtual
machine for their development work, give them a simple web form or script
that triggers the provisioning. Allow the script to gracefully degrade to a
ticket for specialized requests or if a failure occurs." Its note on scope:
"moving 80-90% of requests to self-service is still a huge reduction in
workload", and 19 of 20 here are the same three fields.

### Tradeoffs

- A) wins when the domain is still unmapped and requests vary — the workbook's interim step; here the shape is known and a better ticket still costs 20 engineer-minutes each.
- B) breaks at the two-week budget — covering the 1-in-20 odd specs is the "big-bang solution" the workbook warns against building "before you've fully mapped and understood the domain".
- C) fits — accept: a script that serves 95% of requests and a ticket path that must stay staffed for the rest.
- D) wins when the tickets need human judgment each time — batching cuts context switches, the workbook's tactic for toil you cannot yet remove; here 19 of 20 can be removed.

## sre-L3-06-toil-reduction-q06

```yaml
id: sre-L3-06-toil-reduction-q06
format: mcq
difficulty: 3
tags: [slo-driven-toil, batching, per-node-alerts]
source: https://sre.google/workbook/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

Your 200-node storage fleet pages on every single-disk failure, about 9 a
week, each answered by draining the node and filing a repair; the service
tolerates 12 failed nodes with no user impact. What do you change?

Constraints: the service has an SLO on read success and latency; repairs
are done by a datacenter technician on site twice a week; the alerting
system can ticket as well as page.

### Options

- A) Alert on the SLO and on failed-node count against the margin; ticket single-disk failures and batch drains for technician visits
- B) Keep the per-disk page but automate the drain, so the on-call only has to acknowledge the page and file the repair ticket
- C) Page only when two or more disks fail within the same hour, so unrelated single failures stop waking anyone up
- D) Route the per-disk pages to the datacenter technician's phone instead, since the physical repair is theirs to do

### Answer

A

### Why

Two workbook strategies apply together. "Use SLOs to reduce toil": a
documented SLO lets you "ignore certain operational tasks if doing so does
not consume or exceed the service's error budget", and "an SLO that focuses
on overall service health, rather than individual devices, is more flexible
and sustainable". And "reject the toil": "intentionally delay the toil so
that tasks accumulate for batch or parallelized processing", which cuts
interrupts and shows the patterns. Nine single-disk failures against a
12-node margin are tickets, not pages.

### Tradeoffs

- A) fits — accept: a failed node may sit undrained for up to three days, so the redundancy margin is spent deliberately, and the count alert must be trusted to catch a run of failures.
- B) wins when each failure needs a same-hour response — automation removes the typing, but 9 acknowledgments a week are still 9 interrupts for a condition users never see.
- C) breaks at a slow run of failures — 13 disks over 13 hours never trips the rule, and the service is now past its margin with no page.
- D) wins when a technician is on site around the clock and can drain a node — here they visit twice a week, so the pages wait for them anyway and still wake someone.

## sre-L3-06-toil-reduction-q07

```yaml
id: sre-L3-06-toil-reduction-q07
format: order-steps
difficulty: 3
tags: [measuring-toil, toil-reduction-project, start-small]
source: https://sre.google/workbook/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team has agreed it is drowning in toil and wants a project to fix it.
Order the steps.

Constraints: nobody has measured anything yet; four candidate tasks compete
for the automation effort.

### Steps

- A) Automate the top-ranked task only, and reuse the time it frees on the next one
- B) Identify the toil with the people who actually perform it
- C) Record a baseline for two weeks in that unit, with tooling so the measuring is not itself toil
- D) Re-measure in the same unit and compare with the baseline
- E) Choose a unit of human effort, such as hours or tickets, and rank the four tasks by it

### Answer

B, E, C, A, D

### Why

The workbook's measurement recipe is the order: identify it, with
stakeholders "including those who will perform the actual work"; "select an
appropriate unit of measure that expresses the amount of human effort", so
that the candidates can be ranked "according to the cost to fix it and the
time saved"; "track these measurements continuously before, during, and
after toil reduction efforts", streamlined "so that collecting these
measurements doesn't create additional toil". Then "start small and then
improve": automate a few high-priority items first and improve using the
time gained. Measuring after closes the loop that justifies the next project.

## sre-L3-06-toil-reduction-q08

```yaml
id: sre-L3-06-toil-reduction-q08
format: what-breaks
difficulty: 4
tags: [automation-safety, defense-in-depth, risk-assessment]
source: https://sre.google/workbook/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

Your network repair automation drains any switch whose line card reports a
failure, reboots it and undrains it, with a risk check that refuses a drain
that would isolate capacity. Pick the safeguard you add.

Constraints: the risk check evaluates one drain at a time; a fabric holds
thousands of links; a tracking bug can be opened automatically.

### Scenario

A power blip marks 400 line cards failed within a minute; each drain passes
its own risk check, the 400 drains run together, and the fabric loses a
third of its capacity for twenty minutes.

### Options

- A) Make the risk check simulate the whole fabric's state after each drain, so any one drain that would isolate capacity is refused
- B) Serialize the drains through a single queue, so each risk check sees the drains that ran before it and refuses when capacity gets thin
- C) Disable the repair automation during any datacenter power event, handing every failure to an on-call engineer until power is stable
- D) Add a second check capping links and devices affected across all pending repairs; past it, stop and open a tracking bug

### Answer

D

### Why

This is the workbook's defense-in-depth lesson from the Jupiter repair
automation: after the per-drain risk assessment, "we introduced a secondary
check ... The second check established an upper limit for the number of
impacted links, and another limit for impacted devices. If we exceeded
either threshold, a tracking bug to request further investigation opened
automatically." The check "has proven useful for identifying atypical repair
rates due to power outages and software bugs", and its rule for automation
is to "default to human operators if it runs into an unsafe condition".

### Tradeoffs

- A) wins when the failures arrive one at a time — the scenario's 400 arrive in a minute, and a per-drain simulation still finds each drain safe against a fabric the others have not yet changed.
- B) wins when repair volume is low enough to serialize — 400 queued drains at one risk check each is hours of repair backlog, and the queue still drains the 300th card once the first 299 have passed.
- C) breaks at detection — the automation cannot tell a power event from 400 real failures, and an engineer handed 400 tickets at once is the toil the automation was built to remove.
- D) fits — accept: a threshold to tune against false positives, and a human in the loop for the rare atypical burst.

## sre-L3-06-toil-reduction-q09

```yaml
id: sre-L3-06-toil-reduction-q09
format: mcq
difficulty: 3
tags: [strike-policy, imperfect-automation, dont-overthink]
source: https://sre.google/workbook/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

Switch line cards in your fabric log memory errors a few times a day; today
an engineer reads each one and decides between a reboot and a hardware swap.
A teammate proposes a year of data collection to build a classifier first.
What do you do?

Constraints: reboots are automated already; a wrong reboot costs a minute of
one switch's capacity behind redundancy; a wrong swap costs a technician
visit and a card.

### Options

- A) Collect the year of data first, then automate with a trained classifier that separates software errors from hardware errors
- B) Automate a strike policy now: drain, reboot and reinstall on any memory error; replace the card if it recurs in six months
- C) Keep the engineer's diagnosis but give them a written checklist, so the manual decision at least becomes consistent
- D) Replace any card that logs a memory error, since a swap is certain to fix it and a reboot might not hold

### Answer

B

### Why

The workbook's "don't overthink the problem" lesson is this case: "we spent
nearly three years (2012-2015) collecting data on over 650 discrete memory
error problems before realizing this exercise was probably overkill". Acting
on any error with the existing drain-reboot-reinstall automation, and
requesting a replacement if the problem recurred, worked; "most of the
errors were transient", so "the three-year delay in implementing the
automation was unnecessary". A cheap wrong reboot is the price of skipping
the classifier.

### Tradeoffs

- A) breaks at the year of manual diagnosis it costs — the workbook's version took three years and produced a policy the data was not needed for.
- B) fits — accept: some cards are rebooted that a perfect diagnosis would have swapped at once, costing a second failure and a minute of redundant capacity.
- C) wins when the decision cannot be made without a human — a checklist standardizes toil rather than removing it, and the diagnosis here has a cheap default.
- D) wins when a failed reboot is costlier than a spare card, as on a switch with no redundancy behind it — here a wrong reboot costs a minute of redundant capacity, and most errors are transient, so most swaps replace working cards.

## sre-L3-06-toil-reduction-q10

```yaml
id: sre-L3-06-toil-reduction-q10
format: mcq
difficulty: 3
tags: [rote-pages, automation, technical-debt]
source: https://sre.google/sre-book/monitoring-distributed-systems/
last-verified: 2026-09-28
status: verified
```

### Stem

The image-resize service pages three times a week; the runbook is one step,
restart the leaking worker, and the leak is in a vendor library whose fix is
promised next quarter. What do you do with the page?

Constraints: the restart is safe and takes 30 s; the on-call rotation is 5
people; the vendor's date has slipped once already.

### Options

- A) Keep the page as it is, so the pain keeps the vendor fix a priority and nobody on the team forgets it
- B) Downgrade the page to a ticket handled next morning, since a 30 s restart is not worth waking anyone up
- C) Automate the restart on the leak's signal and keep a tracked bug for the vendor fix, reviewed until it lands
- D) Restart every worker on a nightly schedule so the leak stays below the paging threshold in the first place each day

### Answer

C

### Why

The SRE book: "Pages with rote, algorithmic responses should be a red flag",
and when a root cause cannot be eliminated, "the alert response deserves to
be fully automated". Its Gmail example is the same tension, some worrying
"that a hack will be forgotten or that the proper fix will be deprioritized
indefinitely", and its answer is management tracking the long-term fix, not
keeping humans as the automation. The bug is what keeps the vendor fix
visible; three pages a week for a 30 s restart is what burns a 5-person
rotation.

### Tradeoffs

- A) breaks at the rotation — 150 pages a year for a one-step response, and the "pressure" lands on the on-call, not on the vendor.
- B) wins when the leak degrades slowly enough to wait until morning — here the page fires when the worker is already failing requests, so a next-day ticket is an outage overnight.
- C) fits — accept: an automated restart that can mask a change in the leak's behavior, and a bug that someone must keep reviewing until next quarter.
- D) wins when the leak is slow and regular enough to outrun with a schedule — three pages a week says it is not, and a nightly restart of healthy workers is its own change to explain.

## sre-L3-06-toil-reduction-q11

```yaml
id: sre-L3-06-toil-reduction-q11
format: debug-snippet
difficulty: 4
tags: [automation-safety, input-validation, empty-selection]
source: https://sre.google/sre-book/emergency-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Your drain automation ran twice: once during a failure and once, on its
schedule, after the repair. The second run drained every switch in the
fabric. What is the defect?

### Code

```python
inventory = {"sw-01": "ok", "sw-02": "failed", "sw-03": "ok", "sw-04": "ok"}

def failed_switches(state):
    return [name for name, s in state.items() if s == "failed"]

def select(inv, names):
    # filter="" means "no filter": every switch matches
    pattern = ",".join(names)
    return [n for n in inv if pattern == "" or n in pattern.split(",")]

# run 1: one switch failed
print("run 1 drains:", select(inventory, failed_switches(inventory)))
# run 2: the automation re-runs after the repair; nothing is failed
inventory["sw-02"] = "ok"
print("run 2 drains:", select(inventory, failed_switches(inventory)))
```

### Options

- A) An empty failure list becomes an empty filter, which the selector reads as "everything"; stop when the selection is empty
- B) `pattern.split(",")` on a name containing a comma splits it into two, so a malformed switch name matches more switches than intended
- C) The inventory is mutated between the runs, so run 2 reads stale state; snapshot the inventory once at the start of every run
- D) `failed_switches` compares against the string `"failed"` and misses other failure states, so the automation drains on the wrong condition

### Answer

A

### Why

The SRE book's process-induced emergency had this shape: a turndown server
"received an empty response for the machine rack. Instead of filtering the
response, it passed the empty filter to the machine database, telling the
machine database to Diskerase all machines involved. Yes, sometimes zero
does mean all." The workbook's automation rules follow: "handle user input
defensively, even if that input is flowing from upstream systems", and
default to a human when the condition is unsafe. An empty selection is such
a condition, and the run below shows the selector turning it into all four
switches.

### Why not

- B) No name here contains a comma, and the second run's failure list is empty, not malformed.
- C) Run 2 reads the repaired state correctly; that is what produces the empty list, which the selector then widens.
- D) A narrower match would produce an empty list more often, which is the case the code handles wrongly.

### Verified-output

```
run 1 drains: ['sw-02']
run 2 drains: ['sw-01', 'sw-02', 'sw-03', 'sw-04']
```

Python 3.13.11 (darwin/arm64).

## sre-L3-06-toil-reduction-q12

```yaml
id: sre-L3-06-toil-reduction-q12
format: what-breaks
difficulty: 3
tags: [fifty-percent-rule, spiky-toil, long-run-average]
source: https://sre.google/sre-book/eliminating-toil/
last-verified: 2026-09-28
status: verified
```

### Stem

Your SRE team's quarterly survey shows 62% toil this quarter, up from 28%,
30% and 31% in the three before; the whole quarter went to a datastore
migration that finishes next month. Pick the response.

Constraints: the migration is one-time and on track, run by hand host by
host from a runbook, the same steps repeated on each of 300 hosts; the
team's on-call floor is 25%; no new recurring toil source appeared.

### Scenario

A director reads the 62% as a breach of the 50% rule and proposes moving all
project work to the developers permanently.

### Options

- A) Treat the quarter as a spike, keep the migration going, and check the trailing-year average stays under 50%
- B) Pause the migration until toil is back under 50%, then resume it at a slower pace that fits within the budget
- C) Accept the director's proposal, since a quarter over 50% shows the team cannot hold its engineering share
- D) Reclassify the migration as engineering, since it is a one-time project and not repetitive operational work

### Answer

A

### Why

The SRE book states the rule as an average: "Every SRE needs to spend at
least 50% of their time on engineering work, when averaged over a few
quarters or a year. Toil tends to be spiky, so a steady 50% ... may not be
realistic for some SRE teams, and they may dip below that target in some
quarters. But if the fraction of time spent on projects averages
significantly below 50% over the long haul, the affected team needs to step
back and figure out what's wrong." Four quarters here average 38% toil.

### Tradeoffs

- A) fits — accept: one quarter that looks like an Ops team on paper, and a commitment to show the average next quarter.
- B) breaks at the datastore — a half-finished migration is two systems to run, which is the recurring toil this team does not yet have.
- C) wins when toil averages significantly over 50% across several quarters, where the book says the team must step back — here four quarters average 38%, and removing project work permanently turns the team into the Ops team the rule guards against.
- D) wins when the migration is design and tooling work — here it is the same runbook steps repeated by hand on 300 hosts, which the workbook says "can also meet many of the criteria of toil", so relabeling it hides the spike instead of explaining it.
