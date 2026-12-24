# Feature Specification: Daily Loop

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-27

**Status**: Approved 2026-09-27

**Input**: `specs/1-mvp/stage.md` candidate feature 001: "rendering the 8 formats,
FSRS scheduling, and the daily queue."

Terms (learner, skill, track, goal, daily session done, day 0) follow
[`CONTEXT.md`](../../../CONTEXT.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Complete today's daily session (Priority: P1)

A learner opens the app and sees today's daily session: 12 cards. Each card is
taken from the tracks the learner is working on. The learner answers each card
and sees the verdict straight away, then the explanation. After the last card,
a summary screen confirms the session is done for today.

**Why this priority**: this is the product. Every other MVP feature (streak,
push, widget, sync, the kill-limit metrics) counts or drives this loop.

**Independent Test**: install a build containing the bundled content and one
active track. Answer 12 cards, and confirm the summary appears and the session
reads as done for today.

**Acceptance Scenarios**:

1. **Given** a learner with at least one active track and no session yet today,
   **When** they open the app, **Then** today's daily session holds 12 cards,
   or fewer if the tracks don't have 12 eligible cards.
2. **Given** a card on screen, **When** the learner submits an answer, **Then**
   the verdict (pass or fail) appears with no perceptible delay. A failed card
   also shows the answer they chose and the correct answer.
3. **Given** a verdict is shown, **When** the learner looks below it, **Then**
   the explanation sections the card has appear in this order: Why, Why not,
   Handle, Deeper or Probe.
4. **Given** the learner answers the last card of the session, **When** the
   verdict is dismissed, **Then** a summary shows the elapsed time and the
   first-attempt accuracy, and the day is recorded as a daily session done.
5. **Given** today's session is done, **When** the learner opens the app again
   the same day, **Then** they see a "done for today" state with the time the
   next session opens, and no new cards.

---

### User Story 2 - Cards come back when they are about to be forgotten (Priority: P1)

Each answer updates when that card is next due. Cards answered wrongly come
back soon; cards answered correctly come back after longer and longer gaps.
Each daily session is built from due cards first, capped at 10 when new cards
are eligible (002 FR-011), and new cards fill the remaining slots.

**Why this priority**: without scheduling, this is a quiz app, not a
spaced-repetition app.

**Independent Test**: using a test clock, answer a session, advance the clock a
day at a time, and confirm that failed cards reappear before correctly answered
ones, and that correctly answered cards come back at growing intervals.

**Acceptance Scenarios**:

1. **Given** a card answered wrongly today, **When** tomorrow's session is
   built, **Then** that card is in it.
2. **Given** more than 12 cards are due, **When** the session is built,
   **Then** it holds the 10 most overdue cards plus 2 new cards (the 12 most
   overdue when fewer than 2 new cards are eligible, 002 FR-011), and the rest
   stay due for later days.
3. **Given** fewer than 12 cards are due, **When** the session is built,
   **Then** new cards fill the remaining slots. New cards come in lesson order
   within each track, and alternate between the active tracks.
4. **Given** a card answered correctly 3 times in a row on its due days,
   **When** its next due date is computed, **Then** each gap is longer than the
   one before.

---

### User Story 3 - Free-answer cards are graded fairly (Priority: P2)

Fill the blank and config cloze cards take a short typed answer. Small
differences in whitespace don't count as wrong, and if the learner still
believes a fail was a grading mistake, they can overrule it once per card.

Command recall cards, and output prediction cards without options, are
answered by recall: the learner recalls the answer, reveals it, and marks
themselves pass or fail. Typing a long command or multi-line output on a phone
would break the 5-minute session, and those answer keys can't be graded
reliably by machine.

**Why this priority**: 26% of the launch cards (1,140 of 4,417) have no
options to tap: 575 are typed and 565 are recall cards. Wrong fails on those
cards would feel unfair and quietly damage both trust and scheduling.

**Independent Test**: answer a typed card with the accepted answer plus extra
spaces and confirm it passes. Answer a different typed card wrongly, tap "I was
right", and confirm it is recorded as a pass. Reveal a recall card, mark it
fail, and confirm it is recorded as a self-graded fail.

**Acceptance Scenarios**:

1. **Given** a typed card whose accepted answer is `restartPolicy: Always`,
   **When** the learner types `restartPolicy:  Always ` (a doubled inner space
   and a trailing space), **Then** the verdict is pass.
2. **Given** a typed card with listed accepted variants, **When** the learner
   types any one of them, **Then** the verdict is pass.
3. **Given** a failed typed card, **When** the learner taps "I was right",
   **Then** the verdict flips to pass and scheduling treats it as a correct
   answer.
4. **Given** a recall card on screen, **When** the learner taps reveal,
   **Then** the answer and explanation sections appear with pass and fail
   buttons, and the button tapped is recorded as the verdict, marked
   self-graded.

---

### User Story 4 - An interrupted session picks up where it stopped (Priority: P2)

If the learner leaves mid-session (switches app, phone locks, app is killed),
reopening the app the same day resumes at the next unanswered card, with
earlier answers kept.

**Why this priority**: a 4-minute daily habit on a phone gets interrupted all
the time. Losing progress punishes the learner for real life.

**Independent Test**: answer 5 of 12 cards, force-quit the app, reopen it, and
confirm the session resumes at card 6 with the 5 verdicts intact.

**Acceptance Scenarios**:

1. **Given** a session with 5 of 12 cards answered, **When** the app is killed
   and reopened the same day, **Then** the session resumes at card 6.
2. **Given** a session left unfinished, **When** the learner day turns
   (04:00 local), **Then** the unfinished day does not count as a daily
   session done, and a new session is built for the new day. Cards answered
   before the day turned keep their scheduling updates.

---

### Edge Cases

- **Nothing to show.** If the active tracks have no due cards and no new cards
  left, the app shows a "nothing due today" state. That day is neither done nor
  missed for the loop. How streaks treat it is decided in 004.
- **Timezone change mid-day.** The learner's current local calendar day decides
  which session is "today". Travelling doesn't delete answers already given.
- **Cards not rendered at launch.** Cards in the 14 formats not rendered at
  launch are never scheduled or shown (stage.md, "Formats rendered at launch").
- **Retired or unverified content.** Only questions with status `verified`
  are eligible. A content update that retires a question removes it from future
  sessions and keeps its review history.
- **Goal filtering.** A card whose `intent` doesn't include the learner's goal
  for that track is never shown. A card without an `intent` field is eligible
  for every goal. 3,820 of 4,464 cards have no `intent`.
- **Double submit.** Tapping submit twice records one answer.
- **Very long code or config.** Code, config and output blocks scroll
  horizontally instead of wrapping, so line structure stays intact.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST build one daily session per learner per local
  calendar day, holding up to 12 cards: first the due cards, most overdue first,
  at most 10 when 2 or more new cards are eligible (002 FR-011), then new cards
  up to 12.
- **FR-002**: The system MUST introduce new cards in lesson order within each
  track, starting at that track's starting level for the learner's goal (see
  FR-012), and MUST alternate between active tracks when filling new-card slots.
- **FR-003**: The system MUST render and grade these 8 formats: `mcq`,
  `what-breaks`, `predict-output`, `fill-blank`, `debug-snippet`, `order-steps`,
  `cloze-config`, `command-recall`. A question in any other format is
  scheduled only through its `### Launch` rendition in one of these 8
  formats (content/SCHEMA.md "Launch rendition"), under the question's own id;
  without one it MUST be excluded from scheduling.
- **FR-004**: The system MUST grade option-based formats by the answer key,
  `order-steps` by exact sequence, and typed formats (`fill-blank`,
  `cloze-config`) by comparison with the answer and its listed accepted
  variants, ignoring differences in whitespace only. `command-recall` and
  `predict-output` without options MUST be graded by the learner after
  revealing the answer, and the review MUST be marked self-graded.
- **FR-005**: Learners MUST be able to overrule a failed typed answer once per
  card per session ("I was right"). An overruled answer counts as correct for
  scheduling and for accuracy.
- **FR-006**: The system MUST update each card's next due date from the answer
  using the FSRS algorithm: a fail is rated Again and a pass is rated Good.
- **FR-007**: After each answer the system MUST show the verdict, and for a
  fail the chosen and correct answers. It MUST then show the card's explanation
  sections in this order: Why, Why not, Handle, Deeper or Probe. Sections a card
  doesn't have are omitted. Verdict and explanation appear inline below the
  input, in the same scrolling content, on every client; no sheet or overlay
  (decided 2026-09-29).
- **FR-015**: Option and order inputs are two-step: the learner selects, may
  change the selection, then confirms with Check. Nothing is graded or stored
  before Check. On a keyboard, 1 to 4 select and Enter confirms (decided
  2026-09-29; replaces tap-commits).
- **FR-016**: Every button is a hairline-ring button with a mono label. The
  primary action of a screen uses the accent colour for ring and label; no
  filled buttons (decided 2026-09-29).
- **FR-008**: The system MUST persist every answer the moment it is given, so a
  killed app loses nothing, and MUST resume an unfinished session at its first
  unanswered card on the same day.
- **FR-009**: The system MUST record a daily session done when every card in
  that day's session has been answered before the learner day turns (04:00
  local).
