# Feature Specification: Redesign ("Marked by hand") on the web

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-10-29

**Status**: Approved by the owner 2026-10-29, with the three open questions
answered (decisions 8 to 10 below). Per the 2026-10-27 grill, plan.md,
tasks.md and code follow without per-file approval.

**Input**: `specs/1-mvp/stage.md` feature 13 (`014-redesign`); the Claude
Design delivery in `mockups/redesign-2026-10/` (`tokens.json`, `copy.json`,
`mechanics-changes.md`, the six board files in `boards/` listed under
"Boards" below, brief `BRIEF.md`);
decision records
[ADR-0021](../../../docs/adr/0021-web-is-the-beta-launch-client.md) (web is
the beta launch client; the UI is a launch gate) and
[ADR-0022](../../../docs/adr/0022-practice-catalogue-runs-in-the-browser.md)
(Practice, built in 015, not here).

Terms (learner, track, active track, goal, skin, appearance, client,
install, preview, learner day, daily session, daily session done, day 0,
beta cohort, Practice) follow [`CONTEXT.md`](../../../CONTEXT.md). "Owner"
means the founder. "Board" means one artboard of the Claude Design canvas.
"Change N" means row N of `mockups/redesign-2026-10/mechanics-changes.md`.

This feature replaces the web client's look with the "Marked by hand"
direction and makes the result provably consistent: a grey-paper ground
with black ink, a highlighter for what was earned, a red pen for what to
fix, pencil hatching for freeze days. It lands the new tokens as the single
design source, adds Appearance (System, Dark, Light), replaces the copy,
rebuilds the web component library on the tokens with a `/kit` gallery,
adds the automated and browser checks that gate launch, redesigns every
web screen, and applies the mechanics changes the owner accepted. Mobile is
out of the beta (ADR-0021) and stays as built.

## Decisions fixed by the owner (2026-10-29, not reopened here)

1. The web client is the beta launch client; the mobile apps, the widget,
   the push reminder and Google/Apple sign-in are out of the beta
   (ADR-0021). Beta launch is no later than 2026-12-20.
2. The UI is a launch gate: one token source with no raw design values in
   the client; a component library in `apps/web/src/components/` with a
   `/kit` gallery route (dev and Preview builds only); a reviewer session in
   a real browser that finds no layout shift and no screen laid out
   differently from its siblings (ADR-0021).
3. Mechanics change 1 is accepted: the learner day turns at 04:00 local
   (`CONTEXT.md` "Learner day").
4. Sign-in at launch is by email code only. There is no reminder at launch.
5. Practice (changes 24 to 28) is 015's, not 014's.
6. Build to the tokens and the rules, not pixel copies of the boards: the
   boards have their own flaws ("Boards versus tokens" below).
7. Priority inside 014: P1 tokens, Appearance, copy, component library,
   `/kit` and the gate checks; P2 the core-loop screens (Onboarding, Session
   and its four inputs, Done, NothingDue); P3 Profile, Tracks, SignIn,
   KeepWhich, Account, WorkEmail, the door card and the web-only guards.
8. "Report a problem" (change 10) goes to a new API endpoint that stores
   the report and emails the owner (FR-057).
9. The overrule note is dropped: `card.overruleNote` is not rendered
   (change 4).
10. Goals keep today's behaviour: the goal sets where a track starts and
    which cards are eligible, not a new-to-review ratio (change 12 is not
    taken). The goals screen says what the goal really does, and the
    behaviour is checked end to end (FR-058).

## Decisions by the author (2026-10-29; each reversible)

1. **Mobile is frozen on the current design.** `docs/design/tokens.json` and
   `docs/design/copy/{terminal,plain}.json` move to `docs/design/legacy/`
   unchanged, and the mobile app reads them from there. The mobile
   typecheck and test suite pass with no changed expectation. The new
   tokens take the path `docs/design/tokens.json`. Reason: ADR-0021 keeps
   mobile code "untouched by the redesign until then", but mobile imports
   its theme and copy through `packages/app` (`apps/mobile/src/theme.ts:3`,
   `packages/app/src/copy/index.ts:4-5`). Replacing the shared files in place
   would restyle and break a client nobody is testing. Reversible: mobile
   moves to the new files when its post-launch decision is made.
2. **One copy map on the web, no skin toggle.** The designer's `copy.json`
   becomes `docs/design/copy/en.json`, with the edits in FR-012. The web
   reads only that map. The skin engine stays in `packages/app` for mobile,
   and the web no longer renders the Terminal/Plain control. Reason:
   `CONTEXT.md` "Skin" says the product ships one skin and the learner does
   not choose it. The three old-only keys (`profile.skin`,
   `profile.skinPlain`, `profile.skinTerminal`) are the skin control.
3. **Appearance is stored per install** in `kv.appearance` (`system`,
   `dark`, `light`; default `system`). A copy is kept in `localStorage` so
   the correct appearance applies before first paint. The SQLite store opens
   in a worker, asynchronously, so reading `kv` first would flash the wrong
   ground. Reversible: an account-level setting can come later.
4. **One token value is corrected.** Light `on-disabled` changes from
   `#5F6166` (4.00:1 on `disabled` `#D0D0C9`) to `#55575C` (4.67:1). The
   delivery says every text pair is at least 4.5:1, which this pair
   disproves. Every other text pair was recomputed and passes (Claims).
5. **The freeze rule stays as built (change 14 is mostly already true).**
   A new install starts with 1 freeze. One more is earned for every 7 done
   days, and a missed day resets that count. The cap is 2. Freezes apply
   automatically. That is `api/internal/httpapi/streak.go:9-11,57-62` and
   004 spec Decision 3. The designer's copy `streak.earnRule` ("one for
   every 7 days in a row, and can hold 2") matches this, since empty days
   do not break the run. What change 14 adds, and 014 builds, is the hatch
   cell and naming the covered day on the next Done.
6. **Doors stay hidden per install (change 17 in part).** "Don't show these
   again" is not synced across devices in 014: that needs a server field
   and a sync change for one row. 014 builds the parts that need no server:
   never on a restarted day, and the invite prefilled with the account email.
7. **Fonts are self-hosted, unmodified.** Schibsted Grotesk and IBM Plex
   Mono are both under SIL OFL 1.1 (Claims). IBM Plex reserves the font name
   "Plex", so the build serves the published files as they are (the
   `@fontsource` packages, as today) and never re-subsets or edits them
   under that name.
8. **`/kit` and the Preview.** `/kit` is compiled in only when
   `VITE_KIT=1`, which dev and the Preview deploy set and the production
   learner build does not. A production bundle contains no `/kit` code.

