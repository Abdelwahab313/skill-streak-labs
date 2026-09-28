---
lesson: sre-L2-05-blameless-postmortems
title: Blameless postmortems
skill: sre
track: postmortems-toil
level: L2
status: verified
version-pin: "none; practice facts cite sre.google (SRE book, workbook)"
question-count: 12
updated: 2026-09-28
---

## sre-L2-05-blameless-postmortems-q01

```yaml
id: sre-L2-05-blameless-postmortems-q01
format: debug-snippet
difficulty: 2
tags: [blameless, root-cause, systemic-causes]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

You are reviewing the draft postmortem for last week's outage, in which a
rerun of a decommission workflow wiped every cache node instead of one
rack. What is wrong with the section below?

Constraints: the workflow's API treats an empty machine list as "no
filter"; the rerun was a documented troubleshooting step.

### Code

```
Root cause and trigger

  dana@ ignored the fact that the decommission had already run once
  and started it again by hand. Through carelessness this triggered
  the diskerase of all 212 cache nodes. This is not the first time
  on-call has failed to check state before acting.
```

### Options

- A) It should name only the trigger (the rerun) and leave the root cause to the automation team's separate document
- B) It blames one person for an action any teammate could have taken, and never names the missing safety check
- C) It should list how long the on-call took to notice, since response time is part of the root cause here
- D) It should assign the section to the automation team, who own the API that misread the empty list

### Answer

B

### Why

The workbook's bad example has the same shape ("dylanfour@ completely
ignored the fact that the turnup had already executed once ... Due to
careless ignorance") and its verdict is that naming an individual "leads
team members to become risk-averse because they're afraid of being publicly
shamed" and to "cover up facts critical to understanding". The good version
puts the cause where a fix can go: "A longstanding input validation bug ...
combined with a missing safety check", with the manual rerun as the
trigger.

### Why not

- A) Root cause and trigger belong together in one document; the rerun is the trigger, and the empty-list behaviour is the cause it exposed.
- C) Detection and response times belong in the timeline and impact sections; putting them under root cause turns the on-call into the cause.
- D) Ownership of the fix is an action-item field; the root cause section states what failed, whoever owns it.

## sre-L2-05-blameless-postmortems-q02

```yaml
id: sre-L2-05-blameless-postmortems-q02
format: cloze-config
difficulty: 2
tags: [action-items, action-item-type, detection]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

You are filling in the action-item table of the cache-wipe postmortem using
the workbook's action types, and one row is missing its type. Fill it in.

Constraints: the types in use are `prevent`, `mitigate`, `detect`, `repair`
and `investigate`; machines were taken from the caches at 16:38 and the
first page arrived at 17:10.

### Config

```
action_items:
  - text: "Traffic admin server asks the safety-check service to approve destructive work"
    type: prevent
    priority: P0
    owner: logan@
    bug: BUG1238
  - text: "Add an alert when more than 5% of our machines have been taken away from us"
    type: ____
    priority: P1
    owner: riley@
    bug: BUG1244
```

### Answer

`detect`

### Why

The workbook's good postmortem files the same item under Monitoring/alerting
with type detect, and its rationale is the 32-minute gap in this scenario:
"Machines were taken from satellites at 16:38 while the world started
paging only at around 17:10." An alert changes how soon the team learns of
the failure, not whether it can happen (prevent) or how far it spreads
(mitigate), so its type is detection.

## sre-L2-05-blameless-postmortems-q03

