---
lesson: sre-BR-02-incident-command-what-breaks
title: "Incident command: what breaks"
skill: sre
track: incident-response
level: BR
status: verified
version-pin: "Python 3 for models; concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## sre-BR-02-incident-command-what-breaks-q01

```yaml
id: sre-BR-02-incident-command-what-breaks-q01
format: what-breaks
difficulty: 4
tags: [command-handoff, two-commanders, freelancing]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Forty minutes into a checkout outage the on-call is incident commander by
default when a senior engineer joins the channel and starts assigning work.
What do you do?

Constraints: 9 people in the channel from three teams; the senior engineer
has more incident experience; two rollbacks are in flight on different
services because each "commander" ordered one.

### Scenario

Team A rolled back the gateway on the on-call's instruction while team B
rolled back the cart service on the senior engineer's; neither knows about
the other, and the incident doc says nothing about either.

### Options

- A) The on-call says "you're now the incident commander, okay?", waits for the acknowledgement, then announces it to everyone
- B) Both keep commanding, one per service, and reconcile their orders in the incident document every fifteen minutes until one stands down
- C) The senior engineer takes command automatically because seniority decides, and the on-call goes back to debugging
- D) The on-call stops giving instructions and lets the senior engineer's orders stand without saying anything

### Answer

A

### Why

The SRE book's incident management rests on everyone knowing who holds
which role, and its handoff protocol is explicit: the outgoing commander
states "You're now the incident commander, okay?", does not leave until
receiving firm acknowledgement, and the handoff "should be communicated to
others working on the incident so that it's clear who is leading". Two
commanders is the book's freelancing hazard with a title. The Probe's answer
is the book's handoff content: the incoming commander is "fully apprised",
which here means the incident document with both rollbacks recorded, the
current theory and who is doing what.

### Tradeoffs

- A) fits — accept: a minute of the incident spent on the handoff, and the on-call's context now has to be in the incident document rather than in their head.
- B) wins when the commander has formally split the incident into subincidents with a planning lead tracking them — here nobody has, and the two rollbacks show what unreconciled orders do.
- C) breaks at the acknowledgement — seniority tells the channel nothing; until the handoff is stated and confirmed, team A still follows the on-call.
- D) wins when the on-call has already written the full state into the incident document and the senior engineer has read it — here the document says nothing about either rollback, so a silent stand-down drops forty minutes of state.

### Probe

What must the outgoing commander hand over for the new one to be "fully
apprised"?

## sre-BR-02-incident-command-what-breaks-q02

```yaml
id: sre-BR-02-incident-command-what-breaks-q02
format: order-steps
difficulty: 4
tags: [declaring-incidents, role-delegation, escalation]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

A page tells you one of five datacenters stopped serving; a second alert
follows within minutes. Order the moves so that the response scales before
the outage does.

### Steps

- A) Hand incident command to a colleague who is not debugging, with a rundown of what has happened
- B) The communications lead sends the first stakeholder update from the prepared list, saying the issue is being worked
- C) Declare the incident and record the impact assessment in the live incident document
- D) The new commander assigns an operations lead and a communications lead and tells newcomers to route work through them
- E) Hand off command at the end of the day with an explicit, acknowledged transfer

### Answer

C, A, D, B, E

### Why

The SRE book's managed version of this outage declares early, before user
impact is known, and the first responder immediately asks a colleague to
take command so that the person debugging is not also the one holding the
big picture. Roles come next so that volunteers know whom to report to, the
update follows once someone owns communication, and the day ends with the
explicit handoff. The Probe's answer is the book's declaration criteria: a
second team is needed, the outage is customer-visible, or an hour of focused
analysis has not solved it.

### Probe

Which condition told you to declare rather than keep debugging alone?

## sre-BR-02-incident-command-what-breaks-q03

