# Feature Specification: Second edition on the web

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-12-24

**Status**: Approved by the owner 2026-12-24, with the four questions answered as recommended
("Questions answered by the owner" below). User Story 4 stays blocked until the grill on 30 is
answered.

**Input**: `mockups/second-edition-2026-12/` (`mechanics-changes.md`, `README.md`, `guide/`,
`copy.json`, `tokens.json`, `kit/`); the approved
[016 spec](../016-track-map/spec.md) and its draft plan; the
[014 spec](../014-redesign/spec.md); `docs/design/`;
[ADR-0021](../../../docs/adr/0021-web-is-the-beta-launch-client.md);
[ADR-0023](../../../docs/adr/0023-track-map-and-xp-before-session-panel.md).

Terms follow [`CONTEXT.md`](../../../CONTEXT.md). "Change N" means row N of
`mockups/second-edition-2026-12/mechanics-changes.md`. Other names used here:

- **Track list**: the column on the left of a wide window (change 29). A layout name.
- **Seal**: a milestone mark (change 39). The entry approved for the glossary is in question 1.
- **To fix**: the list on Done of cards missed today.

Load-bearing claims are verified, measured, sourced or assumed in "Claims". Verifications are from
2026-12-24 on `main@9637f5b`.

## Summary and why

The web client is one 680 px column on any screen. The second edition uses the spare width of a
desktop window, makes code easier to refer to, and gives Done an honest account of the day.

019 covers changes 29, 32, 34, 36, 39, 40 and 41, less the parts listed under "Left out of these
changes". Changes 33 (XP on the verdict) and 42 (progress line) are in 016. Changes
30, 31, 35, 37 and 38 are open decisions. They appear here only as things 019 waits for.

**What this can and cannot do for the stage.** No learner has asked for any of this; every benefit
below is assumed. The kill limit measures D30 active and week-1 completion, and 019 is not needed
to measure either.

## What waits, and on what

| Part | Waits for | Until then |
| --- | --- | --- |
| All of User Story 4: the track list, its links, the "due today" count, and the drawer under 900 px (29, 40) | Grill on 30 | Not built. One column at every width, as today |
| What `/` shows (29, 36) | Grill on 35 | `/` stays the full-page daily session |
| User Story 7, the learner's own last runs on Done (36) | Grill on 38 | Done has no such list and leaves no gap for it |
| Standing row in Profile, Standing link in the track list (40) | Grill on 38 | Neither exists |
| Seals on a Standing page (39) | Grill on 38 | Seals show on Done only |
| Practice offer on Done, Practice link in the track list (36, 40) | 015 shipping | Neither exists |
| XP per track on Done (36) | 016 shipping | Not shown |
| Met counts in the track list (29) | 016 shipping | No count |

**User Story 4 MUST NOT enter `plan.md` or `tasks.md` until the grill on 30 is answered and its
criteria are updated to match.** Without links, its track list is a column of text that looks
clickable and is not.

## Left out of these changes

The owner approved leaving these out.

| Proposed in | Left out | Why |
| --- | --- | --- |
| 29 | The 320 px side column on the right | Question 2 |
| 32 | Marked code lines | They need a new bank field, and a mark shown before Check can point at the answer. The boards' own example marks line 9, which is the answer |
| 32 | Old and new line numbers in a diff | At 360 px they leave 29 characters of code visible, against 40 without. No diff card cites a line |
| 36 | The back-up notice on Done | A signed-out learner already goes to the sign-in screen once a day after finishing, so the notice would ask twice. That screen stays: a learner who clears storage becomes a new learner and hurts the D30 figure |
| 39 | A seal for a level met | A publish that adds cards, or a goal change, can un-meet a level |
| 41 | A stack tag | A stack describes a Practice item, so it belongs to 015 |

## Decisions by the author (each reversible)

1. **The prompt column keeps 680 px unless the learner chooses otherwise.** The track list never
   starts open where it would squeeze the column. A learner may still open it there by hand.
