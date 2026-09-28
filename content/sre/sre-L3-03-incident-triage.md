---
lesson: sre-L3-03-incident-triage
title: "Incident triage: mitigate first"
skill: sre
track: incident-response
level: L3
status: verified
version-pin: "none (practice facts, sre.google); the computation item pins Python 3.13"
question-count: 12
updated: 2026-09-28
---

## sre-L3-03-incident-triage-q01

```yaml
id: sre-L3-03-incident-triage-q01
format: mcq
difficulty: 3
tags: [generic-mitigation, drain, mitigate-first]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

At 03:10 the checkout page fires: 40% of requests fail, all of them served
from eu-west; us-east and ap-south are clean. No release or config push has
happened in 18 hours and you do not know the cause. What is your first
action?

Constraints: the other two regions have headroom for 100% of traffic; a
regional drain at the load balancer takes 2 minutes; one SRE on call; error
logs in eu-west run to 40,000 lines a minute.

### Options

- A) Restart the eu-west checkout instances in waves, since a fresh process clears most transient faults
- B) Page the checkout developer on call and start reading the eu-west error logs together for the cause
- C) Drain eu-west at the load balancer, then start the investigation on the now-idle region
- D) Scale eu-west up by 50% so the healthy instances there can absorb the failing ones' share

### Answer

C

### Why

The workbook's rule for first responders is to prioritize mitigation above
all else, and it names its generic mitigations: roll back a release when the
outage correlates with the release cycle, or "reconfigure load balancers to
avoid a region when errors are localized". You do not need the cause, only
its location, and here the location is eu-west. The drain ends the user
impact in 2 minutes and leaves a broken region intact to examine.

### Tradeoffs

- A) breaks at the first wave — nothing shows the fault is in process state, so restarted instances rejoin the failing region and the wave removes capacity meanwhile.
- B) wins when errors are spread across every region, so there is nothing to drain — here they are localized, and the logs can wait until users are off the region.
- C) fits — accept: eu-west users are served from farther away for the duration, and the other regions carry 100% of load. Errors stop in 2 minutes without a cause.
- D) wins when the failing share tracks per-instance overload — here 40% fail with no traffic change, so more instances of the same region get the same fault.

## sre-L3-03-incident-triage-q02

```yaml
id: sre-L3-03-incident-triage-q02
format: what-breaks
difficulty: 3
tags: [freelancing, ops-lead, incident-roles]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Ninety minutes into a multi-datacenter outage you are the incident commander
with five engineers in the channel. Pick the rule you set now.

Constraints: three of the five have production access; two have already
pushed changes without saying so; a rollback is in progress.

### Scenario

A senior engineer, sure the problem is CPU affinity, deploys a scheduler
tweak to production while the rollback is half done; the servers restart,
pick up both changes, and die.

### Options

- A) Only the operations lead's team changes the system; everyone else proposes changes to the ops lead
- B) Revoke production access for everyone but yourself for the rest of the incident, and apply every change personally
- C) Pause all changes, the rollback included, until the five agree in the channel on a single root cause
- D) Split the five into one debugging team per datacenter, each free to change its own datacenter without checking in

### Answer

A

### Why

The SRE book's unmanaged incident is this scene: Malcolm's affinity change
"made a bad situation far worse" because he did not coordinate with anyone.
Its remedy is the separation of responsibilities: "The operations team should
be the only group modifying the system during an incident", with the
commander holding the state and the planning role tracking how the system has
diverged so it can be reverted. Freelancers become contributors once their
changes flow through one lead.

### Tradeoffs

- A) fits — accept: every change waits on one person, and the ops lead becomes the bottleneck for five engineers. No two changes land on the system at once again.
- B) breaks at the commander's attention — the IC now types every change and holds the high-level state at the same time, the "sharp focus on the technical problem" the book warns about.
- C) wins when the change in flight is itself suspect — here the rollback is the mitigation, and waiting for consensus on a root cause is what the mitigate-first rule exists to prevent.
- D) wins when the datacenters fail independently and each team can be its own ops lead — here the same outage spans them, so five uncoordinated changers become three.

## sre-L3-03-incident-triage-q03