## Boards

The reference for every screen is a board section in
`mockups/redesign-2026-10/boards/`. Each file is a bundler page set: serve
the folder with `python3 -m http.server` and open the file. A citation
below reads `file` § page § section heading.

| File | Pages (sections) | Used by |
| --- | --- | --- |
| `1-system-mechanics-copy.html` | Marked by hand (Colour, Type, Space and radii, Components, Motion); Mechanics changes; Copy | US1 to US3, FR-001, FR-020, FR-037 |
| `2-onboarding-cards.html` | Onboarding; Card · options; Card · typed; Card · reveal; Card · order | US4, US5 |
| `3-done-today-profile-tracks.html` | Done; Today (incl. Nothing due); Profile; Tracks | US5, US6 |
| `4-signin-keep-account-workemail.html` | Sign in; Keep which; Account; Work email | US6 |
| `5-web-only-widget.html` | Web only; Widget | US6 (Web only); Widget excluded |
| `6-practice.html` | Practice; Code playground; Code review | 015, not 014 |

### Board states excluded at web launch (ADR-0021)

These are drawn but not built in 014:

- `4-signin…` § Sign in: the Apple and Google buttons and the "or use email"
  divider in "Choose a method"; "Error · social sign-in failed"; "Returning
  from Apple or Google". "Choose a method" is built as the email field alone.
- `5-web-only…` § Web only § "Signing in" (the OAuth callback page,
  `signin.callback`).
- `3-done…` § Profile § the "Daily reminder" section, and the reminder parts
  of "Signed out · reminder on · appearance System" and "Notifications
  denied · appearance Light". The appearance parts of those boards are
  built. The on/off toggle on the system sheet is used only by the reminder,
  so it is not built.
- `3-done…` § Today § "Update required · mobile". The web uses "Reload notice
  on a day screen" (`5-web-only…` § Web only).
- `5-web-only…` § Widget, the whole page.

### Boards versus tokens

The phone-360 frames of pages 2 to 4 were rendered in Chromium and every
computed style inside them compared with `tokens.json` (2026-10-29). The
web frames are drawn at 50% and were checked by eye only. Findings, each
resolved by building to the tokens:

1. **Colour: no contradiction.** Every colour inside a screen is a token
   value. The scrims match `scrim` in both appearances.
2. **Light `on-disabled` is 4.00:1** on the sheet and in the tokens. It is
   fixed to `#55575C` (author decision 4).
3. **Type sizes off the scale.** Text in the frames uses 10.5, 11, 13, 14,
   14.5, 15, 17, 18 and 22 px, none of which is a `type` role, plus code
   blanks rendered at 11.6 to 16.3 px. Examples:
   - `COMING SOON` badge: 10.5 px
   - `YOUR PICK` and `GOES 3` labels: 11 px
   - progress `3 / 12`: 13 px
   - Done summary line: 14 px
   - cap message, notes, goal meanings: 14.5 px
   - Full explanation, Remove, `done.next`: 15 px
   - track names, door titles, Keep which sides: 17 px
   - wordmark: 18 px
   - Today's "12 cards · about 5 minutes" and Profile's streak line: 22 px

   Rule: each maps to an existing role (label 11.5, caption 13.5, option
   15.5, body 16, heading 20). Where no role fits, the plan adds a named role
   to `tokens.json` (for example `row-title`, `summary`), never a raw size.
4. **Radii off the scale.** 2, 3, 5, 6, 8 and 13 px appear on dashes, blank
   marks, option letter badges, order slot numbers, week marks and one
   sign-in button. Tokens have 4, 7, 10, 12, 14, 16, 18, 22 and pill. Rule:
   snap each to `mark` (4) or `badge` (7). The sheet's radii list leaves out
   `card` (16), which the tokens have; `card` stays.
5. **Spacing off the 4-px scale.** Paddings and gaps of 2, 3, 5, 6, 7, 9,
   10, 14, 18 and 22 px are common inside frames. Rule: snap to `space`
   steps. Only 1 px hairline insets are allowed off the scale.
6. **Highlighter as a button fill.** The sheet's Components and the Done
   offer boards fill "Send me an invite" with `highlighter`. The token file
   restricts the highlighter to what was earned (right answers, done days,
   the streak number). Rule: the invite button is the primary button.
7. **Focus ring.** The sheet shows a focused field edged in
   `highlighter-edge`, but the tokens name no focus colour. The plan adds a
   `focus` colour aliasing `highlighter-edge` in both appearances, checked
   at 3:1 in FR-007.
8. **Display line height.** `display` is 96/0.85. The current schema
   requires line height to be at least the size (FR-002 must allow unitless
   ratios).
9. **Practice row (015).** On `6-practice.html` § Practice at phone 360, the
   status label squeezes the title to three lines. The same row pattern is
   used in Tracks. Rule: a label beside a title wraps under it when the
   title would take more than two lines.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One design source, two appearances (Priority: P1)

A learner opens the web app on a laptop set to dark mode and sees the
Marked-by-hand dark ground. They open Profile, pick Light, and the whole app
turns to grey paper at once. They reload, and it opens in Light with no
flash of dark. They pick System, switch the OS to light, and the app follows
without a reload.

**Why this priority**: every screen and component reads these values. Done
first and once, the screens cannot drift.

**Independent Test**: run `pnpm --filter web tokens` and confirm
`tokens.css` regenerates from `docs/design/tokens.json` with a dark and a
light block. Open `/` in Chromium with `prefers-color-scheme: dark`, then
`light`, and confirm `--color-canvas` is `#111213` and then `#E4E4DF`.
Choose Light in Profile, reload with the network throttled, and confirm the
first painted frame already has the light canvas.

**Acceptance Scenarios**:

1. **Given** no `kv.appearance`, **When** the OS reports dark, **Then**
   every screen renders the dark tokens; **When** the OS switches to light
   with the tab open, **Then** the screen re-renders in light with no
   reload.
2. **Given** Profile, **When** the learner picks Dark or Light, **Then** the
   choice applies at once, is kept in `kv.appearance`, and wins over the OS
   setting until they pick System.
3. **Given** `kv.appearance = light` and an OS in dark mode, **When** the
   page loads, **Then** no frame paints the dark canvas (checked by a
   screenshot of the first frame in the reviewer session).
4. **Given** the new `docs/design/tokens.json`, **When** a value changes
   there and the generator runs, **Then** the web shows the new value and
   no file in `apps/web/src` needed editing.
5. **Given** the mobile app, **When** its suite runs after 014, **Then** it
   passes unchanged on the legacy tokens and copy.