2. **Code is numbered only when the card's words cite one of its lines.** No bank field says which
   cards need numbers. Numbering every block would cost width on a phone for no gain.
3. **To fix shows at most three cards.** A learner who missed nine should not meet a wall of
   failures.
4. **A Practice offer yields to the door card.** On a day the door card shows, Done has no Practice
   offer. The door card is a payer signal, and those are never cut.
5. **"Signed-in screen" in change 29 is read as "screen that needs an active track".** Sign-in is
   optional, so most learners would otherwise never see the layout.
6. **Letter keys ship without an off switch, as the number keys did.** WCAG 2.1.4 (Level A) asks
   for one on single-character shortcuts of any kind, so today's number keys already miss it. A
   stray letter changes an unchecked pick and submits nothing. The gap is recorded here and should
   be closed for all keys together before selling to teams.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Answer with the letter on the badge (Priority: P1)

Change 34. A learner reads option B, presses `B`, then Enter.

**Why this priority**: the badge shows a letter and the letter does nothing today. Small, and used
on most cards.

**Serves**: week-1 completion, by making a session quicker (assumed).

**Would a learner notice if it were cut?** Keyboard users would.

**Independent Test**: complete a 12-card fixture session using only letters, digits and Enter.

**Acceptance criteria**:

- **AC-01**: When an options card is unchecked and the learner presses the letter on an option's
  badge, in either case, the system selects that option, exactly as its number key does.
- **AC-02**: When the learner presses a letter no option shows, nothing changes.
- **AC-03**: When the card is checked, letter keys do nothing.
- **AC-04**: When focus is in a text field, or Ctrl, Alt or Cmd is held, letter keys keep their
  normal meaning.
- **AC-05**: When the card is an order card, letter keys do nothing. Its steps show numbers.
- **AC-06**: When the learner uses number keys, Enter or Backspace, they work as before.

---

### User Story 2 - Find the line the card is talking about (Priority: P2)

Change 32, line numbers. An option says "Line 4 reads field 3". The code beside it is numbered, so
the learner does not count.

**Why this priority**: it removes a real nuisance, but on about 41 of 4,417 launch cards, nearly
all of them Linux.

**Serves**: week-1 completion, by removing a needless difficulty (assumed).

**Would a learner notice if it were cut?** Linux learners would, now and then. Most others never
would.

**Independent Test**: render five cards: one whose options cite a line; one whose explanation alone
does; one that cites none; one whose only match is program output; and
`rust-L2-03-error-propagation-q09`, which cites another file.

**Acceptance criteria**:

- **AC-07**: When a card's prompt, options, steps or explanation cites lines by number ("line 4",
  "lines 3–4") and a code block of the card has all the lines cited, that block shows line numbers.
  They start at 1 and count blank lines. A diff is never numbered (AC-47).
- **AC-08**: When a citation names lines the card's code does not have, it causes no numbering. For
  example, "lines 2718–2728" of a library file, beside four lines of code.
- **AC-09**: When the only citation is inside a code block, such as the output
  `bash: line 12: echo: write error`, the code is not numbered.
- **AC-10**: When no citation counts under AC-07, the code looks as it does today.
- **AC-11**: When only the explanation cites a line, the numbers show before Check too, and nothing
  moves when the verdict appears.
- **AC-12**: When numbered code is opened wide, it shows the same numbers.
- **AC-13**: When the learner selects and copies numbered code, the copied text has no numbers.
- **AC-14**: When numbered code holds a blank, the blank still fills in place as the learner types.

---

### User Story 3 - Done says what comes back (Priority: P1)

Change 36. A learner finishes with ten right of twelve. Done shows XP by track, then "2 to fix"
with each card and when it is due.

**Why this priority**: Done is seen every day. Naming what returns explains why tomorrow matters.

**Serves**: week-1 completion and D30 active (assumed).

**Would a learner notice if it were cut?** Yes, on any day with a miss.

**Independent Test**: finish fixture sessions with 0, 1, 3 and 5 misses, over one and two tracks, at
360 and 1280 px.