```yaml
id: sre-L3-03-incident-triage-q03
format: order-steps
difficulty: 3
tags: [mitigate-first, incident-lifecycle, postmortem]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is writing its incident checklist from the workbook's review of
the GKE CreateCluster outage. Order the steps for an active incident.

Constraints: the checklist starts at the page and ends when the incident is
closed.

### Steps

- A) Apply a generic mitigation such as a rollback or a drain
- B) Confirm real users are affected and how widely
- C) Fix the root cause and write the postmortem
- D) Declare the incident with the confirmed scope and take the incident commander role
- E) Run the root-cause analysis

### Answer

B, D, A, E, C

### Why

The workbook lists the order: assess the impact, mitigate it, perform the
root-cause analysis, and after the incident fix the cause and write the
postmortem. Declaring comes as soon as the impact is confirmed, because
managed incidents resolve faster and the GKE responders lost two hours
without a structure. Mitigation precedes root-causing on purpose: "customers
do not care whether or not you fully understand what caused an outage".

## sre-L3-03-incident-triage-q04

```yaml
id: sre-L3-03-incident-triage-q04
format: mcq
difficulty: 3
tags: [declare-early, incident-criteria, escalation]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

At 03:10 the nightly billing export started failing; it is 04:25 and you have
been working the problem alone for 75 minutes without finding it. Customers
see nothing until the 09:00 invoice run. What do you do?

Constraints: your team adopted the SRE book's three declaration criteria; the
export is owned by your team alone; the developer on call can be paged.

### Options

- A) Keep working alone until 08:00 and hand the problem over at the shift change with your notes
- B) Page the developer on call as a second pair of eyes and continue without a formal incident
- C) Escalate to your manager now for a decision on whether the 09:00 invoice run should be delayed
- D) Declare an incident now, take command and bring in the developer on call under it

### Answer

D

### Why

The SRE book's guideline makes an event an incident if any of three
conditions holds: a second team is needed, the outage is visible to
customers, or "the issue is unsolved even after an hour's concentrated
analysis". Seventy-five minutes trips the third, and the book prefers
declaring early and closing on a simple fix over "spinning up the incident
management framework hours into a burgeoning problem".

### Tradeoffs

- A) breaks at 09:00 — four more hours of one person's analysis have no structure, no record and no handoff beyond notes, with the customer-visible run approaching.
- B) wins when the problem is under an hour old and clearly bounded — here the hour has passed, and a second person without roles repeats the "just looking" pattern the book describes.
- C) wins when the decision is a business one, such as delaying invoices — that is the communications lead's job inside an incident, not a substitute for declaring one.
- D) fits — accept: paging a second person at 04:25 and running the framework for what may still turn out to be a small bug.

## sre-L3-03-incident-triage-q05

```yaml
id: sre-L3-03-incident-triage-q05
format: predict-output
difficulty: 3
tags: [mitigate-first, time-to-mitigate, failed-requests]
source: https://sre.google/sre-book/effective-troubleshooting/
last-verified: 2026-09-28
status: verified
```

### Stem

Your postmortem compares last night's response with the mitigate-first
alternative by scripting both timelines. What does the script print?

Constraints: as in the script; Python 3.13.

### Code

```python
# Two responses to the same 03:10 page, measured in failed requests.
# 200 req/s; a bad config push fails 45% of requests until it is reverted.
RPS, FAIL = 200, 0.45

def failed(minutes):
    return int(RPS * FAIL * 60 * minutes)

mitigate_first = failed(8)      # 8 min: confirm impact, correlate with the push, revert
root_cause_first = failed(8 + 52)  # same 8 min, then 52 min reading logs before reverting

print("mitigate first :", mitigate_first, "failed requests")
print("root cause first:", root_cause_first, "failed requests")
print("ratio          :", round(root_cause_first / mitigate_first, 1))
```

### Options

- A) `43200`, `324000` and a ratio of `7.5`
- B) `96000`, `720000` and a ratio of `7.5`
- C) `43200`, `280800` and a ratio of `6.5`
- D) `5400`, `40500` and a ratio of `7.5`

### Answer

A

### Why

Failures accrue at 200 × 0.45 × 60 = 5,400 per minute, so 8 minutes cost
43,200 and 60 minutes cost 324,000, 7.5× as many. The SRE book's triage
advice is the reason to script it: the instinct to find the root cause first
is one to ignore, because "you aren't helping your users if the system dies
while you're root-causing"; the revert was available at minute 8 either way.

### Why not

- B) Counts every request as failed, ignoring the 45% failure rate.
- C) Takes root-cause-first as 52 minutes alone, forgetting the 8 minutes both paths share.
- D) Reads the per-minute figure, 5,400, as the 8-minute total.

### Verified-output

```
mitigate first : 43200 failed requests
root cause first: 324000 failed requests
ratio          : 7.5
```

Python 3.13.11 (darwin/arm64); both totals were derived a second time from 5,400 failures per minute.

## sre-L3-03-incident-triage-q06