---

### User Story 2 - A component library you can see whole (Priority: P1)

The owner opens `/kit` on the Preview URL and sees every web component in
every state, in both appearances side by side, at 360 and at 1280. This
includes buttons, options, the typed field, reveal, order slots, the code
well with its sideways scroll, verdicts, explanation sections, week cells,
rows, notices, sheets and the busy spinner. A reviewer works through `/kit`
first, then the real screens.

**Why this priority**: consistency is enforced by building every screen
from the same parts. `/kit` is how a person or an agent checks those parts
without walking 40 screen states.

**Board**: `1-system-mechanics-copy.html` § Marked by hand § Components,
§ Space and radii, § Motion.

**Independent Test**: start the dev server with `VITE_KIT=1`, open `/kit`,
and confirm each component listed in FR-020 appears once per state per
appearance per width. Build without `VITE_KIT` and confirm `/kit` redirects
to `/`, and that `node scripts/assert-no-kit.mjs` finds the kit marker in
no file under `dist/`.

**Acceptance Scenarios**:

1. **Given** `/kit` at 1280, **When** it renders, **Then** each component
   shows every state named for it in FR-020 under a label, in a Dark column
   and a Light column.
2. **Given** `/kit?w=360`, **When** it renders, **Then** every component is
   laid out in a 360-wide frame with the 20 px phone gutter.
3. **Given** the production build, **When** a learner opens `/kit`, **Then**
   they land on `/`.

---

### User Story 3 - The gate catches drift before a person has to (Priority: P1)

An agent adds a screen and writes `color: #333` and `padding: 18px` in its
CSS. `pnpm --filter web lint` fails and names both lines. Another agent adds
a string straight into a button and the copy check fails. A third agent's
layout pushes the Check button down when a verdict appears, and the reviewer
session reports a layout shift on Session with its score.

**Why this priority**: "good, consistent, sleek" has to be checked
mechanically, or it depends on who happens to look.

**Independent Test**: on a scratch branch, add a raw hex, a raw px size, a
raw duration and a literal string to one component. Confirm lint fails with
four findings, then revert. Run the reviewer session script against the dev
server and confirm it writes a report with CLS per screen and per state, and
the layout measurements per sibling group.

**Acceptance Scenarios**:

1. **Given** any CSS or TSX under `apps/web/src` other than the generated
   `tokens.css`, **When** it contains a colour literal (hex, `rgb()`,
   `hsl()`, named colour), a `px`/`rem` length other than `0` and `1px`
   hairlines, a `ms`/`s` duration, or a `cubic-bezier()`, **Then** lint
   fails at that line.
2. **Given** any rendered text node in a screen or component, **When** the
   copy check runs, **Then** it comes from `en.json` through `t()`, or from
   card or learner data.
3. **Given** the token file, **When** the contrast test runs, **Then** every
   text pair in FR-007 is at least 4.5:1 in both appearances, and every
   non-text edge pair in FR-007 is at least 3:1.
4. **Given** `prefers-reduced-motion: reduce`, **When** any screen
   animates, **Then** no transform runs and no fade lasts over 120 ms.
5. **Given** the reviewer session over every screen and state, **When** it
   finishes, **Then** it reports the numbers in SC-006 and SC-007 and fails
   if any threshold is crossed.

---

### User Story 4 - Answer a card on the new design (Priority: P2)

A learner gets an options card about a Kubernetes rollout. They pick B and
press Check. "Not quite" appears with the red-pen squiggle, and the first
thing below it is "Why not B", the misconception they actually held. Then
come three lines of Why and a "Full explanation" link. Next card stays within
thumb reach. On the iostat card, the 250-column output scrolls sideways in
its well and "Open wide" shows it full screen. On a typed card the blank
fills in place inside the code as they type.

**Why this priority**: the card is where every learner spends every day.