**Acceptance criteria**:

- **AC-15**: When today's session has misses, Done shows "{n} to fix", where n is every miss.
  - A miss is an answer whose final verdict is wrong. "I didn't" counts; an answer counted as right
    does not.
- **AC-16**: When the list renders, each row shows:
  - the card's title, or its prompt when it has no title, cut to two lines;
  - on the line under it, the track and when the card is due. Nothing sits to the right of either.
- **AC-17**: When a due time is shown, it names the learner day the card falls due on: "Due
  tomorrow", a weekday within the next seven days, otherwise a date.
- **AC-18**: When there are more than three misses, the three due soonest show, followed by a line
  with the number left. Ties keep session order.
- **AC-19**: When there are no misses, the section is absent.
- **AC-20**: When the learner clicks a row, nothing opens. Rows are not links or buttons.
- **AC-21**: When Done is reopened the same learner day, the list is the same, except under AC-22.
- **AC-22**: When a missed card is no longer published, or the learner has removed its track, it is
  left out of the list and the count. Such a card will not come back, so a due time would be false.
- **AC-23** (needs 016): When today's answers earned XP in two or more tracks, Done shows, per
  track, today's XP and the track's XP in all. The tracks' figures for today add up to 016's
  "+N XP today".
- **AC-24** (needs 016): When the window is under 900 px, each of those tracks takes one caption
  line, such as "Kubernetes +12, 1,907 in all".
- **AC-25** (needs 016): When only one track earned XP today, Done shows 016's line and no
  per-track figures, so no number appears twice.
- **AC-26**: When Done renders, its parts keep this order at every width:
  1. streak and week, then any seal earned today (User Story 6), then today's freeze notice if
     there is one;
  2. result: right out of total and time, XP, then when the next cards open;
  3. to fix;
  4. work-email row;
  5. door card;
  6. the next seal, from 900 px (User Story 6).
- **AC-27**: When the door card is due (006 FR-002), it shows on the same days and in the same
  states as before 019. Its place on the page is the one in AC-26 (question 3).
- **AC-28**: When a part of Done is absent, for any reason in this spec, no heading, empty space or
  placeholder stands in for it.

---

### User Story 4 - Use the width of a desktop window (Priority: P2, waits for the grill on 30)

Changes 29 and 40. On a laptop the learner sees their tracks beside the card. They press `[` to
fold the list away and keep reading.

**Why this priority**: it is the most visible part, but the daily loop works without it. It also
reworks the session layout, the reason ADR-0023 held the Session panel back (question 4).

**Serves**: D30 active, by showing the learner what they are working on (assumed).

**Would a learner notice if it were cut?** Desktop learners would see empty margins, as today.

**Independent Test**: open each screen in AC-29 at 360, 899, 900, 1023, 1024, 1280 and 1440 px, with
the list open and collapsed. Repeat 1038 and 1039 px with a scrollbar that takes 15 px. Resize
across 900 and 1024 px in both directions, with each stored choice.

**Acceptance criteria**:

- **AC-29**: When the window is 900 px or wider, these screens show the track list to the left of
  the column: `/` (Session, Done, Nothing due), `/profile`, `/profile/tracks`, and 016's `/tracks`
  and `/tracks/:slug`.
- **AC-30**: When the window is under 900 px, there is no track list, and the header, column width
  and gutters are as before 019. The other stories still apply at that width.
- **AC-31**: When the screen is onboarding, sign-in, Keep which, Account, Work email, a content
  notice or a browser guard, there is no track list at any width.
- **AC-32**: When the list is open, it shows the brand mark, a collapse button, each active track
  with its goal, and a Profile link.
  - Needs 016: each track also shows its whole-track
    Progress, in 016's "met / covered" form.
- **AC-33**: When the list is collapsed, it shows a two-letter mark per track, the expand button
  and the Profile link. Each mark's accessible name is the full track name.
- **AC-34**: When the learner presses `[` or the button, the list opens or collapses. The current
  card, the pick, any typed text and the scroll position stay as they were.