```yaml
id: sre-L3-03-incident-triage-q06
format: debug-snippet
difficulty: 3
tags: [incident-commander, communication, command-post]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Reading last night's channel log for the postmortem, you see the excerpt
below from 40 minutes into a customer-visible outage. What is the defect in
how the response was run?

### Code

```
03:41 mara    trying a restart of the api tier, back in 5
03:42 devon   looking at db locks, might bump the pool size
03:44 priya   i pushed the cache ttl change, see if that helps
03:46 vp-ops  what is the ETA? customers are emailing me directly
03:47 mara    not sure, restart didn't help
03:49 devon   pool bump is out. mara did you restart before or after?
03:50 priya   wait, did someone restart? my ttl change won't have loaded then
03:52 vp-ops  I need something to tell the exec channel in 5 minutes
03:53 sam     just joined, what's broken?
```

### Options

- A) Three responders is too few for a customer-visible outage; the on-call should have paged the whole team at 03:10 and kept paging
- B) Nobody holds incident command, so no one owns the state, sequences the changes or answers the VP
- C) The changes are the wrong ones; the first move should have been a rollback of the last release rather than restarts and tuning
- D) The VP should have been asked to leave the channel, since executive questions in the working channel cost the responders their focus

### Answer

B

### Why

Every line is a symptom of the SRE book's unmanaged incident: three people
change the system without knowing what the others did, nobody can say
whether the restart came before the TTL push, an executive has no one to ask,
and a newcomer has no incident document to read. The book's structure exists
for this: the commander holds the high-level state, the ops lead's team is the
only group modifying the system, and the communications lead gives periodic
updates, so the VP's question has an owner and an answer.

### Why not

- A) Head count is not the gap; five uncoordinated people would produce more crossed changes, not fewer.
- C) The log shows no evidence of a release; the defect is that no one is choosing and sequencing mitigations at all.
- D) Stakeholders need updates, and the book's answer is a role that gives them, not silence.

## sre-L3-03-incident-triage-q07

```yaml
id: sre-L3-03-incident-triage-q07
format: mcq
difficulty: 4
tags: [preserve-evidence, drain, restart]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Twelve API instances are leaking memory and three have started swapping,
with p99 at 3 s; a restart is known to clear it for about 6 hours, and the
developer wants a heap dump before the evidence is gone. What do you do?

Constraints: 11 instances carry peak load comfortably; a heap dump takes 4
minutes and freezes the process; the leak has not been reproduced outside
production.

### Options

- A) Restart all twelve now; the leak recurs in 6 hours, so the dump can be taken on the next occurrence
- B) Take one swapping instance out of the load balancer, keep it for the dump, and restart the other eleven
- C) Take the heap dump on all three swapping instances in parallel, then restart everything once the dumps finish
- D) Restart the three swapping instances only, and let the developer take dumps from the nine that are still healthy

### Answer

B

### Why

The SRE book's first best practice for incidents is "stop the bleeding,
restore service, and preserve the evidence for root-causing", and the
troubleshooting chapter adds that rapid triage does not preclude preserving
evidence such as logs. With eleven instances enough for peak, one drained
instance costs nothing in capacity: the users leave it and the dump stays.

### Tradeoffs

- A) wins when the failing state is reproducible on demand — here it is not, and every recurrence is another user-visible episode before the next chance at a dump.
- B) fits — accept: one instance idle for as long as the developer needs it, and the fleet at eleven meanwhile.
- C) breaks at the 4-minute freeze — three instances stop serving mid-request while still in the load balancer, so p99 rises further before anything is restored.
- D) wins when the healthy instances show the same state — a leak that has not yet swapped is a smaller dump with less in it, and the three that carry the evidence are the ones being wiped.

## sre-L3-03-incident-triage-q08

```yaml
id: sre-L3-03-incident-triage-q08
format: what-breaks
difficulty: 4
tags: [data-corruption, freeze, disable-subsystem]
source: https://sre.google/sre-book/effective-troubleshooting/
last-verified: 2026-09-28
status: verified
```

### Stem

Support reports that about 2% of ledger entries written since 02:00 carry the
wrong account id; reads are fine and the cause is unknown. Pick the first
action.

Constraints: no release, flag or config change since yesterday noon; the
ledger has a read-only mode switch; last backup 01:30; corrected entries
cannot be told from correct ones without the source documents.

### Scenario

You keep writes open while investigating; by the time the cause is found
two hours later, 14,000 more entries need manual reconciliation.

### Options