**Boards**: `2-onboarding-cards.html` § Card · options, Card · typed,
Card · reveal, Card · order (every section, including "Answering · the
longest code block", "Code opened wide · phone turned" and "Overruled ·
counted as right").

**Independent Test**: on the dev server with a fixture bundle holding the
Appendix A cards of `BRIEF.md`, answer one card of each input type in each
of its states at 360 and 1280 in both appearances. Confirm each behaviour
in FR-030 to FR-037 and screenshot each state into the reviewer report.

**Acceptance Scenarios**:

1. **Given** an options card answered wrong, **When** the verdict shows,
   **Then** "Why not {pick}" comes first, Why is clamped to three lines with
   "Full explanation" below it, and the other Why-nots, Handle, Deeper and
   Probe appear only when the explanation is open (changes 2 and 3).
2. **Given** a section with no content, **When** the explanation opens,
   **Then** the section is not rendered (change 3).
3. **Given** a typed card graded wrong, **When** the learner presses "Count
   mine as right", **Then** both answers show side by side, the verdict
   becomes overruled, and Undo restores the fail until Next is pressed
   (change 4).
4. **Given** a typed answer with surrounding whitespace, quotes or
   backticks, **When** it is graded, **Then** they are ignored on both the
   response and each accepted value (change 4).
5. **Given** a reveal card, **When** "Show answer" is pressed, **Then** only
   the answer shows. Why appears after the self-grade, and "I didn't" is
   shown in ink with "Coming back sooner", never in the red pen (change 6).
6. **Given** an order card at 360, **When** the learner taps steps, **Then**
   each goes into the next numbered slot and leaves a dashed ghost in the
   pool. Tapping a placed step returns it, and Undo takes back the last one.
   After Check each slot is marked on its own, a wrong step names where it
   goes, and the FSRS grade stays all-or-nothing (change 7).
7. **Given** a code block wider than its well, **When** it renders, **Then**
   it never wraps, scrolls sideways with an edge fade, shows a column count
   when wider than the well, and "Open wide" opens a full-screen reader
   (change 8).
8. **Given** a fill-blank card, **When** the learner types, **Then** the
   blank fills in place inside the code or sentence (change 5).

---

### User Story 5 - The day around the card (Priority: P2)

A learner picks three tracks in onboarding. Tapping Linux as a fourth shakes
the row, and "Unpick one to swap in Linux" appears above Continue. At 00:30
they finish the session, and Done counts it for the evening before: "Tomorrow's
cards open at 4:00". Done shows the seal, today's cell filling and the
streak number with its highlighter swipe. On a later day nothing is due, and
NothingDue says the scheduler did its job; the day shows as a dotted cell
and does not break the streak.

**Why this priority**: onboarding is day 0 and Done is the reward; both
decide week-1 completion.

**Boards**: `2-onboarding-cards.html` § Onboarding (all five sections);
`3-done-today-profile-tracks.html` § Done (all ten sections) and § Today
("Ready to start", "Resumed mid-session", "Nothing due").

**Independent Test**: with the clock faked to 00:30 local, finish a session
and confirm `done.next` reads 4:00 and the day record holds the previous
date. Then walk Onboarding (including a fourth pick), Done (first day,
extended, already done, restarted, freeze earned, freeze covered a day),
and NothingDue, in both appearances at both widths.

**Acceptance Scenarios**:

1. **Given** local time 00:30 on 2026-11-11, **When** the learner finishes
   the session, **Then** it is recorded for learner day 2026-11-10, and
   Done says the next cards open at 04:00 (change 1).
2. **Given** local time 03:59 with the 2026-11-10 session done, **When** the
   learner opens the app, **Then** it still shows Done for 2026-11-10; at
   04:00 the next session is built (change 1).
3. **Given** three tracks picked, **When** a fourth is tapped, **Then** the
   row nudges (unless reduced motion), and `onboarding.cap` names the tapped
   track above Continue (change 11).
4. **Given** a streak that restarted today, **When** Done shows, **Then** it
   leads with "Day 1 of a new streak" and the best streak, and no restart
   count is shown anywhere (change 13).
5. **Given** a missed day covered by a freeze, **When** the next Done shows,
   **Then** it names the day ("A freeze covered Tuesday"), and the week row
   shows that day hatched (change 14).
6. **Given** a day with nothing due, **When** the week row renders, **Then**
   the day shows as a dotted cell and the streak neither breaks nor grows
   (change 15).
7. **Given** today already done, **When** Done opens again, **Then** there is
   no seal motion, the number shows without its highlighter, and
   `done.again` explains why (change 16).
8. **Given** a session closed after 4 of 9 answers, **When** the learner
   returns the same day, **Then** the fifth card shows under
   `today.resumed` with the count answered, the 4 answers are kept, and the
   day counts when the last card is answered (change 9, FR-041).

---

### User Story 6 - Everything around the loop (Priority: P3)

A learner signs in with an emailed code, chooses which progress to keep
with the evidence on screen, gives a work email on their next Done, manages
tracks, and changes the appearance. Every screen uses the same header,
gutters and column widths as its siblings.

**Why this priority**: these are less frequent than the loop, but every one
of them must pass the gate before launch (ADR-0021).

**Boards**: `3-done-today-profile-tracks.html` § Profile, § Tracks;
`4-signin-keep-account-workemail.html` § Sign in, § Keep which, § Account,
§ Work email; `5-web-only-widget.html` § Web only (minus the exclusions
above); the door card in `3-done…` § Done § "With the 'coming soon'
offers" through "Offer sent".

**Independent Test**: walk every state in `docs/design/states.md` for
Profile, Tracks, SignIn, KeepWhich, Account, WorkEmail, the door card, the
content loader and the browser guard, in both appearances at both widths,
inside the reviewer session.

**Acceptance Scenarios**:

1. **Given** SignIn, **When** it renders, **Then** it offers only the email
   field and the code step: no Apple or Google button and no "or use email"
   divider (owner decision 4).
2. **Given** both the browser and the account have progress, **When** Keep
   which shows, **Then** each side shows days done, tracks and last used,
   with "This can't be undone". **Given** one side is empty, **Then** it is
   a one-line confirmation, not a choice (change 20).
3. **Given** a first successful sign-in, **When** sign-in finishes, **Then**
   the learner goes back to where they were. The work-email step shows once,
   on the first Done after sign-in. It is prefilled when the sign-in address
   is on a non-free-mail domain, and it refuses free-mail (change 19).
4. **Given** Tracks, **When** a track is removed and later re-added,
   **Then** its card history resumes, and `tracks.kept` says so on removal
   (change 21).
5. **Given** a restarted-streak day, **When** Done shows, **Then** no door
   card shows (change 17).
6. **Given** Profile, **When** it renders, **Then** it shows the streak line
   without a restart count, the week row, tracks, account, the Appearance
   control (System, Dark, Light), and privacy. There is no skin control and
   no reminder row.

---

### Edge Cases

- **Learner day across DST.** On a spring-forward night where 02:00 to 03:00
  does not exist, the day still turns at 04:00. Where a zone's DST jump
  lands at 04:00 itself, the day turns at the first instant at or after
  04:00 local. Tested on `Europe/Berlin`, `America/Sao_Paulo` (historic
  midnight DST) and `Asia/Kolkata`.
- **History before the switch.** Days recorded under the midnight rule stay
  as recorded. A session done between 00:00 and 04:00 before 014 shipped
  keeps its old date, and there is no backfill. The 005 report notes the
  switch date for any install whose day 0 is before it.
- **A session open across 04:00.** A session started at 03:50 and finished at
  04:10 belongs to the day it was built for, the same rule as today's
  midnight case (001).
- **Appearance flash.** If `localStorage` is unavailable (privacy mode), the
  first paint follows the OS. `kv` then corrects it within one frame, and the
  reviewer session reports it as a known flash, not a failure.
- **Wide code on a 360 phone in landscape.** "Open wide" uses the `wide`
  code size (11.5 px) and fits about 110 columns. Longer lines still scroll.
- **Typed answers that are quoted on purpose.** Normalisation strips one
  pair of matching outer quotes or backticks, and only that, from both the
  response and each accepted value. An accepted `"a b"` and a response
  `a b` therefore match. Inner quotes stay.
- **Removed copy keys still in mobile.** The mobile app keeps reading its
  legacy maps, so dropping the skin keys from `en.json` cannot break it.

## Requirements *(mandatory)*

### Functional Requirements

**Tokens and Appearance (P1)**

- **FR-001**: `docs/design/tokens.json` MUST hold the Marked-by-hand tokens
  from `mockups/redesign-2026-10/tokens.json`, reshaped into one schema with
  `color.dark` and `color.light` holding the same key set: `type` roles with
  size, line height, weight, tracking and an optional web size; `space`
  steps; `size`; `radius`; `motion.easing`, `motion.duration` and its
  reduced-motion values; `font` with fallbacks. The one change is author
  decision 4.
- **FR-002**: `docs/design/tokens.schema.json` MUST describe that shape and
  reject unknown keys, a colour key present in one appearance only, and a
  font weight the font block does not list. Line heights are unitless ratios
  (`display` is 0.85). A `focus` colour aliases `highlighter-edge` in both
  appearances (Boards versus tokens, item 7).
- **FR-003**: `scripts/design-tokens-to-css.mjs` MUST generate `tokens.css`
  with the shared values on `:root`, the dark colours under
  `[data-appearance="dark"]` and the light colours under
  `[data-appearance="light"]`. A `prefers-color-scheme` block MUST apply when
  `data-appearance="system"`. A `prefers-reduced-motion` block MUST replace
  every duration with its `reduced` value.
- **FR-004**: The web root MUST set `data-appearance` on `<html>` before the
  first paint from `localStorage` (author decision 3), defaulting to
  `system`.
- **FR-005**: Profile MUST offer Appearance as a three-way control (System,
  Dark, Light; copy `profile.appearance*`). The choice is stored in
  `kv.appearance` and `localStorage`.
- **FR-006**: Mobile MUST read `docs/design/legacy/tokens.json` and
  `docs/design/legacy/copy/*.json`. Its typecheck and tests pass with no
  changed expectation (author decision 1).
- **FR-007**: A contrast test MUST compute WCAG ratios from the token file.
  Text pairs, required to be at least 4.5:1 in both appearances: `ink`,
  `ink-2` and `ink-3` on `canvas`, `surface`, `raised` and `sunken`; `pen` on
  `canvas`, `surface`, `sunken` and `pen-wash`; `on-button` on `button`;
  `on-highlighter` on `highlighter`; `ink` on `highlighter-wash`;
  `on-disabled` on `disabled`. Non-text edges, required to be at least 3:1:
  `control-edge` on `surface`; `hatch` on `canvas`; `focus` on `surface`.
- **FR-008**: Fonts MUST be Schibsted Grotesk (400 to 800) and IBM Plex Mono
  (400 to 600), self-hosted from unmodified published files (author
  decision 7). No request leaves the origin for a font.

**Copy (P1)**

- **FR-010**: `docs/design/copy/en.json` MUST be the designer's `copy.json`
  (349 keys) with the edits in FR-012. Of these, 159 keys exist in today's
  maps and 190 are new. The new keys include 73 Practice keys (`practice.*`
  13, `drill.*` 36, `review.*` 24) kept for 015 and 7 mobile-only keys
  (`widget.*` 5, `reminder.*` 2) kept for later. Three old keys are dropped
  (`profile.skin`, `profile.skinPlain`, `profile.skinTerminal`). The web's
  file adds 27 keys to the designer's (`brand.name`, the 20 `trackName.*`
  display names, the 5 `report.*` keys and the singular `streak.longestOne`)
  and drops the typed-diff glyphs `glyph.diffMinus` and `glyph.diffPlus` (the
  web shows a typed miss side by side, FR-032), so it holds 374 keys.