- **AC-35**: When focus is in a text field, `[` types a bracket. When Ctrl, Alt or Cmd is held, `[`
  keeps its normal meaning (Cmd+`[` is Back in some browsers) and the list does not change.
- **AC-36**: When a page loads, the list starts open if the column keeps 680 px beside it and the
  install's stored choice is not "collapsed". Otherwise it starts collapsed.
- **AC-37**: When the learner opens or collapses the list, that install stores the choice. The one
  exception is opening it where the column falls under 680 px: the list opens, the column narrows,
  and the choice is not stored. It lasts until the page is reloaded or AC-38 changes the list.
- **AC-38**: When the window's width changes, the stored choice never changes, and:
  - narrowed past the point where the column keeps 680 px, an open list collapses;
  - widened past that point, or to 900 px or more from below, the list takes the state AC-36 gives
    a page loading at that width. A list already open stays open.
- **AC-39**: When the column's content is taller than the window, the column scrolls and the track
  list stays in place. A list taller than the window scrolls on its own.
- **AC-40**: When the learner clicks Profile in the list, Profile opens and its link is marked as
  the current page. When this happens mid-session, `/` resumes at the first unanswered card, as it
  does today.
- **AC-41**: When the list shows the Profile link, the header shows no second way to Profile.
- **AC-42**: When an active track is added, removed or has its goal changed, the list shows the
  change without a reload.
- **AC-43**: When a session ends and Done replaces it, the column's left edge and width do not
  change. No screen in 019 has a column to the right of the prompt column.

---

### User Story 5 - Read a diff as a reviewer does (Priority: P2)

Change 32, diffs. A Linux card shows a config change. The learner sees the file name, which lines
went and which came.

**Why this priority**: the bank already holds these diffs and shows them as plain text. Only 39
cards have one: 37 Linux and 2 NestJS.

**Serves**: week-1 completion, weakly (assumed).

**Would a learner notice if it were cut?** Only on those cards; the plain diff can still be read.

**Independent Test**: render four bank diffs: one hunk, two hunks, a new file, and one with no file
name or hunk header.

**Acceptance criteria**:

- **AC-44**: When a card's own code is a unified diff that names its file, a head shows the file
  name, in its own letter case, and the count of added and removed lines.
- **AC-45**: When the diff names no file, there is no head.
- **AC-46**: When the diff creates a file, the head shows the new file's name.
- **AC-47**: When a diff renders, every added line shows `+` and every removed line `−`. A hunk
  header shows as a line of its own. No line numbers show.
- **AC-48**: When a diff renders in either appearance:
  - an added line has the `raised` ground and a solid 2 px left edge in `ink`;
  - a removed line has no ground of its own and a dashed 2 px left edge in `ink`;
  - all code, signs and counts are `ink`, and removed lines are not dimmed;
  - no part of the diff uses a highlighter or pen colour, because on the same card those mean right
    and wrong.
- **AC-49**: When colour is removed, added and removed lines can still be told apart. A screen
  reader hears "added" or "removed" on those lines.
- **AC-50**: When a diff line is wider than its well, it scrolls sideways and Open wide works, as
  for other code.
- **AC-51**: When a diff sits inside an option or a step, it stays plain code.

---

### User Story 6 - A seal for work done (Priority: P3)

Change 39. On the 14th day in a row, Done shows a stamped "14" under the week row. On a desktop,
the end of the page also shows "30" in a dashed ring with "14 of 30".

**Why this priority**: it adds a longer goal, but fires on a handful of days.

**Serves**: D30 active; the 14- and 30-day seals fall inside the measured window (assumed).

**Would a learner notice if it were cut?** No. Nobody has been promised one.

**Independent Test**: fixture installs at 6, 7, 13, 14 and 100 days in a row, and at 99 and 100
cards met, at 360 and 1280 px.

**Acceptance criteria**:

- **AC-52**: When finishing today's session first brings the learner to 7, 14, 30 or 100 days in a
  row, Done shows that seal as earned today. Days in a row are the streak's own count, so a day
  covered by a freeze does not break the run or add to it.