```yaml
id: sre-L2-05-blameless-postmortems-q03
format: mcq
difficulty: 2
tags: [postmortem-triggers, rollback, criteria]
source: https://sre.google/sre-book/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

Tuesday's release raised checkout errors for three minutes before the
on-call rolled it back, well inside the error budget, and the release
engineer asks whether a postmortem is really needed. What do you do?

Constraints: your team adopted the SRE book's list of postmortem triggers;
no user complained; the rollback was manual.

### Options

- A) Write one, because an on-call rollback is one of the adopted triggers
- B) Skip it, because the impact stayed under the user-visible threshold
- C) Write one only if the same release class fails again this quarter
- D) Leave it to the on-call's judgement, since they saw the impact first-hand

### Answer

A

### Why

The book's common triggers include "On-call engineer intervention (release
rollback, rerouting of traffic, etc.)" next to user-visible downtime and
data loss, and it says "it is important to define postmortem criteria
before an incident occurs so that everyone knows when a postmortem is
necessary". A three-minute blip that needed a human to roll back is a
learning opportunity about the release process, whatever the budget says.

### Tradeoffs

- A) fits — accept: an afternoon of writing for a small incident. The criteria were set in advance and this one is met.
- B) wins when the team's criteria list only user-visible thresholds — here they include intervention, and a rollback is the named example.
- C) breaks at the recurrence — by then the details of the first event are gone, the workbook's argument for prompt postmortems.
- D) breaks at consistency — criteria defined per incident are no criteria, and the on-call who rolled back is the person least placed to judge their own event.

## sre-L2-05-blameless-postmortems-q04

```yaml
id: sre-L2-05-blameless-postmortems-q04
format: mcq
difficulty: 2
tags: [promptness, impact-estimates, publication]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

The postmortem for a 40-minute checkout outage has been in draft for three
weeks because finance has not produced the exact revenue loss. What do you
do?

Constraints: engineering has order counts for the window; finance's
analysis is a month away; the same release path is in use daily.

### Options

- A) Hold the draft until finance signs off on the exact revenue figure
- B) Publish without any impact numbers and add them when finance is done
- C) Publish this week with an estimate from order counts, with error bars
- D) Split off the revenue analysis and publish it as the postmortem's second part next month

### Answer

C

### Why

The workbook's bad example was "published four months after the incident",
during which the incident recurred; its good example was circulated "less
than a week after the incident was closed". On impact it is explicit: "Even
if there is no concrete data, a well-informed estimate is better than no
data at all", and the good postmortem reports revenue loss as ranges "with
wide error bars".

### Tradeoffs

- A) breaks at memory and recurrence — a month more of delay while the daily release path stays as it was, and details fade from the authors' minds.
- B) breaks at the impact section — "if you don't know how to measure it, then you can't know it's fixed", and readers cannot weigh the action items.
- C) fits — accept: a number that finance may later revise, marked as an estimate. Lessons and action items ship while they are fresh.
- D) wins when the revenue analysis is a separate long-running workstream that the team wants tracked — as an appendix linked later, not a reason to hold the lessons.

## sre-L2-05-blameless-postmortems-q05

```yaml
id: sre-L2-05-blameless-postmortems-q05
format: what-breaks
difficulty: 3
tags: [blameless-language, review-meeting, psychological-safety]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

In the review meeting a VP says, "I know we're supposed to be blameless,
but this is a safe space: someone must have known this was a bad idea, so
why didn't you listen to them?" You are the postmortem owner. What do you
say?

Constraints: eight engineers from two teams are in the room; the incident
involved a config push that reviewers had approved.

### Scenario

The room goes quiet and the two engineers who approved the push look at the
table.

### Options

- A) Answer the question factually with the names of the reviewers, since the VP asked
- B) Ask to take the question offline with the VP after the meeting has ended
- C) Answer that the reviewers followed the documented process and that the question is out of scope
- D) Reframe it: assume good faith, and ask what warning signs existed and why they were dismissed

### Answer

D

### Why

The workbook stages this exact exchange and models the reply: "I'm sure
everyone had the best intent, so to keep it blameless, maybe we ask
generically if there were any warning signs we could have heeded, and why
we might have dismissed them." Blameful language, especially from
leadership, "stifles collaboration" and teaches people to hide the facts
the next postmortem needs.

### Tradeoffs

- A) breaks at the next incident — two reviewers named in front of eight colleagues learn that approving anything is a risk, and facts start being withheld.
- B) wins when the VP's question is about the process rather than the people — here it is aimed at the room, and the silence has to be answered in the room.
- C) breaks at the learning — "they followed the process" closes the question without asking what the process missed, and reads as defensive.
- D) fits — accept: correcting a VP in front of the team. The question becomes one the postmortem can answer with an action item.

## sre-L2-05-blameless-postmortems-q06

```yaml
id: sre-L2-05-blameless-postmortems-q06
format: mcq
difficulty: 2
tags: [sharing, postmortem-repository, audience]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team's postmortems are shared only with the team's own mailing list,
and last month another team hit the same rate-limit failure your team had
written up in March. Where do you publish postmortems from now on?