- **FR-011**: Every learner-facing string on the web MUST come from
  `en.json` through `t()`. A test MUST fail when a web screen uses a key
  missing from the file, or when a key outside the reserved prefixes
  (`practice`, `drill`, `review`, `widget`, `reminder`, `card.fromReview`,
  and `trackName`, read by slug) is used by no web screen.
- **FR-012**: Copy edits: the keys for removed sign-in methods
  (`signin.apple`, `signin.google`, `signin.orEmail`, `signin.errSocial`,
  `signin.callback`, `signin.callbackSub`) stay in the file but are reserved,
  not rendered. `streak.restarts` is not rendered (change 13). `done.next`
  gets the 04:00 time from FR-040. `card.overruleNote` is not rendered
  (decision 9). `onboarding.goalsSub` is rewritten (FR-058). The `report.*`
  keys are added (FR-057). These keys are also reserved, not rendered on the
  web:
  - the phone wording, where the web renders its `…Web` twin or
    `keep.browser`: `signin.sub`, `keep.sub`, `keep.phone`, `keep.oneEmpty`,
    `keep.confirmPhone`, `account.signOutNote`, `account.unsynced`,
    `account.deleteWarn`
  - the app-store update notice (the web reloads, `notice.reload`):
    `notice.update`, `notice.updateAction`
  - the start screen, not built (FR-041): `today.title`, `today.count`,
    `today.mix`, `today.trackCards`, `action.startSession`, `action.resume`
  - `card.scenario` (no card format or field marks a scenario) and
    `card.correctOrder` (an order miss shows `card.shouldBe` per slot,
    FR-035)
  - `done.extended`: the streak number and `done.daysInRow` show it in two
    parts.

**Component library and /kit (P1)**

- **FR-020**: `apps/web/src/components/` MUST hold one component per part,
  each styled only through token custom properties. Each state below MUST
  appear in `/kit`. The list follows `1-system-mechanics-copy.html` § Marked
  by hand § Components, plus the parts the screen boards use:
  - Brand mark (wordmark and glyph)
  - Button:
    - primary (ink fill), with rest, pressed, busy and disabled
    - secondary (outline, for example "I didn't")
    - destructive (pen fill)
    - quiet (text only), and quiet in pen (Delete account)

    The sheet's highlighter-filled button is not built (Boards versus tokens,
    item 6).
  - Option: default with a letter badge; selected before Check (thick edge,
    filled badge); the answer (highlighter-wash, tick, `card.answerTag`);
    picked, not right (pen-wash, cross, `card.yourPick`); your pick, and the
    answer; disabled after Check.
  - Verdict: Right (highlighter swipe, tick, mono "Answer B"); Not quite
    (pen squiggle, cross); Counted as right (overruled).
  - Code well: fits; overflows with edge fade and `card.codeColumns`; with a
    blank (empty, typing, filled, right, wrong); Open wide reader.
  - Field: placeholder, typing, focused (`focus` edge), error with message,
    disabled.
  - Segmented control (System, Dark, Light).
  - Reveal: before, answer shown, graded "I knew it", graded "I didn't".
  - Order slots: empty, partly placed with ghosts, all placed, checked with
    per-slot marks and `card.shouldBe`.
  - Explanation: collapsed to three lines, open with every section, a
    missing section, and the `card.human` and `action.report` footer.
  - Week cell, the seven sheet states: Done, Covered by a freeze (hatch),
    Missed, Nothing was due (dotted), Today not done yet, Coming up, Before
    you started.
  - Streak number (`display`, with and without the highlighter)
  - Row (with value, with chevron, disabled)
  - Notice (reload, content pending, offline, error)
  - Sheet/Dialog (phone bottom sheet, web centred), scrim
  - Spinner (busy, reduced motion)
  - Door card (offer, invite empty, invite prefilled, invite error, sent)
  - Header with avatar (signed in, signed out)
  - Progress segments (n of 12)
  - Track row with goal choice (Learn, Refresh, Polish), and the cap message
  - The parts the form and status screens use: back button; choice card
    (KeepWhich sides: rest, checked); status icon (alert, offline, tabs);
    divided section (a rule, or a rule on the phone only)

  The sheet's on/off toggle is excluded (reminder only, ADR-0021).
