---
status: accepted
---

# Beta launch by 2027-01-17, with the second edition cut to two stories

Beta launch missed 2026-12-20. [ADR-0004](./0004-mvp-build-timebox.md) then
allows two outcomes: cut scope and launch by 2027-01-17, or kill. The owner chose
the launch on 2026-12-24. This ADR records the cut. Decided 2026-12-24.

Why it slipped: the web client was built by 2026-10-31. The accounts, domain and
production services a launch needs do not exist yet, and they are the owner's to
create. So this cut protects the owner's time, not build time.

## Decision

- **Beta launch is due by 2027-01-17.** The date is met when the first invites go
  out and a recruited learner can complete a daily session (`CONTEXT.md` "Beta
  launch"). There is no later date: a miss means kill.
- **Launch setup comes first.** No review or approval for 016 or 019 goes ahead of
  an open setup step.
- **One gate date, 2027-01-10** (launch minus 7, the same distance as before).
  016 and 019 each need the owner's recorded "pass" by then. The launch build is
  made that day without whatever has no pass.

| Feature | Launch | Why |
| --- | --- | --- |
| Web daily loop, streak, payer signals, instrumentation, redesigned core screens | Keep | Never cut (ADR-0021). Built; live checks are open |
| All 12 tracks | Keep | Authored and in the bundle, so cutting them saves nothing |
| Static site and beta sign-up | Keep | The waiting list needs it |
| 016 Track map and XP | Keep if it passes by 2027-01-10 | Plan approved. Cut second |
| 019 stories 1 and 3 (letter keys, "To fix" on Done) | Keep if they pass by 2027-01-10 | The two P1 stories that wait on no grill. Cut first |
| 019 stories 2, 4, 5, 6, 7 and 8 | Cut; after the checkpoint | Lower priority. Stories 4 and 7 also wait on grills |
| 015 Practice | Cut from launch; may ship during the beta | No spec yet. Outside the streak and the kill limit |
| 017 Session panel | Stays after the checkpoint | ADR-0023 |
| Mobile apps, widget, push, Google and Apple sign-in | Stay out | ADR-0021 |

- **Cut order, first to go:** 019, 016, Practice, motion polish beyond the core
  loop, every track except the 3 most complete. This replaces the order in
  ADR-0021 and ADR-0023.
- **019 never ships between beta launch and the checkpoint.** It changes Session
  and Done, the screens the cohort is measured on. What misses the gate waits for
  the checkpoint.

## Considered options

- Kill now. Rejected: the product is built and no learner has been asked yet.
- A later launch date. Rejected: ADR-0004 rules out a second slip.
- Keep all of 019 in the launch. Rejected: it adds approvals and gate reviews in
  the weeks the owner needs for setup, and two of its stories wait on grills.
- Cut 016 and 019 entirely. Not chosen, but it is the fallback, and it costs
  nothing already built: neither has code.

## Consequences

- The checkpoint is 2027-03-14 at the latest. A learner counts only if their day 0
  is on or before 2027-02-12. A decision ADR after a missed kill limit is due by
  2027-03-21.
- Recruiting starts on 2027-01-03 and needs the site, the sign-up form and the
  production API live. Starting late does not move the launch, but it shrinks the
  cohort, and fewer than 50 learners is a miss on its own (ADR-0008).
- 016 needs a content publish that carries difficulty and the lesson outline. The
  first production publish does not wait for it; 016 gets its own if needed.