- **AC-53**: When today's answers first bring the learner to 100 met cards, over all tracks, Done
  shows that seal as earned today.
- **AC-54**: When a seal was earned today, it shows directly under the week row at every width,
  above any freeze notice. Day 7 can bring both.
- **AC-55**: When the window is 900 px or wider, Done ends with one unearned seal: the one with the
  largest share completed, and how far along it is. A tie goes to days in a row.
- **AC-56**: When the window is under 900 px, or every seal is earned, no unearned seal shows.
- **AC-57**: When the streak restarts, seals already earned stay earned. Finishing 7 days in a row
  again does not award the 7 seal again.
- **AC-58**: When progress is restored from the account, the earned seals are the ones the restored
  history supports.
- **AC-59**: When the learner only opens the app, no seal is earned.
- **AC-60**: When Done is reopened the same learner day, the same seals show with no motion.

---

### User Story 7 - Against your own last runs (waits for the grill on 38)

Change 36 also lists the learner's last daily sessions on Done. That list is one of the answers the
grill on 38 chooses between, so it has no requirements here. If the grill chooses it, this story is
written then. Done is complete without it (AC-28).

**Would a learner notice if it were cut?** No.

---

### User Story 8 - See a card's level (Priority: P3)

Change 41. A quiet tag after the card's meta line shows its level.

**Why this priority**: the smallest gain here. First to cut.

**Serves**: neither metric directly.

**Would a learner notice if it were cut?** No.

**Independent Test**: render one card of each level at 360 and 1280 px.

**Acceptance criteria**:

- **AC-61**: When a card renders, a tag shows its level in the words 016's track page uses. The tag
  stands outside the dotted meta line, which gains no segment.
- **AC-62**: When the meta line and tag do not fit at 360 px, the tag wraps whole and no word is
  cut.

---

### Edge Cases

- **016 is cut or late.** AC-23 to AC-25 and the met counts in AC-32 do not ship. AC-61 waits for
  016's level words. If 016 ships during the beta, all of these wait until after the checkpoint
  (question 4).
- **The learner day turns while Done is open.** The list keeps the day it was built for (014 edge
  case "A session open across 04:00").
- **A due card may not appear on its due day.** A session holds 12 cards, so a due card can wait.
  The wording is "Due tomorrow", never "Returns tomorrow".
- **A missed card's track is removed, then added again the same day.** The card is back in the list
  and the count.
- **A card has two code blocks.** AC-07 applies to each block on its own.
- **A card cites another file's line, and its own code is long enough to have that line.** The code
  is numbered and the number misleads. SC-003's list is how an editor finds such a card.
- **`[` needs a modifier.** On layouts where `[` is typed with AltGr, the shortcut may not fire
  (assumed). The button does the same job.
- **A scrollbar takes width.** What counts in AC-36 to AC-38 is the width the column really gets.
  With a 15 px scrollbar the list first fits at 1039 px, not 1024.
- **Offline.** Every part of 019 reads only what the install already holds.
- **Reduced motion.** Opening the list and showing a seal use no transform (014 US3 AS4).

## Requirements *(mandatory)*

- **FR-001**: Letter keys MUST extend 012 FR-004's key list with the letters on the card's badges,
  and `[` where the track list shows. No other key gains a meaning.
- **FR-002**: Line numbering MUST depend only on the card's published content, so a card looks the
  same on every visit.
- **FR-003**: 019 MUST NOT change grading, scheduling, the streak, XP rules, or which cards a daily
  session holds.
- **FR-004**: 019 MUST NOT send learner data anywhere new, and MUST NOT show one learner anything
  about another.
- **FR-005**: Every new word MUST come from `docs/design/copy/en.json` (014 FR-011).
- **FR-006**: Every new colour, length and motion MUST be a `docs/design/tokens.json` value. The two
  proposed layout lengths (list 304 px, collapsed 72 px) join that file through the plan.