```yaml
id: sre-BR-02-incident-command-what-breaks-q03
format: mcq
difficulty: 4
tags: [incident-commander-role, separation-of-responsibilities, cognitive-load]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

You are the most experienced engineer on the incident and took command,
delegating operations to the on-call. A director asks why the person best
placed to fix the outage is "just coordinating". Which argument defends
your choice?

Constraints: four teams involved; the outage has lasted 90 minutes; a
rollback and a config revert have both failed.

### Options

- A) The on-call holds the pager context, so they should command while you take operations and apply the fixes yourself, since fixing is the hard part
- B) The director should take the communications role so that stakeholders hear from leadership directly
- C) Command should rotate every four hours between you and the on-call so that both of you keep hands on the system throughout
- D) The commander holds the incident's high-level state; someone deep in a fix cannot hold that view, so experience belongs there

### Answer

D

### Why

The SRE book's unmanaged incident fails because the on-call's "sharp focus on
the technical problem" leaves nobody thinking about the bigger picture or
communicating, and its role model makes the commander the holder of
"high-level state about the incident" who structures the task force and
removes roadblocks. The Probe's answer is the book's own case: when the
incident is small enough, the commander holds every role not delegated, and
delegates operations only once coordination alone fills the role.

### Tradeoffs

- A) wins when the incident is one team's and small enough for the on-call to hold every undelegated role — here four teams and two failed mitigations need the experienced view at the top.
- B) wins when the audience is external and press-facing, where a leader as public face carries weight — it says nothing about who commands, and inside the response it adds a voice outside the command line.
- C) wins when the incident runs long enough that rest matters, as PagerDuty rotated commanders every four hours in a ten-hour incident — at 90 minutes a rotation only resets the state twice.
- D) fits — accept: the most capable debugger does not debug, and the on-call carries the operational work with less experience.

### Probe

At what size of incident would you hold operations yourself as well?

## sre-BR-02-incident-command-what-breaks-q04

```yaml
id: sre-BR-02-incident-command-what-breaks-q04
format: debug-snippet
difficulty: 4
tags: [rollout-during-incident, mitigation-without-root-cause, timeline]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

This timeline of a client release that overloaded its backend follows the
shape of the workbook's first case study. Which decision did most to extend
the user impact, measured as requests failed?

Constraints: the client bug failed a fixed share of the requests from every
device on the new version, so impact scaled with the rollout percentage.

### Code

```
Mon 11:48  on-call sees fetch rate 48x expected; pauses rollout at 25%; files a bug
Mon 14:10  backend quota raised; errors stop; rollout resumed
Wed 09:30  rollout at 50%; user errors; quota raised again; errors stop
Wed 16:00  rollout resumed without a root cause; next stages scheduled through Saturday
Sat 06:00  rollout reaches 100%; half of all requests fail; support escalates
Sun 15:33  quota raised a third time; impact stops; root cause found on Monday
```

### Options

- A) Raising the quota, which treated a symptom and hid the client bug from the responders each time
- B) Resuming the rollout after each mitigation without a root cause, so the impact scaled with the rollout percentage
- C) Not declaring an incident on Monday, which left the teams communicating through a bug tracker
- D) Scheduling the last stage for Saturday, when no developer was on hand to respond

### Answer

B

### Why

The workbook's review of the case says it directly: mitigation stopped the
impact three times, "but the team could only prevent the issue from
recurring when they discovered the root cause", and "after the first
mitigation, it would have been better to postpone the rollout until the root
cause was fully determined". Every resumption multiplied the affected
population, from 25% to 50% to 100%. The Probe's answer is the review's
process fix: a rollout that has been mitigated stays paused until root cause,
and rollouts run on business days with responders available.

### Why not

- A) The quota increases were correct mitigations that stopped the bleeding each time; the review faults what happened after them, not the mitigation.
- C) Declaring earlier would have organised the response and prevented miscommunication, but the impact came from the growing rollout, which a declared incident would have paused.
- D) A business-day stage would have had developers available, but at 100% the population failing is the same on a Monday.

### Probe

What should the release pipeline enforce so that this sequence cannot
repeat?

## sre-BR-02-incident-command-what-breaks-q05