Constraints: 300 engineers; the documents contain no end-user data; some
contain capacity figures the company treats as sensitive.

### Options

- A) All of engineering by default, values redacted, in a searchable repository
- B) The teams that share a dependency with the affected service, by mailing list
- C) Anyone who asks, with the team lead approving each request for access
- D) A five-minute summary at the monthly engineering all-hands, with slides

### Answer

A

### Why

"We recommend proactively sharing your postmortem as widely as possible —
perhaps even with your customers. The value of a postmortem is proportional
to the learning it creates." The workbook's good example was "shared with:
all_engineering_employees" with sensitive capacity values redacted, and the
book keeps a repository of past incidents so that "transparent sharing
makes it easier for others to find and learn from the postmortem".

### Tradeoffs

- A) fits — accept: a redaction pass for capacity figures and a repository to maintain. Any engineer can find March's rate-limit failure before repeating it.
- B) breaks at the dependency map — the team that repeated the failure shared no dependency, only the same client library.
- C) breaks at discovery — nobody asks for a document they do not know exists, which is how the March postmortem went unread.
- D) wins when the all-hands is recorded and searchable — as an announcement of the document, not a substitute for it; a summary omits the action items that prevent the repeat.

## sre-L2-05-blameless-postmortems-q07

```yaml
id: sre-L2-05-blameless-postmortems-q07
format: order-steps
difficulty: 2
tags: [postmortem-workflow, review, action-item-tracking]
source: https://sre.google/sre-book/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is writing down its postmortem process for the first time; order
the stages from incident close to a postmortem that changes something.

Constraints: the team has a shared document tool and a bug tracker; senior
engineers from a sister team are available as reviewers.

### Steps

- A) Incident participants draft the postmortem together in a shared document
- B) Senior engineers review the draft for complete impact data, root-cause depth and an appropriate action plan
- C) A review session closes the open comments and finalizes the document
- D) The postmortem is published to the wider organization and added to the repository
- E) The action items in the published postmortem are filed as bugs and tracked to closure

### Answer

A, B, C, D, E

### Why

The book's workflow: "teams share the first postmortem draft internally and
solicit a group of senior engineers to assess the draft for completeness",
then "regular review sessions ... to close out any ongoing discussions and
comments, to capture ideas, and to finalize the state", after which "the
postmortem is added to a team or organization repository". The workbook
adds the last step: without tracking, "action items from postmortems are
often forgotten, resulting in outages".

## sre-L2-05-blameless-postmortems-q08

```yaml
id: sre-L2-05-blameless-postmortems-q08
format: mcq
difficulty: 3
tags: [action-items, fix-systems-not-people, prevention]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

The draft action items for the cache-wipe postmortem include "Train
engineers not to rerun decommission workflows". Which action item do you
replace it with?

Constraints: the workflow runs about 40 times a day across teams; the API
treated an empty machine list as "no filter"; two-person approval is
available in the tooling.

### Options

- A) Keep the training and add a warning banner to the workflow's start page
- B) Make the API reject an empty machine list and cap any run to one rack
- C) Require two-person approval on every run of the workflow
- D) Rename the command so its destructive scope is obvious to operators