- **FR-007**: Every new state MUST be listed in `docs/design/states.md` and shown in `/kit`, in both
  appearances (014 FR-020, FR-021).
- **FR-008**: 019 is web only. No file under `apps/mobile/src` changes.
- **FR-009**: Each user story MUST be shippable without the others.

### Key Entities

- **Miss**: a card in today's daily session whose final verdict is wrong.
- **Seal**: a kind (days in a row, or cards met), a threshold, and whether the learner's
  history has reached it.
- **Track list choice**: open or collapsed, kept per install.

## Success Criteria *(mandatory)*

- **SC-001**: A 12-card session holding every input type is completed without a mouse, using letter
  keys on every options card.
- **SC-002**: Every new state has a layout-shift score of at most 0.01, and no element above the
  changed region moves more than 1 px (014 SC-006).
- **SC-003**: A run over the whole published bundle lists every card that cites a line, with the
  lines cited and whether the card is numbered. Every citation that causes no numbering goes to the
  content queue for an editor to check.
- **SC-004**: Over the whole published bundle, every unified diff in a card's own code renders with
  the same added and removed counts as a count made directly from its text.
- **SC-005**: At every width in User Story 4's test, with no stored choice and the list as it starts,
  the prompt column is 680 px wide from 900 px up, and matches today's width below that.
- **SC-006**: Screens in the same sibling group match within 1 px (014 SC-007), with the list open
  and with it collapsed. Session and Done are in one group.
- **SC-007**: Every new text pair reaches 4.5:1 and every new edge that carries meaning 3:1, in both
  appearances, and is listed in `docs/design/contrast.md`.
- **SC-008**: Lint and the copy test report nothing on 019's files.
- **SC-009**: The owner records "pass" in a reviewer report covering 019's states. This is the only
  manual check.

## Non-goals

- Changes 30, 31, 35, 37 and 38, in any form.
- Changes 33 and 42, which are in 016.
- Everything under "Left out of these changes".
- Extra cards outside the daily session (30; ADR-0023:20-26).
- Trophies, flames, confetti, or any prompt to keep a session going.
- Practice's own screens, and its diff view (015).
- A two-column pick list in onboarding. `guide/flows.md:100` mentions it; no numbered change does.
- Mobile, and the site.
- New analytics events. 005 FR-017 allows exactly two.

## Questions answered by the owner (2026-12-24)

The owner accepted the recommended answer to all four.

1. **Add "Seal" to the glossary and lift 004's rule against streak milestones?** Answer: yes,
   because change 39 cannot ship otherwise. The approved entry is below.
2. **Drop the side column on the right, and put its content below the prompt column?** Answer:
   yes, because only Done would use it, and it moves the page 180 px sideways when a session ends.
3. **May the door card move down Done on phones when there are misses?** Answer: yes, if 019
   ships before beta launch, because what a learner missed matters more to them. The cost is below.
4. **Ship 019 before beta launch if it is ready, otherwise after the checkpoint, never between; and
   cut it before 016?** Answer: yes, with ADR-0023 amended to say so, because 019 changes
   Session and Done while the cohort would be measured on them.

**For question 1.** 004 puts "streak milestones and badges" out of scope (`004 spec.md:463`).
Approved entry: "**Seal**: A mark for a milestone of work done: days in a row, or cards met. Once
earned it is kept, and opening the app never earns one. _Avoid_: Badge, trophy, achievement."
"Seal" already names the stamp on a finished day (`done.seal` in `en.json`; the `seal` motion).
That stamp keeps its key and is described as the day's tick.

**For question 3.** `stage.md:88-89` never cuts the payer signals.

- With five misses at 360 px, the door's button moves from 591 px down the page to 1,038 px, onto
  the second screen of a 640 px phone.
- A door counts as shown when Done opens, seen or not, and each door has three shows on an install.
  A door nobody scrolls to still uses one up, so the tap rate may read lower than real interest.

**For question 4.** ADR-0023 and the cut order need amending.

