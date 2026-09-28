---
lesson: sre-L1-03-incident-roles
title: Incident roles
skill: sre
track: incident-response
level: L1
status: verified
version-pin: "none; practice facts cite sre.google (SRE book, workbook)"
question-count: 12
updated: 2026-09-28
---

## sre-L1-03-incident-roles-q01

```yaml
id: sre-L1-03-incident-roles-q01
format: mcq
difficulty: 2
tags: [incident-commander, ops-lead, role-separation]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

You are the on-call, an hour into debugging a checkout outage that has just
spread to a second region, and a teammate joins the channel. How do you split
the work?

Constraints: 2 responders so far; the teammate knows the service but has seen
none of this outage's logs, graphs or ruled-out theories, which live only in
your head; stakeholders are already asking for an ETA.

### Options

- A) You keep debugging as Ops lead and ask the teammate to take command
- B) You take command and direct the teammate to debug the second region
- C) You keep debugging alone while the teammate pages your manager to run the incident
- D) The teammate drafts the status email while you debug and command

### Answer

A

### Why

The book's managed version of its incident story has the on-call, who is
deep in the technical task, hand command to a colleague: "Can you take
command?" The commander "holds the high-level state about the incident" and
needs a head free of the debugging; the person with an hour of context keeps
the operational work, where the state in their head is worth most.

### Tradeoffs

- A) fits — accept: a short handover of everything you have learned, and orders now come from someone with less context. The person with the debugging state keeps debugging; command goes to a free head.
- B) wins when the newcomer knows this outage and you have just been paged — here you hold an hour of investigation that would be lost in a role swap.
- C) breaks at the wait — command sits with someone not yet in the channel while two engineers freelance, the pattern the book's unmanaged incident shows.
- D) breaks at attention — the book's on-call "wasn't in a position to think about the bigger picture because the technical task at hand was overwhelming"; comms without a commander leaves nobody holding the state.

## sre-L1-03-incident-roles-q02

```yaml
id: sre-L1-03-incident-roles-q02
format: mcq
difficulty: 2
tags: [ops-lead, freelancing, change-control]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Forty minutes into a managed incident, a senior developer who is not part of
the response says in the channel that a CPU-affinity flag will fix it and
they are about to push it. As incident commander, what do you do?

Constraints: an Ops lead is assigned and is mid-way through a rollback;
the developer has production access.

### Options

- A) Let the developer push it now, since they know the code better than anyone
- B) Freeze every change, the rollback included, until the root cause is known
- C) Route it through the Ops lead, who decides whether and when to apply it
- D) Have the developer push it to one region only, as a canary of the fix

### Answer

C

### Why

"The operations team should be the only group modifying the system during an
incident." The book's unmanaged story ends with Malcolm deploying exactly
such a change without coordinating with the person running the response, and
the servers restarting and dying. The commander channels the idea into the
structure; the Ops lead owns the change.

### Tradeoffs

- A) breaks at the uncoordinated change — the book's Malcolm pushed his fix "with the best of intentions" and made a bad situation far worse.
- B) breaks at mitigation — the rollback is the change that stops the bleeding, and the book prioritizes restoring service over root-causing.
- C) fits — accept: a good idea may wait a few minutes behind the rollback. One group changes the system, so every change is known and reversible.
- D) wins when the Ops lead has assigned it and knows the rollback path — done by an outsider it is still a freelance change, just a smaller one.

## sre-L1-03-incident-roles-q03

```yaml
id: sre-L1-03-incident-roles-q03
format: debug-snippet
difficulty: 2
tags: [communications-lead, status-updates, stakeholders]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

The communications lead shows you the first stakeholder update of the
incident before sending it. What is wrong with it?

Constraints: the outage has been visible to customers for 30 minutes; the
company's exec staff and support team are the audience.

### Code

```
To: exec-staff@, support-leads@
Subject: outage

We think it's the new build. Priya is looking. More when we know more.
```

### Options

- A) It goes to too narrow an audience; the first update should reach all of engineering and support
- B) It states no impact, no action under way and no time for the next update
- C) It names an engineer, which breaks blamelessness and should be cut before it goes to executives
- D) It is sent too early; the first update should wait until the cause is confirmed and a fix is running

### Answer

B

### Why

The workbook: "Unless you acknowledge that an incident is happening and
actively being addressed, people will automatically assume nothing is being
done to resolve the issue", and it recommends "regular status updates" from
prepared templates. An update carries the impact, what is being done, and
when the next one comes; "more when we know more" gives readers no way to
know whether they have been forgotten.

### Why not

- A) The audience is the stakeholders the book's comms lead writes to; the defect is the content, not the list.
- C) Naming who is working on it is normal in status updates; blamelessness governs postmortems and the incident record, not who is on the task.
- D) The workbook says to declare and communicate early; waiting for a cause is the delay that leaves stakeholders guessing.

## sre-L1-03-incident-roles-q04

```yaml
id: sre-L1-03-incident-roles-q04
format: mcq
difficulty: 2
tags: [planning-lead, divergence-tracking, revert-list]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Six hours into an incident, responders have drained a region, raised a
quota, disabled two features and rotated a key, and a teammate asks who is
keeping the list of things to undo. Which role owns that list?