### Answer

B

### Why

The workbook's critique of "Train humans not to run unsafe commands": "In
general, trying to change human behavior is less reliable than changing
automated systems and processes", with Dan Milstein's line, "Let's plan for
a future where we're all as stupid as we are today." The good postmortem's
items are system changes: "MDB should reject operations that do not provide
values for an expected-present constraint" and a safety check against
operating on too many nodes.

### Tradeoffs

- A) breaks at the new hire and the tired on-call — a banner seen 40 times a day is not read the 41st time, and training fades in the heat of the moment.
- B) fits — accept: engineering time in the API and a cap that blocks the rare legitimate multi-rack operation until it is raised. A rerun cannot erase more than it names.
- C) wins when the operation is rare enough for a second pair of eyes each time — here 40 runs a day make approval a rubber stamp within a week.
- D) breaks at the mechanism — the name changes nothing about an empty list meaning "everything", so a careful operator still erases the fleet.

## sre-L2-05-blameless-postmortems-q09

```yaml
id: sre-L2-05-blameless-postmortems-q09
format: what-breaks
difficulty: 3
tags: [action-item-closure, incentives, repeat-incidents]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

Your organization has 60 open postmortem action items older than six
months, several with no owner or tracking bug, and last week an outage
repeated one from a year ago. What do you change?

Constraints: engineers are recognized for writing postmortems; nothing
tracks whether the items close; 12 teams.

### Scenario

The repeated outage's postmortem lists the same fix as the year-old one,
still open.

### Options

- A) Cap each postmortem at three action items so that lists stay achievable
- B) Auto-close any action item still open after 90 days to keep the list honest and short
- C) Give every item an owner and a bug, review closure weekly, reward closeout
- D) Hold a FixIt week twice a year in which teams burn down the open items together

### Answer

C

### Why

"If you reward engineers for writing postmortems, but not for closing the
associated action items, you risk an unvirtuous cycle of unclosed
postmortems." The workbook's checks on a good action item are ownership,
prioritization and a tracking bug ("Action items without clear owners are
less likely to be resolved"), and it monitors closure so that items "don't
slip through the cracks, leading to increasingly unstable services".

### Tradeoffs

- A) wins when lists are padded with nice-to-haves — here the item that would have prevented the repeat was on the list; the problem was that nobody owned it.
- B) breaks at the repeat — the year-old fix would have been auto-closed at 90 days, and "to our users, a postmortem without subsequent action is indistinguishable from no postmortem".
- C) fits — accept: a weekly review across 12 teams and a change to how recognition is given. Every item has someone accountable and a place it is watched.
- D) wins when items are owned and tracked but starved of time — the workbook runs FixIt weeks for that; here the items have no owners to burn them down.

## sre-L2-05-blameless-postmortems-q10

```yaml
id: sre-L2-05-blameless-postmortems-q10
format: mcq
difficulty: 2
tags: [postmortem-ownership, single-owner, collaborators]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

The cache-wipe postmortem lists four owners from three teams, and two weeks
on nobody has answered the reviewers' comments. How do you fix ownership?

Constraints: the incident spanned traffic, datacenter automation and
network teams; each team has action items in the document.

### Options

- A) Make the most senior of the four the owner and the others reviewers
- B) Rotate ownership weekly among the four so that each gets a turn to push it
- C) Let each team's lead own their own section and their own action items
- D) Name one owner as the point of contact, with the others as collaborators

### Answer

D

### Why

"Ideally, an owner is a single point of contact who is responsible for the
postmortem, follow-up, and completion ... It's better to have a single
owner and multiple collaborators." Four owners is nobody's job, which is
why the comments sit unanswered; one owner drives the document while
collaborators from each team contribute their sections and own their items.

### Tradeoffs

