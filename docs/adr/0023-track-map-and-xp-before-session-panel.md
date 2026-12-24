---
status: accepted
---

# Track map and XP aim for launch; the Session panel waits for the checkpoint

On 2026-11-06 the owner asked for browsable tracks, scoring and questions in
a panel beside the content, borrowing layout patterns from course-path
learning sites. The grill split this into two build units and amends the cut
order of ADR-0021.

- **016 Track map and XP aims for launch, and is cut first.** `/tracks` and
  `/tracks/:slug` list levels, domains and lessons with progress (met cards)
  and track XP, reached from a Profile row. XP is also shown on Done, on
  Profile and on the verdict of an answer. XP weighs a correct answer by the card's authored difficulty (1-5),
  gives 1 for a wrong answer, never drops, and goes to the card's home track.
  016 must pass the UI gate by 2026-12-13; if it slips, it is the first item
  cut and may ship during the beta. New cut order: 016, Practice, motion
  polish, tracks. Web only; the rules live in the shared core.
- **017 Session panel ships after the checkpoint (2027-02-14).** The panel
  overlays map pages with today's daily session only, never other cards. It
  needs the session screen's layout reworked to fit a narrow frame, which is
  a change to the core loop the measured cohort would see mid-beta.
- **`/` stays the full-page daily session.** No lesson page at launch; lesson
  rows do not open. Lesson prose, lesson-scoped questions and the browser
  add-on get their own grills.

## Considered options

- Panel at launch. Rejected: reworks the reviewed 014 session layout weeks
  before a fixed date, and pushes Practice down the cut order.
- Progress counts as the only score (no XP). Rejected by the owner, who wants
  a visible reward figure per track and in total.
- Map as the home page. Rejected: changes a never-cut core screen before
  launch.