- A) Switch the ledger to read-only now, tell users writes are paused, and investigate on a frozen system
- B) Roll back to yesterday noon's release in case the change went unrecorded, keeping writes open
- C) Keep writes open and add a validation rule that rejects any entry whose account id looks wrong
- D) Restore the 01:30 backup to a scratch database and compare it with production to locate the bad writes

### Answer

A

### Why

The SRE book's triage rule is to make the system work as well as it can under
the circumstances, and it names the case where "well" means stopping: "if a
bug is leading to possibly unrecoverable data corruption, freezing the system
to prevent further failure may be better than letting this behavior
continue". Every open minute adds entries that cannot be sorted from the
good ones, so the freeze is the mitigation.

### Tradeoffs

- A) fits — accept: a write outage of unknown length, announced to users. The count of entries to reconcile stops growing at once.
- B) wins when a change correlates with the corruption — here nothing changed for 14 hours, and the rollback leaves writes open while it runs.
- C) breaks at the rule's definition — the wrong ids are valid account ids, which is why they cannot be told apart, so the rule passes them.
- D) wins when writes are already stopped and the task is locating the damage — as a first action it leaves the corruption running for the hours the comparison takes.

## sre-L3-03-incident-triage-q09

```yaml
id: sre-L3-03-incident-triage-q09
format: mcq
difficulty: 3
tags: [communications-lead, stakeholders, incident-roles]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Forty minutes into a checkout outage you are incident commander; the head of
sales has messaged you four times for an ETA and two account managers have
joined the channel asking which customers are affected. What do you do?

Constraints: two engineers are on mitigation; you have a prearranged
stakeholder mailing list; nobody has an ETA.

### Options

- A) Reply to each request yourself between mitigation decisions, since only the commander knows the whole state
- B) Post one message in the channel that there is no ETA and ask stakeholders to wait for the postmortem
- C) Assign a communications lead to update the stakeholder list every 20 minutes and field the account managers
- D) Move the two engineers off mitigation for ten minutes to write a customer-impact summary for sales

### Answer

C

### Why

The SRE book gives the incident commander's high-level state one outward
channel: the communications role, "the public face of the incident response
task force", whose duties "most definitely include issuing periodic updates
to the incident response team and stakeholders (usually via email)". Its
managed incident sends the first email to a prearranged list minutes in, and
keeps VPs "abreast of the high-level status without bogging them down". An
update with no ETA is still an update.

### Tradeoffs

- A) breaks at the fourth message — the commander's attention is the scarcest resource, and the book's unmanaged incident shows what VP questions do to it.
- B) wins when the audience is one person who can be told once — here it is sales and account managers with customers waiting, and silence reads as nothing being done.
- C) fits — accept: one more person pulled into the incident and a cadence to keep even when there is nothing new to say.
- D) wins when mitigation is done and impact analysis is the next task — here it stops the two people ending the outage to describe it.

## sre-L3-03-incident-triage-q10

```yaml
id: sre-L3-03-incident-triage-q10
format: what-breaks
difficulty: 3
tags: [handoff, incident-commander, shift-change]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

An incident has run since 14:00 and it is 18:00 in your office; the sister
office starts in ten minutes. Pick how command changes hands.

Constraints: the incident document is current; the incoming commander has
been named in the schedule but has not yet read the document.

### Scenario

The outgoing commander posts "handing over to Ines, see the doc" at 18:02 and
logs off; Ines opens the document at 18:40 after her stand-up, and in the gap
two responders each roll back a different change.

### Options

- A) A call in which the outgoing commander says "you are now the incident commander" and stays on until Ines acknowledges it
- B) A written summary at the top of the document, so the incoming commander can take over asynchronously whenever she comes online
- C) The outgoing commander keeps command through the sister office's whole day and hands over at their end of shift instead
- D) The operations lead becomes acting commander automatically at shift change, with the incoming commander joining as ops lead

### Answer

A

### Why

The SRE book's clear, live handoff is explicit about the mechanics: update
the incoming commander over the phone or a video call, then "should be
explicit in their handoff, specifically stating, 'You're now the incident
commander, okay?', and should not leave the call until receiving firm
acknowledgment", with the handoff announced so it is clear who leads at all
times. The scenario's 38 unowned minutes are the gap that rule closes.

### Tradeoffs

- A) fits — accept: the outgoing commander stays past 18:00 until the acknowledgment lands, and the incoming one starts before her stand-up.
- B) wins when the incident is closed and only the postmortem remains — a live incident cannot be commanded by a document nobody has yet read.
- C) breaks at hour eight of one person's command — the book's managed incident hands off at the end of the working day because judgment degrades, and tomorrow's handoff has the same problem.
- D) wins when the ops lead is at the same site and has been on the incident throughout — here the ops lead also logs off at 18:00, and an automatic transfer still has no acknowledgment.