- ADR-0023:20-23 holds any rework of the session layout until after the checkpoint. User Story 4
  is such a rework, so shipping it before launch needs the amendment.
- The cut order (ADR-0021:38-40, ADR-0023:18-19, `stage.md:82-86`) has no place for 019.
- "Never between" also covers the parts that wait for 016 or 015. If either ships during the beta,
  019's parts that need it wait until after the checkpoint.
- Inside 019, cut in this order: User Story 8, 6, 5, 4, 2. Stories 1 and 3 go last.

## Conflicts with earlier docs

This spec edits none of these. Each needs a line changed.

1. **012 FR-004** (`012 spec.md:549-550`): "no key other than those in the 011 mapping does
   anything". FR-001 extends it.
2. **014 FR-028** (`014 spec.md:650-657`): all groups share one header, and day screens and lists
   use a centred card column. User Story 4 changes both from 900 px.
3. **004 out of scope** (`004 spec.md:463`): question 1.
4. **ADR-0021:38-40, ADR-0023:18-23 and `stage.md:82-86`** (cut order and session layout):
   question 4. `stage.md:132-165` (the feature list) also needs an entry for 019.
5. **`no-ai-look.md:27,37`**: rule 13 bans filled buttons, which 014's Button overtook. The last
   line bans "xp", which ADR-0023 and `CONTEXT.md` "XP" overtook. New wording for both is with the
   owner separately.
6. **`mechanics-changes.md` row 30**: says track rows do not open under 016. In 016 the *lesson*
   rows do not open (AC-17); tapping a *track* in the catalogue opens its page (AC-27).
7. **Launch cut** (ADR-0024): beta launch is due by 2027-01-17. User Stories 1 and 3 aim for it
   and need the owner's "pass" (SC-009) by 2027-01-10. The others ship after the checkpoint.
8. **012, door card scenario** (`012 spec.md:383-386`): the door card is the last element of Done.
   From 900 px, AC-26 puts the next seal after it.

## Assumptions

- Desktop is a common way to use the web client. Cost if wrong: User Story 4 serves few learners.
  Nothing records window size today.
- 016 ships first and supplies XP, met counts and level words. Cost if wrong: see "016 is cut or
  late".
- "Line N" and "lines N–M" cover how cards cite lines. Cost if wrong: some cards stay unnumbered,
  as today. SC-003's run shows the phrasing in use.
- Naming what returns encourages coming back. Cost if wrong: a list nobody reads.
- Learners rarely scroll past the second screen of Done on a phone. Cost if wrong: the earned seal
  and the door card could sit lower than they do here without harm.

## Claims

"Measured" means the designer measured it on 2026-12-24 in one browser (Chrome 153), on the mockup
boards with this spec's rules applied. The real client was not measured.