```yaml
id: sre-BR-02-incident-command-what-breaks-q05
format: what-breaks
difficulty: 4
tags: [scaling-response, task-forces, communication-channels]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Two and a half hours into a cluster-creation outage the incident channel has
forty participants from six teams, the commander cannot keep up with the
questions, and two groups are investigating the same certificate path. What
do you change?

Constraints: on-calls from six teams are needed; no root cause yet; the
incident document exists but is out of date.

### Scenario

Between 9:10 and 9:40 three theories were posted, two were refuted in
threads nobody else read, and the commander answered the same status question
four times.

### Options

- A) Remove everyone from the channel who is not on an assigned task, so the commander hears only from the leads
- B) Split into task forces whose leads report to the commander, move debugging to the shared document, keep the channel for decisions
- C) Have the commander answer every question personally, in order, so that no participant works from a stale or second-hand answer
- D) Rotate the commander now and every four hours, so that a fresh commander can absorb the channel's volume

### Answer

B

### Why

The workbook's GKE case reached the same point: "discussion became too dense
for IRC, so detailed debugging moved to the shared document, and IRC became
the hub for decision making", with seven task forces spun up over the
incident. The SRE book calls the structure "recursive separation of
responsibilities": an overloaded role asks for more staff, delegates
components, and the delegates report high-level information back up. The
Probe's answer is that reporting line: a lead reports state and needs to the
commander and asks planning for more people rather than recruiting them from
the channel.

### Tradeoffs

- A) wins when the extra participants are onlookers — here six teams' on-calls are needed, and cutting them off loses the expertise that found the bad image.
- B) fits — accept: leads must now spend part of their time reporting instead of debugging, and the document has to be kept current or the channel fills again.
- C) breaks at the commander — the SRE book's unmanaged case is a commander so busy answering that nobody coordinates, and forty people outrun one person.
- D) wins when the incident has run long enough that fatigue is the problem, as in PagerDuty's ten-hour incident — at 2.5 hours the load is structural, and a new commander inherits the same channel.

### Probe

How does a task-force lead ask for more people, and from whom?

## sre-BR-02-incident-command-what-breaks-q06

```yaml
id: sre-BR-02-incident-command-what-breaks-q06
format: what-breaks
difficulty: 4
tags: [freelancing, change-control, operations-lead]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

During an outage a developer with deep knowledge of the service pushed a
"quick" CPU-affinity change to production without telling the commander;
every server restarted to pick it up and died. What rule do you set for the
rest of the incident?

Constraints: 12 people on the response; a rollback and a drain are both
still on the table; the developer's change was reverted within ten minutes.

### Scenario

The restart wiped the in-memory state the operations lead was comparing
across servers, and the theory being tested had to be started over.

### Options

- A) Freeze every production change until a root cause is known, so that no further change can compound the outage
- B) Let engineers with the deepest context act on their own judgement, as long as they post what they did in the channel afterwards
- C) Route every production change through the operations lead and record it in the incident document before it is made
- D) Ask everyone to announce a change in the channel before making it, so that others can object in time

### Answer

C

### Why

The SRE book names this hazard freelancing, "making changes to the system
with the best of intentions" without coordination, and its rule is that "the
operations team should be the only group modifying the system during an
incident". Recording each change is what lets planning track "how the system
has diverged from the norm so it can be reverted once the incident is
resolved". The Probe's answer is that tracking: the planning role keeps the
list of deviations, and the rollback of them is part of closing the incident.

### Tradeoffs

- A) wins when no mitigation is pending and the theory under test needs a stable system for an hour — here a rollback and a drain are production changes, and a freeze that blocks them trades one hazard for a longer outage.
- B) breaks at the restart — the developer had the deepest context and still destroyed the evidence, because context is not coordination.
- C) fits — accept: a queue in front of every change and an operations lead who becomes a bottleneck when many changes are needed at once.
- D) wins when the whole response is three people in one room, where an announcement is coordination — with twelve people and a busy channel an announcement is read after the restart.

### Probe