## sre-L3-03-incident-triage-q11

```yaml
id: sre-L3-03-incident-triage-q11
format: mcq
difficulty: 4
tags: [hypothesis-testing, side-effects, verbose-logging]
source: https://sre.google/sre-book/effective-troubleshooting/
last-verified: 2026-09-28
status: verified
```

### Stem

During a latency incident a developer wants to turn on debug logging across
all 60 API instances to see where the 800 ms goes. How do you run that test?

Constraints: debug logging writes about 40 lines per request and adds about
300 ms to each request it logs; the 800 ms reproduces on replayed production
requests; the fleet serves 5,000 req/s; 59 instances carry peak load; log
verbosity can be changed per instance at runtime.

### Options

- A) Turn debug logging on fleet-wide for two minutes, capture the logs, then turn it off before the volume hurts
- B) Turn debug logging on for one instance drained from the load balancer and replay a sample of live requests to it
- C) Turn debug logging on for one instance that stays in the load balancer, so the logs cover real traffic at real load
- D) Skip logging and add a latency histogram per handler to the next release, since instrumentation is the durable fix

### Answer

B

### Why

The SRE book warns that "active tests may have side effects that change
future test results", with verbose logging on a latency problem as its
example: "is the problem getting worse on its own, or because of the
logging?" At 5,000 req/s and 40 lines each, fleet-wide debug logging is
200,000 lines a second, a second incident. One drained instance gives the
detail on real requests without touching the fleet's latency, and it can be
dialed back without a restart, as the book recommends.

### Tradeoffs

- A) breaks at 200,000 log lines a second — the fleet's latency now includes the test, and two minutes of that is the confounded measurement the book describes.
- B) fits — accept: one instance out of rotation and a request replay to drive it, so the observed latency is close to, not identical with, the fleet's.
- C) wins when the slowness appears only under real load and logging is nearly free — here the 800 ms reproduces on replay, and the 300 ms logging cost lands on the 1/60 of users the load balancer keeps sending that instance.
- D) wins when the incident is over and the postmortem asks what would have made diagnosis faster — during the incident a release is hours away.

## sre-L3-03-incident-triage-q12

```yaml
id: sre-L3-03-incident-triage-q12
format: debug-snippet
difficulty: 3
tags: [most-state, push-engineer, blameless]
source: https://sre.google/sre-book/emergency-response/
last-verified: 2026-09-28
status: verified
```

### Stem

The timeline below is from last night's postmortem of a crash loop started
by a global config push. Which line names the response defect that cost the
most time?

### Code

```
17:50  config push c-3310 (abuse-protection rules) applied globally by rk
17:51  fleet-wide crash loop begins; pages fire in every region
17:58  rk logs off for the day (end of shift); reachable by phone
18:03  incident declared; two responders on the bridge, neither has used the push tool
18:05  bridge decides not to call rk: "off shift, and we keep this blameless"
18:06  responders start reconstructing the push from tool audit logs
18:41  rollback attempted against target set "edge-eu" only; crash loop continues
18:52  rk called after all; joins the bridge, names change id and full target set
18:55  rollback of c-3310 applied to the full target set; fleet recovers by 19:01
```

### Options

- A) 17:58: the push engineer left the building 8 minutes after a global push and should have stayed until the change was proven safe
- B) 18:05: the bridge excluded the one person holding the change's state, and paid 47 minutes for a 3-minute call
- C) 18:41: the responders rolled back a partial target set, so rollbacks of global pushes should be fleet-wide by policy
- D) 18:03: the incident was declared 12 minutes after the first page, which delayed the whole response by that amount

### Answer

B

### Why

The SRE book's change-induced emergency was ended by its push engineer, who
rolled back within five minutes, and the chapter draws the lesson:
"Oftentimes, the person with the most state is the one whose actions somehow
triggered the event. Utilize that person." Blamelessness governs the
postmortem's language; it is not a reason to keep the one person who knows the
change id and target set off the bridge while the fleet crash-loops. The
timeline prices it: 47 minutes of reconstruction, a wrong rollback, then 3
minutes once rk joined.

### Why not

- A) A shift ending is normal; the failure is not calling, not leaving, and a rule that authors stay until "proven safe" has no end condition.
- C) The partial rollback is a consequence of the missing state, not the cause; with the full target set known at 18:06 there is no 18:41.
- D) Twelve minutes to declare is within the book's "declare early" spirit and is a quarter of the reconstruction time.