| Claim | Status |
| --- | --- |
| Number keys pick options today; letters do nothing | Verified: `packages/app/src/flows/session.ts:191-208` |
| Options carry letter badges and order steps carry numbers | Verified: `apps/web/src/components/Option.tsx:44-46`, `OrderSlots.tsx:112-114` |
| Session keys are bound to the whole page, skip text fields and ignore Ctrl, Alt and Cmd | Verified: `apps/web/src/screens/Session.tsx:59-72` |
| About 41 of 4,417 launch cards cite a line: 32 Linux, 9 Rust | From two pattern searches of `apps/mobile/assets/content.json`, by the architect and the designer. The figure may include program output |
| Some matches are program output, not citations | Verified: same file, for example `bash: line 12: echo: write error` |
| A card can cite another file's lines | Verified: `rust-L2-03-error-propagation-q09` cites `std/src/process.rs` lines 2718–2728 beside four lines of code |
| The committed bundle holds 39 `diff` blocks, all in a card's own code: 35 edits and 2 new files with hunk headers, 2 with neither file name nor hunk header | Verified: every block listed and read from `apps/mobile/assets/content.json`; the count matches a search for the language tag |
| In a "find the fault" card, the fault can be an added line or a removed one | Verified: `linux-L2-03-swap-oom-basics-q09` adds `swapoff -a`; `linux-L2-01-process-lifecycle-signals-q15` removes the `SIGCHLD` line |
| No question field marks a line for display | Verified: `content/SCHEMA.md:139-148`; `packages/core/src/bundle.ts:7,9-41`. `answer.line` is the answer to a `tap-line` card, not a mark |
| The boards mark the answer line before Check | Reported by the designer from the boards; the marked line is `"additionalProperties": False` |
| Two number columns leave 29 characters visible at 360 px, against 40; the bank's diffs are 30 to 86 characters wide | Measured |
| `ink` on `raised` is 13.22 dark, 17.17 light; `ink` on `sunken` is 16.68 and 12.77 | Verified: `docs/design/contrast.md` |
| `control-edge`, `hatch` and `highlighter-edge` are each under 3:1 on `sunken` in Light | Measured: 2.82, 2.76, 2.94 |
| The highlighter means earned, the pen means to fix, and `docs/design/` wins over mockups | Verified: `docs/design/README.md:3-6` |
| About 602 of 4,417 launch cards have a title, 596 of them Linux | Verified for both totals by search of the bundle; the Linux share is the designer's count |
| A finished session reports time from first to last answer | Verified: `packages/app/src/flows/done.ts:13-25` |
| An overruled answer is stored as right | Verified: `packages/store/src/db.ts:315` |
| A missed card's next due time is stored when it is answered | Verified: `packages/store/src/db.ts:274-282` |
| A miss is never due again the same session | Verified: `packages/core/src/fsrs.ts:3-4` |
| A due card can wait past its due day | Verified: `packages/core/src/session.ts:73-77,93-95` (12-card limit) |
| Cards of a removed track are never offered as due, and the client no longer loads them | Verified: `packages/core/src/session.ts:71-74`; `apps/web/src/content/merge.ts:1-10` |
| Freeze-covered days neither break nor extend the run; the longest run never falls | Verified: `packages/core/src/streak.ts:59-84` |
| A freeze can be earned on day 7, and its notice sits under the week row today | Verified: `packages/core/src/streak.ts:26-28,61-67`, `apps/web/src/screens/Done.tsx:83-85` |
| 016 shows Progress per lesson, per level and for the whole track | Verified: `016 spec.md` AC-14 and the "Progress figure" entity |
| Met cards are kept when a track is removed | Verified: `packages/store/src/db.ts:380-386` |
| A publish that adds cards, or a goal change, lowers Progress | Verified: `CONTEXT.md:57-58` |
| A signed-out learner is sent to sign-in once a day after finishing | Verified: `apps/web/src/screens/Today.tsx:52-58`, `apps/web/src/app/signIn.ts:49-55` |
| Learners who clear storage become new learners | Verified: ADR-0021:58-60 |
| A door counts as shown when Done opens; three shows per door | Verified: `packages/app/src/flows/doors.ts:10,46,111-121` |
| Done at 360 px with five misses: the door button starts at 591 px today and 1,038 px in this order | Measured, with own runs and seals still on the page below it |
| The column keeps 680 px from 1024 px with the list open, and from 1039 px with a 15 px scrollbar; collapsed, it keeps 680 px at every width from 900 px | Measured, and matches arithmetic: 304 + 680 + 40 = 1024; 72 + 680 + 40 = 792 |
| With the list open at 900 px the column is 556 px | Measured |
| A side column moves the prompt column from 532 px to 352 px from the left edge at 1440 px when Session gives way to Done | Measured |
| 016 is specified but not built | Verified: no `tasks.md` in `specs/1-mvp/016-track-map/`; no `/tracks` route in `apps/web/src/app/router.tsx:42-64` |
| 015 has no spec folder | Verified: listing of `specs/1-mvp/` |
| WCAG 2.1.4 is Level A and covers letter, punctuation, number and symbol keys | Sourced 2026-12-24: w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html |
| Every "Serves" line | Assumed: no beta data and no logged learner conversation exists |