Constraints: 9 responders across two sites; the incident will run into the
night shift; the incident document is live.

### Options

- A) Each engineer notes their own changes in the chat channel as they make them
- B) The communications lead lists each change in the periodic stakeholder updates
- C) The list is reconstructed from the chat log once the incident has been closed
- D) The planning lead, tracking how the system has diverged so it can be reverted

### Answer

D

### Why

The book gives the planning role "longer-term issues, such as filing bugs,
ordering dinner, arranging handoffs, and tracking how the system has
diverged from the norm so it can be reverted once the incident is resolved".
With nine people and a night handoff coming, that list has to live in one
place with one owner, not in each responder's memory.

### Tradeoffs

- A) wins when two people run a thirty-minute incident — here nine responders over two sites produce a chat log nobody can scan at handoff.
- B) breaks at the audience — stakeholder updates summarize impact and progress; a quota bump is not something exec-staff@ needs, so it gets left out.
- C) breaks at the cleanup — a raised quota or disabled feature nobody wrote down stays in production, the drift the planning role exists to prevent.
- D) fits — accept: one more person off the debugging. The divergence list is a named duty of the planning role, and it feeds the handoff.

## sre-L1-03-incident-roles-q05

```yaml
id: sre-L1-03-incident-roles-q05
format: what-breaks
difficulty: 2
tags: [handoff, incident-commander, acknowledgment]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

At 18:00 the outgoing incident commander types "I'm off, Sam has it" and
logs out; Sam is in another meeting and sees the message at 18:40. Which
handoff rule do you add to the team's incident procedure?

Constraints: the incident spans two offices; the rota already names Sam as
the next commander.

### Scenario

For 40 minutes two responders wait for decisions, a third starts a change
nobody approved, and stakeholders get no update.

### Options

- A) State the handoff explicitly, wait for a firm acknowledgment, and announce it to all responders
- B) The rota decides who is commander at shift end, so no handoff message is needed from the outgoing one
- C) Update the incident document's commander field at shift end and treat that as the handoff
- D) The communications lead becomes commander automatically whenever the commander leaves the call

### Answer

A

### Why

The book: "the outgoing commander should be explicit in their handoff,
specifically stating, 'You're now the incident commander, okay?', and should
not leave the call until receiving firm acknowledgment of handoff. The
handoff should be communicated to others working on the incident so that
it's clear who is leading the incident management efforts at all times."

### Tradeoffs

- A) fits — accept: the outgoing commander stays until the successor answers, which can delay going home. Nobody is left unsure who leads.
- B) wins when the successor is already in the channel and briefed — here the rota named Sam, and Sam did not know.
- C) breaks at nobody reading it — the document records the handoff; it does not perform it, and the 40-minute gap happened with the field filled in.
- D) breaks at role separation — the comms lead is the public face; making them commander by default leaves nobody on stakeholder updates.

## sre-L1-03-incident-roles-q06

```yaml
id: sre-L1-03-incident-roles-q06
format: order-steps
difficulty: 1
tags: [mitigation-first, incident-lifecycle, postmortem]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is writing its incident procedure and wants the order of work for
an active incident that the workbook recommends. Order the steps.

Constraints: the procedure applies to any outage with customer impact.

### Steps

- A) Assess the impact of the incident
- B) Perform a root-cause analysis
- C) Mitigate the impact, with a generic mitigation if the cause is unknown
- D) Fix what caused the incident and write the postmortem
- E) Run drills that exercise the vulnerability

### Answer

A, C, B, D, E

### Why

The workbook's order is assess impact, mitigate, root-cause, then "after the
incident is over, fix what caused the incident and write a postmortem", and
afterwards run drills. Mitigation comes before understanding: "To mitigate
an incident, you don't have to fully understand the details — you only need
to know the location of the root cause", and customers "do not care whether
or not you fully understand what caused an outage".

## sre-L1-03-incident-roles-q07