- **FR-010**: The system MUST show a session summary with elapsed time and
  first-attempt accuracy, and a "done for today" state until the next local day.
- **FR-011**: The whole loop MUST work with no network connection once the
  learner's active tracks' content is on the device. Content is a versioned
  bundle per track, served by the API from the question bank and cached by the
  client (ADR-0013); until 012 ships, the mobile app carries the bundle as an
  asset. Answers are stored on the device (syncing them is feature 003).
- **FR-012**: New cards MUST start at a level set by the learner's goal for that
  track: Learn starts at L1, Refresh at L2, Polish at L3. The levels a goal
  skips are never introduced. After L4 comes BR.
- **FR-013**: Only questions with status `verified` whose `intent` includes the
  learner's goal for that track, or that have no `intent`, are eligible.
- **FR-014**: The loop MUST use the default Terminal Prestige look and the
  design memory's motion grammar. The verdict appears instantly; the
  completion payoff runs about 1.2 s and is skipped under reduced motion.

### Key Entities

- **Card**: one question from the bundled content, identified by its question
  id. It has a format, a difficulty, a lesson, a level and an optional intent.
- **Card state**: a learner's scheduling state for one card (due date,
  stability, difficulty, number of lapses). It exists only once the card has
  been introduced.
- **Review**: one answer. It records the card, the time, the verdict, whether
  it was overruled, whether it was self-graded, and the time taken. This is the record feature 003 syncs
  and feature 005 computes the metrics from.