Who keeps the list of what has been changed during the incident, and what
is it for afterwards?

## sre-BR-02-incident-command-what-breaks-q07

```yaml
id: sre-BR-02-incident-command-what-breaks-q07
format: predict-output
difficulty: 4
tags: [rollout-pause, impact-model, mitigation-policy]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Your postmortem models how many requests a buggy client release would have
lost under two policies: continuing the rollout after each mitigation, or
holding it at 25% until root cause. What does the model print?

Constraints: 1,000 requests per second; the buggy version loses half its
requests; the three phases ran 4, 24 and 36 hours before each mitigation.

### Code

```python
rps, loss_on_bug = 1000, 0.5             # service rate; share of requests the buggy version loses
phases = [(25, 4), (50, 24), (100, 36)]  # (rollout %, hours at that percentage before each mitigation)
def lost(plan):
    return sum(rps * 3600 * hours * loss_on_bug * pct / 100 for pct, hours in plan)
continued, paused = lost(phases), lost(phases[:1])
print(f"continue rollout: {continued / 1e6:.1f}M requests lost")
print(f"pause at 25%:     {paused / 1e6:.1f}M requests lost")
print(f"ratio: {continued / paused:.0f}x")
```

### Options

- A) 3.6M lost against 1.8M, a 2× ratio, since each phase is a copy of the first at a higher percentage
- B) 88.2M lost against 28.8M, a 3× ratio, since the paused rollout keeps losing at 25% for all 64 hours
- C) 88.2M lost against 1.8M, a 49× ratio, since the later phases ran longer at higher percentages
- D) 115.2M lost against 1.8M, a 64× ratio, since the whole 64 hours count at full rollout

### Answer

C

### Why

Lost requests scale with population × time: the first phase costs 0.25 × 4 h
of half-lost traffic, but the second is twice the population for six times
as long and the third is the whole population for 36 hours, so continuing
loses 49× as much as holding. The workbook's review of the case draws the
same conclusion, that the rollout should have been postponed after the first
mitigation. The Probe's answer is the model's limit: it assumes loss grows
linearly with the rollout, while in the case an overloaded backend made the
loss at 100% worse than proportional, which strengthens the pause.

### Why not

- A) Treats every phase as 4 hours; the later phases ran 24 and 36 hours.
- B) Charges the paused plan for the full 64 hours; the pause leads to root cause and a fix after the first phase, so only the first phase is lost.
- D) Charges all 64 hours at 100%; the first two phases exposed a quarter and a half of the population.

### Verified-output

```
continue rollout: 88.2M requests lost
pause at 25%:     1.8M requests lost
ratio: 49x
```

Python 3.13.11 (darwin/arm64); cross-checked as 1.8M × (0.25 × 4 + 0.5 × 24 + 1 × 36) / (0.25 × 4).

### Probe

The model is linear in rollout percentage; how did the real backend behave
at 100%, and which way does that move the answer?

## sre-BR-02-incident-command-what-breaks-q08

```yaml
id: sre-BR-02-incident-command-what-breaks-q08
format: mcq
difficulty: 4
tags: [declare-early, incident-criteria, escalation]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

You declared an incident six minutes after a page showed cluster creation
failing in two zones, before confirming that any customer was affected; a
teammate calls it premature. Which argument best defends the declaration?

Constraints: fixing it will need the networking team; the page came from a
prober, not a customer; the runbook for this alert has no known fix.

### Options

- A) Declaring early costs minutes; a simple one is closed quickly, while one declared late spins up its framework hours into the problem
- B) A declaration should wait for confirmed customer impact, since a prober failure may be the prober's own fault rather than the service's
- C) A declaration should wait an hour of focused analysis, since most pages are resolved by the on-call alone within that time
- D) A manager should be asked to make the call, since declaring pulls other teams away from their planned work for the day

### Answer

A

### Why