```yaml
id: sre-L1-03-incident-roles-q07
format: mcq
difficulty: 2
tags: [declaring-incidents, escalation, incident-criteria]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Forty-five minutes into a quiet debugging session, you find that the fix
needs the network team, and no customer has noticed anything yet. What do you
do next?

Constraints: your team adopted the book's three declaration criteria; the
network team has its own on-call.

### Options

- A) Page the network on-call through a bug and keep debugging in your own channel
- B) Declare an incident, open the channel, and page the network on-call into it
- C) Keep going alone until the one-hour mark, then declare if it is still unsolved
- D) Ask your manager to decide whether this is worth declaring an incident

### Answer

B

### Why

The book's criteria make an event an incident if any one holds: "Do you need
to involve a second team in fixing the problem? Is the outage visible to
customers? Is the issue unsolved even after an hour's concentrated
analysis?" Needing the network team meets the first, and "it is better to
declare an incident early and then find a simple fix and close out the
incident than to have to spin up the incident management framework hours
into a burgeoning problem."

### Tradeoffs

- A) breaks at the second team — the workbook's Google Home case ran on bug-tracker communication with no commander, and miscommunication between teams drew out the fix.
- B) fits — accept: a declared incident that may close in twenty minutes with a simple fix. A second team is one of the three criteria, so the structure starts now.
- C) wins when the problem stays single-team and invisible, where the hour criterion is the only one in play — here the second-team criterion is already met.
- D) breaks at delay — the criteria exist so the on-call can decide alone; a manager's answer arrives after the network team should already be in the channel.

## sre-L1-03-incident-roles-q08

```yaml
id: sre-L1-03-incident-roles-q08
format: debug-snippet
difficulty: 2
tags: [incident-structure, uncoordinated-response, comms-lead]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

The postmortem for last week's outage includes the timeline below, and a
reviewer asks what went wrong with the response itself, as distinct from the
bug. Which diagnosis fits?

Constraints: the incident was declared on time; four responders were in the
channel from 09:14.

### Code

```
09:10  page: CreateOrder 5xx at 60% in eu-west
09:14  Zara declares incident #412, opens #inc-412, names herself IC
09:14  Zara, Priya and Tom each start on a theory; 400 messages by 10:30
10:05  Rohit (support) asks what to tell customers; no reply
10:30  Il-Seong joins: "who owns what here?"; nobody answers
10:35  Il-Seong takes command, names Priya Ops lead and Tom Comms lead
10:41  first customer notice posted; rollback started 10:52
```

### Options

- A) The incident was declared too early, before the impact on customers had been confirmed by support
- B) Too many people were in the channel, so the message volume hid the fix and the customer question
- C) The commander set up no structure, so responders investigated on their own and customer comms stalled
- D) The page went to the wrong team; the developer on-call should have been paged first and taken command

### Answer

C

### Why

The workbook's GKE case study reads the same way: "the Incident Commander
didn't put a formal incident response structure in place ... a handful of
first responders pursued their own investigations without coordination", and
a formal structure arrived two hours in. Declaring is not enough; the
commander must delegate operations and communications so that the 10:05
support question has an owner and the theories have a coordinator.

### Why not

- A) The workbook says to declare early and often; the 09:14 declaration is the part that went right.
- B) Four responders is not many; the volume is a symptom of three uncoordinated investigations, not the cause.
- D) The on-call was paged correctly and confirmed impact at 09:10; the gap is what happened after the declaration.

## sre-L1-03-incident-roles-q09

```yaml
id: sre-L1-03-incident-roles-q09
format: cloze-config
difficulty: 2
tags: [incident-document, role-delegation, incident-commander]
source: https://sre.google/sre-book/incident-document/
last-verified: 2026-09-28
status: verified
```

### Stem

You are filling the command hierarchy in the live incident document ten
minutes after declaring; the roles below are the ones assigned so far. Fill
in the communications lead.

Constraints: Zara declared the incident and took command; Priya was given
the Ops lead role; nobody else has been asked to do anything yet.

### Config

```
Command Hierarchy (all responders)
  Current Incident Commander: zara
  Operations lead:            priya
  Planning lead:              zara
  Communications lead:        ____
  Next Incident Commander:    to be determined
```

### Answer

`zara` (accepted: `Zara`, `the incident commander`)

### Why

The workbook: "By default, the IC assumes all roles that have not been
delegated yet", and the book's example incident document shows exactly this,
with jennifer as commander, planning lead and communications lead while
docbrown holds operations. An undelegated role is not vacant; it is the
commander's, which is why a commander who never delegates ends up doing
everything.

## sre-L1-03-incident-roles-q10