- A) wins when seniority happens to coincide with involvement — here the owner should be whoever can drive the follow-up, and reviewers are a separate role.
- B) breaks at continuity — each handover restarts the comment thread, and no one is accountable for completion.
- C) wins when each team's action items are tracked in their own bugs — that is what collaborators do; the document itself still needs one point of contact.
- D) fits — accept: one person carries the follow-up for three teams' work. Reviewers know whom to ask, and completion has a name on it.

## sre-L2-05-blameless-postmortems-q11

```yaml
id: sre-L2-05-blameless-postmortems-q11
format: mcq
difficulty: 3
tags: [outage-classes, quarterly-planning, error-budget-policy]
source: https://sre.google/workbook/error-budget-policy/
last-verified: 2026-09-28
status: verified
```

### Stem

Three separate config-push incidents this quarter each spent about 8% of
the checkout budget, 25% between them, and all three postmortems are
closed. What does your policy require now?

Constraints: your team adopted the workbook's example error budget policy
verbatim; no single incident exceeded 20%.

### Options

- A) A P0 item on next quarter's plan to address config-push outages as a class
- B) A postmortem with a P0 action item for each of the three incidents, reopened
- C) A halt on releases until the budget for the quarter has recovered
- D) Nothing beyond the three postmortems, since each was under the threshold

### Answer

A

### Why

The example policy has two outage clauses: a single incident over 20% of
the four-week budget needs a postmortem with a P0 action item, and "if a
single class of outage consumes more than 20% of error budget over a
quarter, the team must have a P0 item on their quarterly planning document
to address the issues in the following quarter". Three 8% incidents trip
the second clause, which is the one that turns a pattern into planned work.

### Tradeoffs

- A) fits — accept: a P0 on the plan that displaces feature work next quarter. The class is addressed once rather than three times.
- B) wins when an incident alone exceeds 20% — here none did, and the postmortems are already closed.
- C) wins when the four-week budget is exceeded — here 25% of a quarter's budget over three incidents leaves the service within SLO.
- D) breaks at the class clause — the policy sums by class over a quarter for exactly this pattern of repeated small incidents.

## sre-L2-05-blameless-postmortems-q12

```yaml
id: sre-L2-05-blameless-postmortems-q12
format: debug-snippet
difficulty: 3
tags: [action-items, measurability, ownership]
source: https://sre.google/workbook/postmortem-culture/
last-verified: 2026-09-28
status: verified
```

### Stem

A reviewer marks the action-item table below "not actionable" and hands it
back. Which diagnosis do you write in the review comment?

Constraints: the outage erased 212 cache nodes; the workbook's action-item
checks apply.

### Code

```
Action item                              Type      Priority  Owner    Bug
Make the decommission automation better  mitigate  P2        logan@   -
Improve paging and alerting              detect    P2        -        -
Train humans not to run unsafe commands  prevent   P2        -        -
```

### Options

- A) Three items is too few for an outage of this size; the table needs at least one per affected team
- B) The items are vague, share one priority, mostly lack owners and bugs; the preventive one targets people
- C) The types are wrong: an alerting change is prevention and training is mitigation, so the table misleads readers
- D) The table needs due dates, without which the reviewers cannot tell which item comes first or when

### Answer

B

### Why

The workbook reviews the same table: "The action items are mostly
mitigative", the preventive one "suggests we 'make humans less
error-prone'", "all of the action items have been tagged with an equal
priority", the first two "use ambiguous phrases like 'Improve' and 'Make
better'", and "only one action item was assigned a tracking bug". Its good
version has a verifiable end state, an owner, a priority and a bug on every
row, such as "Add an alert when more than X% of our machines have been
taken away from us".

### Why not

- A) The good postmortem's table is longer, but count is not the check; three measurable, owned, prioritized items would pass.
- C) The types are right for what each item says; an alert detects, and training aims at prevention, which is the problem with it.
- D) Priority is how the workbook orders work; due dates are a tracking detail that follows from having a bug and an owner.