The SRE book's advice is "better to declare an incident early and then find
a simple fix and close out the incident than to have to spin up the incident
management framework hours into a burgeoning problem", and the workbook's
GKE on-call did just that at 7:06, 25 minutes after the page. The Probe's
answer is the book's criteria, any one of which suffices: a second team is
needed, the outage is visible to customers, or the issue is unsolved after an
hour of concentrated analysis; the networking dependency here met the first.

### Tradeoffs

- A) fits — accept: some declared incidents are closed within minutes, and the teams paged for them will ask whether the criteria are too loose.
- B) wins when the alert is a known-flaky prober with a documented fix and no other team is needed — here the runbook has no fix and networking is required.
- C) breaks at the criteria being alternatives — the hour is one of three triggers, and the need for a second team was already met at minute six.
- D) wins when the organisation staffs a standing incident manager whose job is that call, as PagerDuty once did — here nobody is, and the book's failing scenario is one where nobody with the framework acts until executives are involved.

### Probe

Which of your declaration criteria was met at minute six, and which two
were not yet?

## sre-BR-02-incident-command-what-breaks-q09

```yaml
id: sre-BR-02-incident-command-what-breaks-q09
format: debug-snippet
difficulty: 4
tags: [stakeholder-updates, communications-lead, update-cadence]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Ninety minutes after this update went out, two vice presidents phoned the
on-call directly to ask whether anyone was still working on the outage. What
is the defect in the update?

### Code

```
Subject: checkout errors - update 2
Mitigation in progress: the 14:10 release is being rolled back.
We will send the next update when we know more.
-- communications lead
```

### Options

- A) It omits the suspected root cause, so stakeholders keep asking how this could have happened
- B) It comes from the communications lead rather than the commander, so leadership discounts it
- C) It does not list which engineers are on which task, so leadership cannot see that the response is staffed and moving
- D) It states no impact and no time for the next update, so ninety minutes of silence read as nobody working

### Answer

D

### Why

The workbook's rule for keeping the audience informed is that "unless you
acknowledge that an incident is happening and actively being addressed,
people will automatically assume nothing is being done", and its remedy is
regular status updates on a stated cadence from prepared templates. An update
that promises the next one "when we know more" sets no cadence, and one
without an impact statement gives leadership nothing to relay. The Probe's
answer is the workbook's other half of the rule: forgetting to call off the
response leaves people assuming the incident is ongoing, so the closing
message says explicitly that it is over and what was done.

### Why not

- A) Root cause is what the SRE book's angry VPs demanded and what the responders should not be spending the incident on; updates carry impact and status, not theories.
- B) The communications lead is "the public face of the incident response task force" in both books; the commander speaking instead is the hazard, not the fix.
- C) Task assignments belong in the incident document; an update lists impact, current action and next update, not a roster.

### Probe

The rollback works and the errors stop; what must the last message contain?

## sre-BR-02-incident-command-what-breaks-q10

```yaml
id: sre-BR-02-incident-command-what-breaks-q10
format: order-steps
difficulty: 4
tags: [shift-handoff, incident-document, acknowledged-transfer]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

It is 17:00 on the first day of a multi-day incident and your office is
about to go home. Order the handoff so that the incoming team leads from the
first minute.

### Steps

- A) Find the replacement staff for each role before the end of the day
- B) Update the incident document so that it reflects the current state
- C) Hold a short call so that everyone, outgoing and incoming, hears the same status
- D) State "you're now the incident commander, okay?" and wait for firm acknowledgement
- E) Tell everyone still working on the incident who now leads it

### Answer

A, B, C, D, E

### Why

The SRE book's managed incident follows this sequence: at 5 p.m. the
commander "starts finding replacement staff", updates the document, a brief
conference at 5:45 makes sure everyone is aware of the situation, and at 6
p.m. responsibilities are handed to the sister office. The transfer of
command is explicit and acknowledged, and then communicated so that "it's
clear who is leading the incident management efforts at all times". The
Probe's answer is the book's remote case: update the new commander over the
phone or video and do not leave the call until the acknowledgement arrives.

### Probe

The incoming commander is in another office on a bad connection; what
changes in step D?