- **FR-021**: `/kit` MUST render each component's states in a Dark and a
  Light column. `?w=360` renders the phone frame. It is compiled only with
  `VITE_KIT=1` (author decision 8).
- **FR-022**: Every screen MUST be composed from FR-020 components. A screen
  file may hold layout (grid and stack, using `space` tokens) but no
  colour, type or radius of its own.

**The gate (P1)**

- **FR-025**: A lint rule over `apps/web/src/**/*.{css,tsx,ts}` (generated
  `tokens.css` excluded) MUST fail on the literals in US3 AS1.
- **FR-026**: A reduced-motion test MUST assert that, with
  `prefers-reduced-motion: reduce`, computed `transition` and `animation`
  values on every `/kit` component have no transform and no duration above
  120 ms.
- **FR-027**: A reviewer session script (Playwright over
  `$AGENT_BROWSER_CDP`, one context per run) MUST visit `/kit` and every
  screen state in `docs/design/states.md` that the web renders, in both
  appearances at 360×800 and 1280×800. It MUST:
  - record the layout-shift score with a `PerformanceObserver` on
    `layout-shift`, excluding entries with `hadRecentInput`, from navigation
    to 1 s after the last state change, and no `[data-anchor]` above the
    changed region moves more than 1 px across a state change
  - measure, in each sibling group (FR-028), the header height, the content
    column's left edge and width, and the gutter
  - save one screenshot per state
  - write `specs/1-mvp/014-redesign/review/<date>/report.md` with every
    number and a pass or fail per check
- **FR-028**: Sibling groups and their layout rules:
  - Day screens (Today/Session, Done, NothingDue): card column 680 px on web,
    gutter 20 px on phone.
  - Forms (SignIn, KeepWhich, WorkEmail, Account): form column 560 px on web.
  - Lists (Profile, Tracks): the card column.
  - All groups share one header.

  Values come from `space.column-*` and `space.gutter-phone`.

**Card (P2)**

- **FR-030** (change 2): With a wrong pick, "Why not {pick}"
  (`section.whyNotMine`) MUST render first, above Why. The other Why-nots
  move behind Full explanation.
- **FR-031** (change 3): Why MUST be clamped to three lines with
  `action.moreExplain` below it. Handle, Deeper and Probe render only when
  the explanation is open. An empty section is never rendered. The bottom of
  Next card MUST stay within the viewport at 360×800 for every Appendix A
  card with the explanation collapsed.
- **FR-032** (change 4): The overrule action MUST read `action.overrule`.
  Typed and accepted answers MUST show side by side, and Undo
  (`action.undo`) MUST revert the overrule until Next. Grading MUST strip
  surrounding whitespace and one pair of matching outer quotes or backticks
  from the response and from each accepted value, in
  `packages/core/src/grade.ts`, with a parity case in the core tests.
- **FR-033** (change 5): Fill-blank and cloze-config MUST render the
  learner's text in place of the blank inside the code or sentence as they
  type. The input stays a real text field for keyboard and screen reader.
- **FR-034** (change 6): Reveal MUST show only the answer on
  `action.reveal`, show Why after the self-grade, and render "I didn't" in
  ink with `card.selfFailNote`.
- **FR-035** (change 7): Order MUST use tap-to-slot with ghosts, tap to
  return, Undo, per-slot marks after Check, and `card.shouldBe`. Keyboard:
  `1` to `9` places, `Backspace` undoes (as today). The FSRS grade stays
  pass or fail on the whole order.
- **FR-036** (change 8): Code MUST never wrap. It scrolls sideways with an
  edge fade, and opens
  in a full-screen reader on `action.openWide` (the `code-wide` type role, Escape and
  `action.close` dismiss it). The well's label is the block's language; an
  output block (no language) wider than its well is labelled
  `card.codeColumns` instead, and the reader always shows the count.
- **FR-037**: Motion MUST follow `motion.duration` (press, select, verdict,
  mark, squiggle, expand, advance-out and -in, place, unplace, sheet, seal,
  tick, refuse, spinner) and the three motion rules in the token file.
  Next card is never blocked by motion.

**Day and loop (P2)**

- **FR-040** (change 1): The learner day MUST turn at 04:00 local everywhere
  a day is computed:
  - `packages/core/src/day.ts`: `localDay`, `endOfLocalDay`, and
    `nextLocalMidnight`, renamed to `nextDayStart`.
  - Their callers: `packages/core/src/session.ts:70`,
    `packages/app/src/flows/done.ts:33`, `packages/app/src/widget.ts:39,57`,
    and `planReminders` in `packages/app/src/flows/reminder.ts`, where a
    reminder minute before 04:00 falls on the next calendar date of its
    learner day.
  - The Go mirror (`api/internal/day`): the fallback "today" in
    `api/internal/httpapi/server.go:202`, the 004 silent cancel's
    `stillUseful` in `api/internal/httpapi/push.go:36` (same learner day, and
    the reminder minute counted from the 04:00 start), and the 005 metrics in
    `api/internal/metrics/metrics.go:216` (done-at versus local day) and
    `:235` (end of day 30).

  One shared fixture of instants and zones MUST give the same learner day in
  TypeScript and Go.
- **FR-041** (change 9): Closing mid-session MUST keep every answer, and the
  return MUST show `today.resumed` with the count answered, above the first
  unanswered card. The day lands on its card with no start screen (012
  SC-001: a reload resumes at the first unanswered card), so the boards'
  "Ready to start" and "Pick up where you left off" screens are not built.
- **FR-042** (change 11): The fourth pick MUST show `onboarding.cap` naming
  the tapped track, above Continue, with the `refuse` nudge unless reduced
  motion.
- **FR-043** (change 13): Done and Profile MUST NOT render the restart
  count. A restarted day leads with `streak.restarted` and
  `streak.restartedSub` (best streak).