- **Daily session**: one local calendar day's ordered list of up to 12 cards
  and their progress.
- **Active track**: a track the learner works on, with their goal for it.
  Chosen in feature 002; until 002 exists, a development default provides it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A 12-card session takes a median of 5 minutes or less across at
  least 5 test sessions by people other than the builder. This matches the
  3–5 minute promise in `docs/idea.md:14`.
- **SC-002**: Every one of the 4,417 launch-format cards renders without an
  error, and every auto-graded card's own answer key grades as a pass. This is
  checked automatically across the whole bundle.
- **SC-003**: The verdict appears within 100 ms of submitting, on a mid-range
  phone.
- **SC-004**: No answer is lost across 20 forced kills at random points in a
  session.
- **SC-005**: A scripted 60-day review log, replayed through `py-fsrs` (FSRS-6)
  with the same parameters, gives the same stability and difficulty for every
  review as the core does (within a relative 1e-6), and the same due date once
  ts-fsrs's rating-spacing rule is applied to py-fsrs's four candidate
  intervals (again ≤ hard, hard ≥ again + 1, good ≥ hard + 1,
  easy ≥ good + 1; research.md R3). The FSRS math is checked by an
  independent implementation; the spacing step is ts-fsrs's own.

## Non-goals

- Streak, freezes and push reminders (feature 004), sync and accounts (003),
  choosing tracks and goals (002), metrics (005).
- Points or XP. The mockups' `+45 pts` has no purpose without leaderboards;
  the summary shows time and accuracy only.
- "Reattempt" on a finished session. Replaying graded cards the same day would
  either corrupt scheduling or need a separate unscheduled mode.
- Extra sessions after the daily one is done.
- The confidence prompt on `trap` cards (424 cards); they are graded like any
  other card for now.
- The plain skin and the skin toggle (owned by `011-shared-layer`), and
  keyboard answering (owned by `012-web-client`, ADR-0011).
- The 14 formats not rendered at launch.
- Seeding FSRS initial difficulty from the content `difficulty` field.
  `content/SCHEMA.md:160` describes it, but `ts-fsrs` has no supported way to
  do it; FSRS learns difficulty from the first answer.

## Assumptions

- **Session size of 12.** Assumed: it comes from the design decisions in
  `16fc8d5:docs/quiz-ui-inspiration.md:122` and is not yet measured against the 5-minute
  target. SC-001 checks it.
- **No in-session relearning.** Assumed: a failed card is not shown again in
  the same session, only on a later day. This keeps a session a fixed 12 cards;
  FSRS's short relearning steps are traded away for predictable length.
- **Pass = Good, fail = Again, with no Hard or Easy ratings.** Assumed: it keeps
  one tap per card and loses some scheduling precision.
- **Honest self-grading.** Assumed: learners grade recall cards honestly, as
  is the norm in Anki. Reviews are marked self-graded so 005 can analyse them
  separately.
- **Bundled content only.** Assumed: new content ships with app updates, since
  the content freeze in ADR-0003 makes over-the-air content unnecessary for the
  MVP.
- **No git branches.** Assumed: a single developer working on `main`, with one
  commit per finished task.

## Claims

| Claim | Status |
| --- | --- |
| 4,464 questions, all `status: verified` | Verified 2026-09-27: 4,817 `status: verified` lines = 353 lessons + 4,464 questions |
| 4,417 cards in the 8 launch formats (4,088 native, 329 `### Launch` renditions of linux items) | Verified 2026-09-29 two ways: `build_content.py` card count equals its raw yaml-and-heading count |
| 3,024 tap-to-answer, 253 `order-steps`, 575 typed (`fill-blank` 407, `cloze-config` 168), 565 recall (`command-recall` 145, `predict-output` without options 420) | Verified 2026-09-29, `input` counts in `apps/mobile/assets/content.json` |
| 644 cards carry `intent`; 3,820 do not | Verified 2026-09-27, `grep '^intent: '` summed |
| 424 `trap: true` cards | Verified 2026-09-27, `grep -c` |
| Explanation order Why, Why not, Handle, Deeper | Verified: `content/SCHEMA.md:241-242` |
| BR `### Probe` is shown after answering and not graded | Verified: `content/SCHEMA.md:220-225` |
| `ts-fsrs` sets initial difficulty from the grade alone, with no seed input | Verified: `ts-fsrs@5.4.2` `index.d.ts:251`, `index.mjs:957` ([research R2](./research.md)) |
| Session length of 12 in the design | Verified: `16fc8d5:docs/quiz-ui-inspiration.md:122` |