```yaml
id: sre-L1-03-incident-roles-q10
format: what-breaks
difficulty: 2
tags: [command-post, incident-tooling, independence]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team runs the company's chat service and keeps its incident channel and
live incident document inside that same chat product. Which change do you
make to the incident procedure?

Constraints: the document must be editable by several people at once; a
second, independent chat and docs tool is available to the company.

### Scenario

The chat service goes down; the responders cannot open the incident channel
or the document that lists who is commander.

### Options

- A) Keep a local copy of the incident document synced to each responder's laptop nightly
- B) Run the incident over an email thread and treat the thread as the incident record
- C) Coordinate over a phone bridge only and write the document up afterwards
- D) Move the channel and document to a tool independent of the services the team runs

### Answer

D

### Why

The book's aside on incident documents: "depending on the software you are
trying to fix as part of your incident management system is unlikely to end
well". The command post and the live document are the two things every
responder needs at the moment the service is down, so they must not share
its fate; the workbook adds that the channel should be decided and practised
beforehand.

### Tradeoffs

- A) breaks at concurrent editing — responders on two sites overwrite each other's copies, and the book asks for a document "editable by several people concurrently".
- B) breaks at state — a thread cannot keep the most important information at the top, and the commander field is buried under replies within an hour.
- C) wins when every shared tool is down at once and the bridge is all that works — as a stopgap; here a second docs and chat tool is up, and the book keeps chat as "a log of communications about this event" for the postmortem.
- D) fits — accept: a second tool to keep accounts and habits in, exercised in drills so it is familiar. The command post survives the outage it is for.

## sre-L1-03-incident-roles-q11

```yaml
id: sre-L1-03-incident-roles-q11
format: mcq
difficulty: 2
tags: [drills, wheel-of-misfortune, role-rotation]
source: https://sre.google/sre-book/managing-incidents/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team has handled one incident in eight months, and the last one was run
by the same two people as always. How do you keep everyone's incident skills
current?

Constraints: 6 engineers; no cross-team changes are planned this quarter;
past postmortems are on file.

### Options

- A) Hire a dedicated incident commander who runs every incident for the team
- B) Role-play past postmortems regularly, rotating who takes each role
- C) Expand the incident runbook so the process can be followed from the page
- D) Run the next cross-team change through the incident framework as practice

### Answer

B

### Why

"Incident management proficiency atrophies quickly when it's not in constant
use." The book's remedies are to use the framework for other operational
changes and to role-play solved incidents, and its best practices add
"Change it around ... Take on a different role this time. Encourage every
team member to acquire familiarity with each role." With no changes to
practise on this quarter, the drill is the option left.

### Tradeoffs

- A) breaks at the third incident — one specialist is a single point of failure, and the book wants every member familiar with each role.
- B) fits — accept: recurring time from six engineers with no live incident to show for it. Rotating roles through past postmortems is the book's Wheel of Misfortune.
- C) wins when the gap is knowledge of the procedure — here the procedure exists and the gap is practice, which reading does not supply.
- D) wins when a change spanning teams or time zones is coming up, where the book applies the framework for practice — here none is planned this quarter.

## sre-L1-03-incident-roles-q12

```yaml
id: sre-L1-03-incident-roles-q12
format: mcq
difficulty: 2
tags: [long-incidents, commander-rotation, fatigue]
source: https://sre.google/workbook/incident-response/
last-verified: 2026-09-28
status: verified
```

### Stem

An NTP clock-drift incident has run for six hours overnight with the same
incident commander since the start, and the runbook steps are exhausted.
What do you change about staffing?

Constraints: 5 on-call engineers from dependent services are on the bridge;
the manager has not been in the channel.

### Options

- A) Keep the same commander for continuity until the incident is fully resolved
- B) Add more engineers to the bridge under the same commander to widen the search
- C) Rotate the commander and responders every few hours with explicit handoffs
- D) Hand command to the manager for the rest of the night and brief them in the morning

### Answer

C

### Why

PagerDuty's account in the workbook of a ten-hour NTP incident: "we rotated
on-call engineers and the IC every four hours. Doing so encouraged engineers
to get rest and brought new ideas into the response team", and the book's
best practices tell responders to solicit support when they feel overwhelmed
rather than push on.

### Tradeoffs

- A) wins when the incident is short enough to finish within one shift — here six hours in with the runbook exhausted, the same head is the one that has run out of ideas.
- B) breaks at the commander — more responders raise the load on the one person who has been awake all night holding the state.
- C) fits — accept: each rotation costs an explicit handoff with acknowledgment. Rested people and new ideas arrive on a schedule.
- D) breaks at the state — someone who was not in the channel holds none of the incident's history, and the book's handoff requires the incoming commander to be fully apprised.