- **FR-044** (change 14): When a freeze covered a day since the last Done,
  Done MUST name it with `streak.used` ("A freeze covered {day}, so your
  streak kept going."). The week row MUST show that day hatched. The rule itself is
  unchanged (author decision 5).
- **FR-045** (change 15): Empty days MUST render as a dotted week cell. The
  streak rule is unchanged (`streak.go:62` already skips them).
- **FR-046** (change 16): Already-done Done MUST play no seal or tick and
  show the number without its highlighter, with `done.again`.
- **FR-047**: NothingDue MUST show `done.nothing`, `done.nothingSub` and
  `done.next` at 04:00.

**Around the loop (P3)**

- **FR-050**: SignIn MUST offer the email code flow only, built from
  `4-signin…` § Sign in ("Choose a method" as the email field alone, "Code
  sent", the three remaining errors, and "Busy · checking the code"). `/auth/callback`
  redirects to `/`. The Google and Apple code paths stay in `signIn.ts`,
  unreachable from the UI.
- **FR-051** (change 20): KeepWhich MUST show per side the days done
  (`keep.days`), the tracks (or `keep.noTracks`) and last used
  (`keep.lastUsed`), plus `keep.subWeb`. With one side empty it MUST be the
  one-line `keep.oneEmptyWeb` confirmation.
- **FR-052** (change 19): The work-email step MUST move from right after the
  first sign-in (006 spec Decision 7) to the first Done after sign-in. It is
  prefilled (`work.prefilled`) when the sign-in domain is not free-mail and
  refuses free-mail (`work.errFree`). It stays editable from Account. 006's
  spec is updated in place before the code.
- **FR-053** (change 21): Removing a track MUST show `tracks.kept`. History
  is already kept (`packages/store/src/db.ts:380-386`).
- **FR-054** (change 17, in part): No door card on a restarted-streak day.
  The invite field is prefilled with the account email. Hiding stays per
  install (author decision 5).
- **FR-055**: Profile MUST drop the skin control and the reminder row and add
  Appearance (FR-005). Account, the door card, the content loader and the
  browser guard keep their states in `docs/design/states.md`, restyled from
  FR-020 components.
- **FR-056**: `docs/design/states.md`, `motion.md`, `contrast.md` and
  `README.md` MUST be rewritten for the new design, final values only. The
  old files move to `docs/design/legacy/`.
- **FR-057** (change 10): `action.report` in the explanation footer MUST
  open a sheet with an optional note (at most 1,000 characters) and Send.
  Send calls a new `POST /v1/report` with the card id, the bundle version,
  the note and the install id; it works signed in or anonymous. The API
  MUST store the report in a `problem_report` table first, then email it to
  the owner address (`REPORT_TO`) through a transactional mail provider;
  a failed email keeps the row with `emailed_at` null and is logged, and the
  learner still sees `report.sent`. The route is rate-limited by the
  existing client-IP key (007 T005) to 10 reports per hour. New copy keys
  `report.title`, `report.placeholder`, `report.send`, `report.sent` and
  `report.err` are added to the copy map. The email shows the card id, track,
  prompt, the learner's note and the time; it carries no install id or
  email address of the learner.
- **FR-058** (change 12 not taken): The goal MUST keep today's effect
  (`packages/core/src/session.ts:25-31`): Learn starts a track at L1,
  Refresh at L2, Polish at L3, and a card whose `intent` lacks the goal is
  never offered. `onboarding.goalsSub` MUST say that, not a new-to-review
  ratio: "This sets where each track starts: Learn at the basics, Refresh
  past them, Polish at the hard cards. You can change it later." A web
  end-to-end test MUST onboard three times on one track (Learn, Refresh,
  Polish) against the real bundle and check that every new card offered on
  day 0 has a level at or above the goal's start and an intent that admits
  the goal, and that changing the goal on Tracks changes the next learner
  day's new cards the same way.

### Key Entities

- **Token file** (`docs/design/tokens.json`): the single design source for
  the web. Shared values plus per-appearance colours.
- **Copy map** (`docs/design/copy/en.json`): key to string, with
  `{placeholder}` slots.
- **Appearance setting**: `system`, `dark` or `light`. Kept per install in
  `kv` and mirrored in `localStorage`.
- **Problem report**: card id, bundle version, optional note, install id,
  created at, emailed at. Read by the owner from the email; the table is
  the backup.
- **Reviewer report**: one dated folder per run with screenshots and
  `report.md`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `apps/web/src` outside `tokens.css` holds zero colour, length
  (other than `0`/`1px`), duration or easing literals (lint, 0 findings).
- **SC-002**: The contrast test passes for every FR-007 pair in both
  appearances. The lowest text pair is at least 4.5:1.
- **SC-003**: `/kit` shows 100% of the FR-020 states, in 2 appearances at 2
  widths. It is absent from the production bundle.
- **SC-004**: Every web screen state renders with no missing copy key and no
  literal string (copy test, 0 findings).
- **SC-005**: With reduced motion, no computed transform animates and no
  fade exceeds 120 ms on any `/kit` component.
- **SC-006**: In the reviewer session, every screen and state has a
  cumulative layout-shift score of at most 0.01 (no input-driven entries),
  and no `[data-anchor]` above the changed region moves more than 1 px
  across a state change. This applies at load and across each in-screen
  state change: verdict, explanation open, order placement, door invite,
  notice.
- **SC-007**: In each FR-028 sibling group, header height, content column
  left edge and width, and gutter are equal to within 1 px across all
  members, at each width.
- **SC-008**: First paint matches the stored appearance on 20 of 20 reloads
  with the OS set to the other appearance.
- **SC-009**: The core-loop learner day matches between TypeScript and Go
  on the shared fixture: at least 40 instants across 6 zones, including
  03:59, 04:00 and DST days.
- **SC-010**: The mobile suite (`pnpm --filter mobile test`, `tsc`) passes
  with no changed expectation other than instants and times moved from the
  midnight boundary to 04:00, and the additive `lastDay` in the
  `localSummary()` result (FR-051).
- **SC-011**: Next card is visible without scrolling at 360×800 for every
  Appendix A card with the explanation collapsed.
- **SC-012**: The owner reads the last reviewer report and its screenshots
  and records "pass" in the report. This is the only manual check.
- **SC-013**: An API test posts a report anonymously and signed in; each
  writes one `problem_report` row and calls the mail sender once with the
  card id, track, prompt and note and without the install id. The 11th
  report from one client IP within an hour gets 429. Once the provider key
  exists, a report sent from the Preview reaches the owner's inbox.
- **SC-014**: The FR-058 end-to-end test passes on Chromium: for each goal,
  zero day-0 new cards below the goal's start level or with an intent that
  excludes the goal, and a goal change shows on the next learner day.

## Non-goals

- Mobile screens, the widget, the reminder (change 18), and push.
- Practice pages, the playground, PR review, and changes 24 to 28 (015).
  Tokens and components that Practice needs beyond FR-020 are 015's.
- Change 22 (widget) and change 23 (cards in chat tools).
- Google and Apple sign-in on the web.
- Syncing "hide doors" across devices (author decision 6).
- A service worker or offline reload (012 author decision 4 stands).

## Open questions for the owner

None. The three raised while writing were answered on 2026-10-29
(decisions 8 to 10).

## Assumptions

- The Preview deploy (012 T044, owner-owned) exists before the reviewer
  session runs against a deployed URL. Until then the session runs against
  the dev server.
- `@fontsource/schibsted-grotesk` and `@fontsource/ibm-plex-mono` publish
  the needed weights.
- The owner opens a transactional mail provider account and sets its API
  key and `REPORT_TO` on the API host before FR-057 can be checked live;
  until then the sender is a logging stub in tests.
- Chromium is the reviewer browser. `layout-shift` entries are
  Chromium-only, and Firefox and Safari are checked by screenshot only.

## Conflicts with earlier docs and code

- `BRIEF.md` "Daily session … A new day starts at local midnight" and every
  spec that says "local midnight" (001, 004, 005, 012): superseded by
  "Learner day". The specs are updated in place when FR-040 lands.
- 006 spec Decision 7 (work email right after sign-in): changed by FR-052.
- 011 spec (Plain skin and toggle) and 012 Decision 6 ("both skins as
  data"): the web shows one copy map. Mobile keeps both on legacy files.
- 012 spec.md:401 "The web has no reminder": unchanged and still true.
- The redesign memory's priority "mobile before web": reversed by ADR-0021.

## Claims

| Claim | Status |
| --- | --- |
| The six board files hold the pages and sections cited under "Boards" | Verified: each file's last `__bundler/manifest` and `page_order` decoded, and `h2` headings listed, 2026-10-29 |
| Inside the phone-360 frames of pages 2 to 4, every colour is a token value, and the type sizes, radii and spacings listed under "Boards versus tokens" are off the token scales | Verified: computed styles of every element in 150 phone frames, read in Chromium over `$AGENT_BROWSER_CDP`, 2026-10-29. Web frames (drawn at 50%) not measured |
| The sheet's Components are the brand mark, five button looks, four option states, two verdicts, a code blank, three field states, a segmented control, an on/off toggle and seven week cells | Verified: screenshot of `1-system…` § Components, both appearances, 2026-10-29 |
| `streak.used` exists for a covered day | Verified: `mockups/redesign-2026-10/copy.json`, 2026-10-29 |
| Designer copy has 349 keys: 159 shared with today's 162-key maps, 190 new, 3 old-only (`profile.skin*`) | Verified: Python set diff of `copy.json` against `docs/design/copy/terminal.json`, 2026-10-29 |
| Light `on-disabled` `#5F6166` on `#D0D0C9` is 4.00:1, and `#55575C` is 4.67:1. With that fix, every FR-007 text pair is at least 4.52:1 (lowest: dark `on-disabled` on `disabled`; next is light `pen` on `sunken` at 4.92:1). Edges: `control-edge` on `surface` is 3.31:1 dark and 3.53:1 light; `hatch` on `canvas` is 3.58:1 dark and 3.10:1 light | Verified: WCAG relative-luminance in Node over all 38 FR-007 pairs of `mockups/redesign-2026-10/tokens.json`, 2026-10-29 |
| Schibsted Grotesk and IBM Plex Mono are SIL OFL 1.1; Plex reserves the name "Plex" | Verified: `google/fonts` `ofl/schibstedgrotesk/OFL.txt`, `ofl/ibmplexmono/OFL.txt`, 2026-10-29 |
| Mobile reads tokens and copy through `packages/app` | Verified: `apps/mobile/src/theme.ts:3`, `packages/app/src/copy/index.ts:4-5`, 2026-10-29 |
| The day boundary is local midnight in core and Go | Verified: `packages/core/src/day.ts:14,38-43`, `api/internal/httpapi/server.go:182`, `api/internal/metrics/metrics.go:214,234`, 2026-10-29 |
| Freeze rule: start 1, cap 2, +1 per 7 done days, a miss resets the count; empty days are skipped | Verified: `api/internal/httpapi/streak.go:9-11,57-62`, 2026-10-29 |
| Typed grading collapses whitespace only | Verified: `packages/core/src/grade.ts:6`, 2026-10-29 |
| Removing a track keeps its `card_state` rows | Verified: `packages/store/src/db.ts:380-386`, 2026-10-29 |
| The work email is asked right after the first successful sign-in | Verified: `specs/1-mvp/006-payer-signals/spec.md:93-94`, 2026-10-29 |
| Doors are hidden per install | Verified: 006 spec FR-008 (`spec.md:439-441`), 2026-10-29 |
| The server stores only the `overruled` flag, not typed text | Verified: `api/db/migrations/00001_init.sql:27-28`, `api/db/queries/sync.sql:8`, 2026-10-29 |
| No report endpoint exists | Verified: `api/internal/httpapi/server.go:68-77`, 2026-10-29 |
| The goal sets the start level (Learn L1, Refresh L2, Polish L3) and filters by card intent; it sets no new-to-review ratio | Verified: `packages/core/src/session.ts:25-31`, tests `packages/core/test/session.test.ts:43-139`, 2026-10-29 |
| The server stores only an `overruled` flag, not the typed answer | Verified: `api/db/migrations/00001_init.sql:27`, `api/db/queries/sync.sql:7-12`, 2026-10-29 |
| The designer's `onboarding.goalsSub` claims a new-to-review ratio the code does not have | Verified: `mockups/redesign-2026-10/copy.json` key `onboarding.goalsSub` against `session.ts:25-31`, 2026-10-29 |
| The web has no Appearance today; skins are set by `data-skin` | Verified: `apps/web/src/styles/tokens.css:125-129`, 2026-10-29 |
| The web serves fonts from `@fontsource` packages | Verified: `apps/web/src/styles/fonts.css:1-5`, 2026-10-29 |
| `@fontsource` packages exist for Schibsted Grotesk and IBM Plex Mono with the needed weights | Verified: `@fontsource/schibsted-grotesk@5.3.0` and `@fontsource/ibm-plex-mono@5.3.0` installed, `apps/web/src/styles/fonts.css:2-9` imports 400–800 and 400–600, and `pnpm --filter web build` resolves them, 2026-10-31 |
| A CLS of at most 0.01 is reachable with skeleton-free local reads | Verified: worst 0.0001 over 76 screen states in 2 appearances at 360 and 1280 on a kit build, `review/2026-10-31/report.md` (commit `ee19d38`), 2026-10-31 |
