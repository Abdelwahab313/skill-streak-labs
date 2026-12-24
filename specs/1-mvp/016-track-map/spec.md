# Feature Specification: Track map and XP on the web

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-11-06

**Status**: Approved by the owner 2026-11-07, with the six questions
answered as recommended ("Questions answered by the owner" below).
Amendments approved by the owner 2026-12-24.

**Input**:
- `docs/adr/0023-track-map-and-xp-before-session-panel.md` (the 2026-11-06
  grill)
- the owner's 016 brief of 2026-11-06 (called "the brief" below)
- `CONTEXT.md` (working tree, with uncommitted edits)
- [ADR-0021](../../../docs/adr/0021-web-is-the-beta-launch-client.md) (the
  UI gate and the cut order)
- ADR-0012 (headless shared layer), ADR-0013 (bundles served by the API) and
  ADR-0022 (Practice)
- the 014 spec's UI gate

Terms follow [`CONTEXT.md`](../../../CONTEXT.md): learner, track, active
track, retired track, goal, domain, home lesson, cross-listing, Track map,
Met card, Progress, XP, Practice, Session panel, learner day, daily session,
daily session done, install, publish, change set.

CONTEXT.md has no entry for **level** or **lesson**. Here:
- a level is one of `L1`, `L2`, `L3`, `L4`, `BR`, a band of lessons
  (`CONTEXT.md:63`; `content/SCHEMA.md:60`);
- a lesson is a bank lesson row (`content/SCHEMA.md:47-65`).

Other names used in this spec:
- "Owner" means the founder.
- "Track catalogue" means the `/tracks` page, which lists every track.
- "Track page" means `/tracks/:slug`, the Track map of one track.
- "The Tracks screen" means today's track settings screen at
  `/profile/tracks`.

Every load-bearing claim is tagged inline as verified (with its source and
date) or assumed (with the reason and the cost if wrong).

## Summary and why

On 2026-11-06 the owner asked for browsable tracks and a visible reward
figure. The grill split this into two features:
- 016, Track map and XP, aims for the beta launch.
- 017, the Session panel, waits until after the checkpoint.

(verified: `docs/adr/0023-track-map-and-xp-before-session-panel.md:7-23`,
2026-11-06)

ADR-0023 rejected the option "Progress counts as the only score (no XP)":
the owner "wants a visible reward figure per track and in total" (verified:
`docs/adr/0023-track-map-and-xp-before-session-panel.md:32-33`, 2026-11-06).

016 adds two web pages:
- a track catalogue at `/tracks`;
- one Track map per track at `/tracks/:slug`. It lists levels, then domains,
  then lesson rows, with the learner's Progress through them.

016 also adds XP. A learner earns XP for every answer in a daily session.
It shows on the verdict, Done, Profile, the track page and the track
catalogue.

The daily loop does not change. `/` stays the full-page daily session, and
there is no lesson page (verified:
`docs/adr/0023-track-map-and-xp-before-session-panel.md:24-26`, 2026-11-06).

## Decisions fixed by the owner (2026-11-06, not reopened here)

1. **Routes.**
   - `/tracks` is the track catalogue.
   - `/tracks/:slug` is the track page: levels, then domains, then lesson
     rows.
   - Rows do not open, and there is no lesson page. `/` stays the full-page
     daily session.
   - Both pages are reached from a Profile row.

   Sources: ADR-0023:12-15 and 24-26 (verified, 2026-11-06). The brief
   places that row directly above "Tracks". ADR-0023 says only "a Profile
   row".
2. **Progress** is met cards out of the cards the goal covers (verified:
   `CONTEXT.md:53-58`, 2026-11-06). A Track map shows progress through
   levels, domains and lessons (verified: `CONTEXT.md:45-46`; ADR-0023:12-14,
   2026-11-06). The brief puts the figure on each lesson row and each level.
3. **XP rules.**
   - A right answer earns the card's authored difficulty (1 to 5).
   - A wrong answer earns 1.
   - XP never drops.
   - XP goes to the card's home track only.

   Sources: ADR-0023:15-16; `CONTEXT.md:29-30,61-62` (verified, 2026-11-06).

   **Removed tracks.** The brief adds that removing a track keeps its XP in
   the total. No doc states this yet (verified absent: ADR-0023 and
   CONTEXT.md read in full, 2026-11-06).
4. **Where XP shows.**
   - ADR-0023 shows XP on the track pages, Done and Profile (verified:
     ADR-0023:12-15, 2026-11-06).
   - The brief fixes the form:
     - Done shows "+N today".
     - Profile shows the total and one figure per active track.
     - The track page and the track catalogue show the track's XP.
     - The verdict shows the XP the answer earned.
   - Practice adds to the total only (verified: `CONTEXT.md:61-62`,
     2026-11-06). Its amount is 015's to decide. 016 leaves a slot for it.
5. **Adding an un-added track.** A track page can add its track through the
   existing add-track flow: the goal choice, and the cap message at 3 active
   tracks (verified: `packages/app/src/flows/tracks.ts:20-53`,
   `apps/web/src/screens/Tracks.tsx:71,84-92`,
   `packages/app/src/flows/onboarding.ts:7`, 2026-11-06). On the visit that
   added the track, the learner can pick another goal in the same goal
   choice. That changes the goal, as on the Tracks screen.
6. **Where the rules live.**
   - The rules live in the shared core (verified: ADR-0023:19, 2026-11-06).
   - The brief adds that they never run on the server.
   - The feature is web only, and mobile is out (verified: ADR-0023:19,
     2026-11-06).
7. **UI gate and cut order.** 016 must pass the UI gate by 2026-12-13. It is
   first in the cut order and may ship during the beta. The new cut order is
   016, then Practice, then motion polish, then tracks. (verified:
   ADR-0023:17-19, 2026-11-06)

## Decisions by the author (2026-11-06; each reversible)

1. **"Cards the goal covers" means the cards the daily session could offer
   as new under that goal.** A card is covered when both hold:
   - its level is at or above the goal's start level: Learn `L1`, Refresh
     `L2`, Polish `L3`;
   - its `intent` is absent or includes the goal.

   This is the `eligible()` rule in `packages/core/src/session.ts:24-32`
   (verified, 2026-11-06). CONTEXT.md uses the phrase "cards a learner's
   goal covers" but does not define the set (verified: `CONTEXT.md:57-58`,
   2026-11-06).

   Reason: a card outside this set is never offered as new, so counting it
   would keep Progress short of full forever.
2. **Met follows `CONTEXT.md:53-54`.** The store already keeps what that
   needs: a per-card state is written on every daily-session answer, pass or
   fail, and is kept when a track is removed (verified:
   `packages/store/src/db.ts:274-282,380-386`, 2026-11-06). 016 adds no
   storage for met cards. How met is read from the store is the plan's
   choice.
3. **A track page lists only the cards whose home track it is.**
   - A bundle carries each card only in its home track's bundle (verified:
     `scripts/bank_bundle.py:178-191`, 2026-11-06).
   - A cross-listed card names its other lessons in `also` (verified:
     `scripts/bank_bundle.py:103-104`, 2026-11-06).
   - No client code reads `also` (verified: `packages/core/src/bundle.ts:9-41`
     has no `also` field, 2026-11-06).

   Placing cross-listed cards inside their other track's page waits for the
   lesson-scoped grill (ADR-0023:25-26).
4. **Un-added tracks show content, not Progress.**
   - The page of a track that is not active shows its outline with card
     counts, and its XP.
   - It shows no met/covered figures. Progress needs a goal, and an
     un-added track has none (`CONTEXT.md:41-42`).
   - Its met cards are kept, and Progress shows again once the track is
     added.
5. **Guards.**
   - `/tracks` and `/tracks/:slug` use the same guard as `/`: a learner with
     no active track goes to `/onboarding` (verified:
     `apps/web/src/app/router.tsx:33-37,46`, 2026-11-06).
   - Without this guard, adding a first track from a track page would skip
     onboarding.
6. **Domain order.**
   - Within a level, domains appear in the order of their lowest lesson
     number.
   - Lessons appear by lesson number.
   - This follows the order in which new cards are offered (verified:
     `packages/core/src/session.ts:34-35`, 2026-11-06).
7. **Done's "+N today" counts daily-session answers only.**
   - Done ends the daily session.
   - Practice XP joins the total as soon as it is earned. That timing is
     this author decision; `CONTEXT.md:61-62` says only that Practice adds
     to the total.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every answer earns XP (Priority: P1)

A learner answers twelve cards:
- nine right, on cards of difficulty 2, 3 and 4;
- three wrong.

Each right answer earns the card's difficulty. Each wrong answer earns 1. A
typed answer the learner overrules as right earns its difficulty. All of
this XP goes to the card's home track. When the learner later removes a
track, their total stays the same.

**Why this priority**: every other screen displays these numbers. The rules
are written once, in core, and tested there.

**Independent Test**: core unit tests over fixture bundles and fixture review
sequences. The fixtures include:
- a cross-listed card;
- an overrule;
- a track removal;
- a publish that lowers one card's difficulty and retires another card.

**Acceptance criteria**:

- **AC-01**: When a learner answers a card of difficulty `d` right in a
  daily session, the system adds `d` XP to the card's home track and to the
  total.
- **AC-02**: When the answer is wrong, the system adds 1 XP to the home
  track and to the total. This includes a self-graded "I didn't" on a
  reveal card.
- **AC-03**: When a wrong typed answer is overruled:
  - if the learner then presses Next, the system counts the answer as right
    and adds `d` XP;
  - if the learner presses Undo before Next, the answer stays at 1 XP.
- **AC-04**: When a cross-listed card is answered (its `also` names a lesson
  of another track), the system adds its XP only to the track in the card's
  `track` field. Every other track's XP is unchanged.
- **AC-05**: When a publish lowers a card's difficulty or retires the card,
  the system keeps the same track XP and total for answers already counted.
  Answers given after the publish use the new difficulty. This follows the
  owner's answer to question 5.
- **AC-06**: When the learner removes a track:
  - Profile shows the same total as before;
  - the track catalogue shows the same XP for that track;
  - after a re-add, that track's XP continues from the same figure.
- **AC-07**: When the core property test applies a random sequence of
  answers, overrules, goal changes, track removals, re-adds and publishes,
  no track XP and no total is ever lower than its previous value on that
  install. This follows the owner's answer to question 5.
- **AC-08**: When the total XP is computed:
  - before 015, Practice XP is 0, and the total equals the sum of every
    track's XP, including removed and retired tracks;
  - when a fixture records a Practice amount `p`, the total rises by `p`
    and no track's XP changes.
- **AC-09**: When the core test suite runs, every XP and Progress rule is
  exported from `packages/core` and tested in `packages/core/test`. When
  the API sources are searched for `xp` as a word or as part of an
  identifier, nothing is found (verified: exits 1, 2026-12-24):

  ```sh
  grep -rnE '(^|[^A-Za-z])[Xx][Pp]|[a-z]X[Pp]' --include='*.go' --include='*.sql' api/
  ```

- **AC-47**: When an answer is checked and its XP is known, the verdict line
  shows "+N XP", where N is the XP that answer earns (AC-01, AC-02). It has
  no motion of its own.
- **AC-48**: When a wrong typed answer to a card of difficulty `d` is
  overruled, the verdict line shows "+d XP". When the learner presses Undo
  before Next, it shows "+1 XP" again.
- **AC-49**: When a right or overruled answer's difficulty is not known, the
  verdict line shows no XP.

---

### User Story 2 - Done says what today earned (Priority: P1)

A learner finishes the session. Below the result line, Done shows "+38 XP
today".

**Why this priority**: Done is where the reward lands every day. It is a
never-cut screen, so the new line has to pass the UI gate along with it.

**Independent Test**:
1. Finish a fixture session with a known mix of difficulties and verdicts.
2. Read the number on Done.
3. Reopen Done on the same learner day and read the number again.

**Acceptance criteria**:

- **AC-10**: When the daily session is done, Done shows "+N XP today". N is
  the XP from that learner day's daily-session answers. Practice XP is not
  part of N (author decision 7). While none of that day's answers has been
  counted yet (AC-45), Done shows no XP line.
- **AC-11**: When Done opens again on the same learner day, it shows the
  same N, with no motion. This is the already-done rule (014 FR-046). Two
  things change N that day:
  - after a restore or Keep which, N is the XP of that day's answers in the
    kept log;
  - when the difficulty of a held answer arrives (AC-45), N rises by the XP
    that adds.
- **AC-12**: When a session finishes at 00:30 local, Done counts its XP in N
  for the previous learner day.
- **AC-13**: When nothing is due (the NothingDue screen), the system shows
  no XP line.

---

### User Story 3 - See a track whole (Priority: P1)

A learner studies Kubernetes with the goal Refresh, and opens its Track map.

- They see the levels `L1` to `BR`.
- Each level is split into domains, such as networking and storage.
- Each domain lists lesson rows, such as "Services and endpoints · 7 / 12".
- `L1` is below their goal, so it is greyed and left out of the totals
  (question 2).
- The page header shows the track's XP.

**Why this priority**: this page is the feature itself. It shows what a
track contains, and how far the learner has come through it.

**Independent Test**:
1. Take a fixture with known met cards.
2. Open the track page once for each goal.
3. Compare every row figure and level figure with a count made
   independently from the fixture.

**Acceptance criteria**:

- **AC-14**: When the learner opens `/tracks/:slug` for an active track, the
  system shows:
  - the track's name, goal and XP;
  - the track's Progress, "{met} of {covered} met", the sum of its levels
    that are not below the goal, with a line and no percentage;
  - its levels, in the order `L1`, `L2`, `L3`, `L4`, `BR`;
  - inside each level, its domains;
  - inside each domain, its lesson rows by lesson number. Each row shows
    the lesson title and "met / covered".
- **AC-15**: When a level renders, its figure is the sum of its rows' met
  counts and covered counts.
- **AC-16**: When a card is answered for the first time in a daily session,
  the next render of its lesson row and of its level shows one more met
  card. A later wrong answer to the same card leaves the figures unchanged.
- **AC-17**: When the learner clicks, taps or presses Enter on a lesson row,
  nothing navigates. The row is not a link or a button in the accessibility
  tree.
- **AC-18**: When a level is below the goal's start level, the system shows
  it as question 2 answers:
  - the level is marked as below the goal;
  - its rows show card counts and no met/covered figure;
  - its cards are left out of every total.
- **AC-19**: When a lesson in a covered level has cards whose `intent`
  excludes the goal, those cards are left out of the row's covered count. A
  row with no covered cards shows its card count and no met/covered figure.
- **AC-20**: When the learner changes the goal on the Tracks screen and
  reopens the track page:
  - the met/covered figures follow the new goal's covered set;
  - the XP figures are unchanged.
- **AC-21**: When a publish adds cards to a lesson, the next load shows a
  larger covered count for that row and its level. Met counts and XP are
  unchanged.
- **AC-22**: When a publish retires a card the learner has met, the next
  load shows one fewer card in both the met count and the covered count of
  that row and its level. XP is unchanged.
- **AC-23**: When `/tracks/:slug` names a slug the manifest does not list
  (unknown, or held as retired), the system redirects to `/tracks`.
- **AC-24**: When a lesson has no card in the track's bundle, the system
  does not list it.

---

### User Story 4 - Find every track and the total (Priority: P2)

A learner opens Profile. They see:
- their total XP, and each active track's XP;
- a row above "Tracks" that opens the track catalogue.

The track catalogue lists every track. For each track it shows the size, the
track's XP, and the goal if the track is active. Tapping a track opens its
track page.

**Why this priority**: the track catalogue and the Profile figures are how a
learner finds the map and sees the total. Once US1 and US3 exist, they are
small.

**Independent Test**:
1. Use a fixture manifest of 12 tracks: two active, and one removed that
   has XP.
2. Render Profile and `/tracks`.
3. Check every figure and the order of the rows.

**Acceptance criteria**:

- **AC-25**: When Profile renders:
  - the row that opens `/tracks` sits directly above the Tracks row, in the
    same row group;
  - the row and the track catalogue's heading read "All tracks"
    (question 6).
- **AC-26**: When Profile renders, it shows the learner's total XP and the
  XP of each active track.
- **AC-27**: When `/tracks` renders, it lists every track in the manifest.
  - Each track shows its display name, its size, its track XP, and its goal
    when it is active.
  - The size is the card count from the manifest (question 3).
  - Tapping a track opens `/tracks/:slug`.
- **AC-28**: When `/` loads with active tracks, the reviewer session's
  measurements for `/` stay within 014 SC-006 and SC-007. The page holds no
  element from the 016 pages.

---

### User Story 5 - Add a track from its page (Priority: P2)

A learner has two tracks. They open the SQL track page, pick Learn, and SQL
becomes active. From the next learner day, the session can include SQL's new
cards. When a learner already has three tracks, the same page shows the cap
message instead of the goal choice.

**Why this priority**: browsing a track you don't have should end with a way
to start it, and the flow for that already exists.

**Independent Test**:
1. Use fixture installs with 1, 2 and 3 active tracks.
2. On each, open an un-added track's page and add the track where allowed.
3. Check the `track_add` event, the page after the add, and the cap state.

**Acceptance criteria**:

- **AC-29**: When the learner opens the page of an un-added track and has
  fewer than 3 active tracks, the system shows:
  - the track's outline, with card counts;
  - its XP;
  - the goal choice (Learn, Refresh, Polish).
- **AC-30**: When the learner picks a goal there:
  - the system adds the track with that goal through the existing add-track
    flow, which logs one `track_add` event (verified:
    `packages/app/src/flows/tracks.ts:45-50`,
    `packages/store/src/db.ts:369-377`, 2026-11-06);
  - the page then shows met/covered for that goal;
  - today's built session is unchanged (verified:
    `packages/app/src/flows/tracks.ts:1-2`, 2026-11-06).
- **AC-31**: When the learner already has 3 active tracks, the page of an
  un-added track shows the cap message (`tracks.cap`, with `n` and `max`)
  and no goal choice.
- **AC-32**: When a removed track is re-added from its page, the system
  shows its earlier met cards and its XP again.
- **AC-50**: When the learner has added a track from its page and, on the
  same visit, picks a different goal there:
  - the system changes the track's goal, and logs one `goal_change` event
    and no second `track_add`;
  - the met/covered figures follow the new goal, and the XP figures are
    unchanged;
  - today's built session is unchanged.

  When the learner opens the page again while the track is still active, it
  shows no goal choice; the goal is changed on the Tracks screen.

---

### User Story 6 - The new pages pass the UI gate (Priority: P1)

The owner opens `/kit` on the Preview and sees the new parts in every state.
They read the reviewer report for the track catalogue and the track pages,
and record "pass".

**Why this priority**: ADR-0023 requires 016 to pass the UI gate by
2026-12-13. If it does not, 016 is the first thing cut.

**Independent Test**: run these against a `VITE_KIT=1 vite build` served by
`vite preview` (verified: `specs/1-mvp/014-redesign/tasks.md:423-425`,
`apps/web/package.json:9-10,15`, 2026-11-06):
- `pnpm --filter web lint`;
- the copy test;
- `apps/web/test/kit/catalogue.test.ts`;
- `pnpm --filter web review`.

**Acceptance criteria**:

- **AC-33**: When lint runs over the new and changed files under
  `apps/web/src`, it reports no raw colour, length, duration or easing
  literal (014 FR-025, SC-001).
- **AC-34**: When the copy test runs, every new string comes from
  `docs/design/copy/en.json` through `t()` (014 FR-011, SC-004). This covers
  the track catalogue, the track page, the Profile row, the Profile XP
  figures, Done's XP line and the verdict's XP.
- **AC-35**: When `/kit` renders, it shows every new component that the 016
  pages use, in every state that `docs/design/states.md` names for those
  pages (FR-005). Each appears in Dark and Light, at 360 and at 1280 (014
  FR-020, FR-021).
- **AC-36**: When the reviewer session runs, it covers:
  - every track catalogue and track page state in `states.md`;
  - Profile, Done and Session with XP.

  It reports both of the following (014 FR-027, FR-028, SC-006, SC-007):
  - a layout-shift score of at most 0.01, at load and across the add-track
    change;
  - header height, column left edge, column width and gutter within 1 px of
    the "Lists" group (Profile, Tracks), at each width.
- **AC-37**: When the owner reads a reviewer report dated on or before
  2026-12-13 that covers the 016 states, the report records the owner's
  "pass" (014 SC-012).
- **AC-38**: When the launch build is made without that pass:
  - `/tracks` and `/tracks/:slug` redirect to `/`;
  - Done shows no XP line;
  - Profile shows no track catalogue row and no XP;
  - the verdict shows no XP.
- **AC-39**: When the 016 changes are diffed, no file under
  `apps/mobile/src` has changed.

---

### Edge Cases

Each case has an expected behaviour and the AC that tests it.

- **No active tracks.** `/tracks` and `/tracks/:slug` redirect to
  `/onboarding`, the same as `/` (author decision 5).
  - **AC-40**: When a learner with no active track opens `/tracks` or
    `/tracks/:slug`, the system redirects to `/onboarding`.
- **Retired track.**
  - A held track is left out of the bundles and the manifest (verified:
    `scripts/bank_bundle.py:112-122`;
    `specs/1-mvp/012-web-client/contracts/content-api.md:50`, 2026-11-06).
  - It is not in the track catalogue, and its page redirects to `/tracks`
    (AC-23).
  - Its XP stays in the total (AC-08).
  - Profile's per-track list leaves it out, the same way the web client
    already ignores a retired active track (verified:
    `apps/web/src/app/router.tsx:17-18,33-36`, 2026-11-06).
- **A publish that adds cards.**
  - The covered count goes up. Met counts and XP do not change (AC-21).
  - The fraction can fall, which CONTEXT.md allows (verified:
    `CONTEXT.md:58`, 2026-11-06).
- **A publish that retires a met card.** The card leaves the bundle
  (verified: `scripts/bank_bundle.py:114`, 2026-11-06), so it leaves both
  counts (AC-22). XP is unchanged (AC-05). The fraction can fall, which
  CONTEXT.md does not yet allow (Conflicts, item 11).
- **A publish that changes a card's difficulty.** XP already counted is
  unchanged (AC-05).
- **Goal change.**
  - The covered set follows the new goal on the next render. XP is
    unchanged (AC-20).
  - Met cards below the new start level stay due in daily sessions
    (verified: `packages/core/src/session.ts:73-74`, 2026-11-06).
  - Under the owner's answer to question 2, those cards count in
    no level total.
- **Offline.**
  - **AC-41**: When the install is offline, the page of an active track
    renders from the cached bundle. XP and Progress come from the local
    store.
  - **AC-42**: When the install is offline, the track catalogue lists the
    last known tracks with their XP and without card counts. The card
    counts come from the manifest, and the last known list holds slugs only
    (verified: `apps/web/src/content/load.ts:41,89`, 2026-11-06).
  - **AC-43**: When the install is offline and the page of an un-added
    track has no cached bundle, the page shows the offline notice (014
    FR-020, Notice).
- **Bundle without the 016 fields.** This is a bundle published before the
  change that adds difficulty and the outline (Dependencies).
  - **AC-44**: When the loaded bundle has no outline, lesson rows show the
    level and lesson number with no title, under one unnamed domain.
  - **AC-45**: When a card's difficulty is not known yet:
    - a wrong answer earns 1 at once;
    - a right answer is held, and counted as `d` once the difficulty
      arrives;
    - an overruled answer keeps the 1 already counted on that install until
      its difficulty arrives;
    - while the card is still published, the right answer is not counted
      as 1;
    - if the card is retired before its difficulty arrives, the exception
      in question 1 applies: the right answer earns 1.
- **Reviews from before 016 shipped.** They are replayed (question 1).
- **Restore and Keep which.**
  - XP and Progress are rebuilt from the review log and the card states that
    the install keeps.
  - The export returns every non-duplicate review with its card, track,
    verdict and overrule flag (verified: `api/db/queries/export.sql:1-6`,
    `packages/store/src/sync.ts:321-322`, 2026-11-06).
  - **AC-46**: When an install restores from the account, or keeps the
    account's side in Keep which, Progress equals the value rebuilt from
    the kept review log. Track XP and the total equal the rebuilt values,
    except on an install that already showed XP: there, no figure goes below
    the last one shown. This follows the owner's answer to question 5.
- **A lesson with no card in the bundle.** Planned lessons, and lessons with
  no launch-format question, are not listed (AC-24). Lesson counts and card
  counts come from what the bundle ships (verified:
  `scripts/bank_bundle.py:125-139`, 2026-11-06).
- **A cross-listed card, from its other track.** The other track's page
  does not list the card. The card counts toward that track's figures
  nowhere (author decision 3, AC-04).
- **016 cut.**
  - Done, Profile, Session and the Tracks screen ship as 014 left them
    (AC-38).
  - `/tracks` falls to the catch-all redirect (verified:
    `apps/web/src/app/router.tsx:61`, 2026-11-06).
- **Shipping during the beta.**
  - Done gains the XP line while the beta cohort is being measured
    (Conflicts, item 8).
  - The ship date is recorded so the 005 report can mark it, as 014 did for
    the learner-day switch. Recording it is a plan task, not an AC.

## Requirements *(mandatory)*

### Functional Requirements

**Data (P1)**

- **FR-001**: Every card in a track bundle MUST carry its authored
  `difficulty`, an integer from 1 to 5.
  - The bank already enforces this (verified:
    `api/db/migrations/00002_content.sql:55`, `difficulty integer NOT NULL
    CHECK (difficulty BETWEEN 1 AND 5)`, 2026-11-06).
  - Today neither the card builder nor the core `Card` type carries it
    (verified: `scripts/bank_bundle.py:56-109`,
    `packages/core/src/bundle.ts:9-41`, 2026-11-06).
- **FR-002**: The client MUST receive each track's lesson outline: for each
  lesson, its track, level, lesson number, title and domain. It arrives as an
  optional `lessons` array in each track bundle (question 4).
  - Today these fields exist only on bank lesson rows (verified:
    `content/SCHEMA.md:55-63`, 2026-11-06).
  - A card carries only `level` and the lesson number (verified:
    `packages/core/src/bundle.ts:12-13`, 2026-11-06).

**Core (P1)**

- **FR-003**: `packages/core` MUST hold, as pure functions with tests:
  - the covered set;
  - met and covered counts per lesson and per level;
  - an answer's XP;
  - track XP;
  - the total, with a Practice term.

  The web app owns the routes and screens. Navigation is not shared
  (verified: `docs/adr/0012-headless-shared-layer-dom-renderer.md:37-41`,
  2026-11-06).

**Web (P1 and P2)**

- **FR-004** (P1): When an un-added track's page opens, the web app MUST
  fetch that track's bundle through the existing public bundle route, and
  cache it the same way as the active tracks' bundles (verified:
  `api/internal/httpapi/content.go:14-17,71-115`, 2026-11-06). The daily
  session still builds from active tracks only (verified:
  `packages/core/src/session.ts:44-51,71-74`, 2026-11-06).
- **FR-005** (P2): Before the reviewer session runs, `docs/design/states.md`
  MUST gain:
  - sections for the track catalogue and the track page;
  - XP states for Done, Profile and Session.

  (verified: the current sections start at `docs/design/states.md:51,73,85`,
  2026-11-06)

### Key Entities

- **Card difficulty**: the authored integer from 1 to 5 on each question,
  carried to the client on each card (FR-001).
- **Lesson outline entry**: track, level, lesson number, title and domain.
  There is one entry for each lesson with at least one card in the track's bundle.
- **Track XP**: the XP of every counted answer whose card's home track is
  this track. It never decreases on an install.
- **Total XP**: the sum of every track's XP, including removed and retired
  tracks, plus Practice XP. Practice XP is 0 until 015.
- **Progress figure**: met / covered, for one lesson row, one level or the
  whole track, under the goal of an active track.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The core XP property test (AC-07) passes over at least 10,000
  random sequences with zero decreases.
- **SC-002**: The row, level and track figures on the track page each equal a count
  made independently from the fixture's bundle and card states (two
  derivations, `.claude/rules/claims.md`). This holds for every goal
  (Learn, Refresh, Polish) on one real bundle.
- **SC-003**: The 016 additions add zero findings to lint and to the copy
  test (014 SC-001, SC-004).
- **SC-004**: Every new state has a layout-shift score of at most 0.01. The
  new pages match the "Lists" group to within 1 px (014 SC-006, SC-007).
- **SC-005**: The owner records "pass" in a reviewer report dated on or
  before 2026-12-13 (AC-37).

## Non-goals

- The Session panel. It is 017, after the checkpoint (ADR-0023:20-23).
- A lesson page, opening a lesson row, lesson prose, and lesson-scoped
  questions (ADR-0023:24-26).
- The browser add-on (ADR-0023:25-26).
- Mobile: the iOS and Android apps get no map and no XP (ADR-0023:19;
  ADR-0021:31-33).
- XP or Progress computed on the server.
- The amount of Practice XP. That is 015's; 016 only leaves the term in the
  total.
- Placing cross-listed cards in a track page other than the home track's
  (author decision 3).
- Leaderboards, or any comparison between learners (`stage.md:57`).
- Any change to scheduling, the streak or the daily session. XP "never
  affects the streak or scheduling" (verified: `CONTEXT.md:62`, 2026-11-06).

## Questions answered by the owner (2026-11-07)

Each question was raised while writing this spec. The owner accepted the
recommended option for all six, including the exception in question 1 and
the narrowing in question 5.

### 1. Do reviews made before 016 ships earn XP?

**Evidence.**
- The client keeps a full log with one row per answer, in table `review`.
  - Its columns include `card_id`, `local_day`, `answered_at`, `verdict`
    (`pass` or `fail`) and `overruled`.
  - Migration 3 adds `bundle_version`.

  (verified: `packages/store/src/db.ts:22-32,64-67`, 2026-11-06)
- An overrule rewrites the row to `pass` (verified:
  `packages/store/src/db.ts:315`, 2026-11-06).
- Reviews sync up through `POST /v1/sync`. They come back with their track
  on restore, through `GET /v1/me/export` (verified:
  `packages/store/src/sync.ts:270,321-322`, `api/db/queries/export.sql:1-6`,
  2026-11-06).
- No pruning was found. The only deletes are:
  - `wipeLocal` and `replaceAll` on the client;
  - the server's learner-data delete, `DeleteReviews` at
    `api/db/queries/learner.sql:46-47`.

  (assumed from a search of the store and the API queries; cost if wrong:
  some old reviews earn nothing, which does no harm)
- So the XP can be replayed from the log once bundles carry difficulty
  (FR-001). Two limits apply:
  - the cards of a track that is not active are in no loaded bundle;
  - a retired card is in no published bundle at all.

**Options.**
- (a) Replay the whole log when 016 first runs on an install.
- (b) Count only answers given from 016's ship date on.

**Answer (owner, 2026-11-07): (a), replay.**
- Each answer earns its card's current difficulty if it was right, and 1 if
  it was wrong.
- The bundles of tracks in the log that are not active are fetched once for
  this, through the FR-004 route.
- **Exception to owner rule 3, accepted.** A right answer to a card that no published bundle
  holds any more (a retired card) earns 1, because its difficulty can never
  be known. This is different from AC-45, where the difficulty is only late
  and does arrive.

**Consequence.**
- Preview learners and testers start with XP that matches what they have
  done.
- Beta cohort learners start after launch, and Preview learners never join
  the cohort (`CONTEXT.md:134`). So neither choice affects the kill limit.
- Right answers to retired cards count slightly low.
- Option (b) would show 0 XP to everyone on the first day, next to met
  counts that are not 0.

### 2. Levels below the learner's goal: greyed and left out, or shown as normal?

**Evidence.**
- Refresh starts at `L2` and Polish at `L3`. New cards below the start level
  are never offered (verified: `packages/core/src/session.ts:25-31`,
  `packages/core/test/session.test.ts:43-49,53-72`, 2026-11-06).
- Cards met at those levels under an earlier goal stay due (verified:
  `packages/core/src/session.ts:73-74`, 2026-11-06).
- Under author decision 1, those levels have no covered cards.

**Options.**
- (a) Show them greyed and marked as below the goal. Show titles and card
  counts, but no met/covered figure, and leave them out of every total.
- (b) Show them as normal levels, with their cards in the totals.

**Answer (owner, 2026-11-07): (a).**

**Consequence.**
- With (a), every figure on the page can reach full, and the page matches
  what the session will actually offer.
- With (b), a Refresh learner would see `L1` stuck at 0 / n forever, which
  reads as a failure.
- The cost of (a): after a goal change, cards met at those levels under the
  earlier goal leave the figures. Their XP stays, and CONTEXT.md allows
  Progress to drop on a goal change (`CONTEXT.md:58`).

### 3. Track catalogue counts: add lesson counts to the manifest, or show card counts?

**Evidence.**
- The manifest today is `{bank_version, tracks:[{slug, cards, bytes,
  sha256}]}`, where `cards` is the track's card total (verified:
  `api/internal/httpapi/content.go:24-29,64-68`, 2026-11-06).
- It has no lesson count. Adding one needs a new stored field, a change to
  the Go query, and an edit to the contract at
  `specs/1-mvp/012-web-client/contracts/content-api.md:32`.

**Options.**
- (a) Show card counts from the existing `cards` field.
- (b) Add a lesson count to the manifest.
- (c) Fetch every track's bundle and count its lessons.

**Answer (owner, 2026-11-07): (a), card counts.** Lesson counts show on
each track page, where the outline is loaded anyway.

**Consequence.**
- No change to the API or its contract.
- The track catalogue reads "402 cards", not "34 lessons".
- The count includes every launch card, not just the goal's covered set.
  That suits a list that includes tracks the learner has not added.
- Option (c) would fetch about 0.5 MB per track just to draw a list
  (verified: `specs/1-mvp/012-web-client/contracts/content-api.md:44-45`,
  example sizes 468,943 and 507,165 bytes, 2026-11-06).

### 4. How does the lesson outline reach the client?

**Evidence.**
- A track bundle is `{version, bank_version, tracks:[slug], cards}`
  (verified: `scripts/bank_bundle.py:188`, 2026-11-06).
- Lesson titles and domains exist only in the bank (FR-002).
- Bundles are rebuilt only when the owner publishes a change set (verified:
  `scripts/bank.py:506-551`, 2026-11-06).
- Only the owner can publish, from their own shell, with
  `BANK_PUBLISH_URL` (verified: `scripts/bank.py:488-490`, 2026-11-06).
- Nothing has been published yet (verified, 2026-11-06):
  - `content/changes/` holds 41 change sets;
  - there is no `content/changes/published.log`;
  - `git log` has no `Publish cs-` commit.

**Options.**
- (a) Add an optional `lessons` array to each track bundle, with one entry
  per listed lesson (level, lesson number, title, domain). FR-001's per-card
  `difficulty` ships in the same change.
- (b) Add a new outline endpoint to the API.
- (c) Ship the outline inside the web build.

**Answer (owner, 2026-11-07): (a).**
- `scripts/bank_bundle.py` emits `lessons` and `difficulty`.
- Two contracts are updated in place: the 001 bundle contract
  (`specs/1-mvp/001-daily-loop/contracts/content-bundle.md`) and the 012
  content API contract.
- The owner runs the publish.

**Consequence.**
- No new route. The outline is versioned with the cards and works offline.
- The bundle change has to land before the owner's first publish (the
  infrastructure step in ADR-0021:16-18), or else before the next one. Either
  way, the publish must come before the 016 deploy.
- Bundles grow by the size of the outline (assumed small: about 30 lessons
  × 4 short fields per track; cost if wrong: a slightly slower first fetch).
- The mobile `content.json` gains the same fields. Mobile ignores them,
  because it casts the JSON to `Bundle` without validating it (verified:
  `apps/mobile/App.tsx:27`, 2026-11-06).

### 5. How does "XP never drops" hold across restores and difficulty edits?

**Evidence.**
- If XP were replayed with current difficulties, it would fall whenever a
  publish lowered a difficulty or retired a card.
- The rules must not run on the server (owner decision 6).
- The server stores no difficulty and no XP outside the content tables
  (verified: in `api/db/migrations/`, only `00002_content.sql` mentions
  difficulty or XP, 2026-11-06).

**Options.**
- (a) Each install fixes an answer's XP the first time it counts it. The
  figures shown never go below the last ones shown on that install, and
  that includes after Keep which. A restore onto a new install rebuilds XP
  from the kept log with current difficulties.
- (b) Option (a), plus syncing each answer's XP as an opaque number. The
  server stores the number and never computes it. This changes the 003
  sync and export contracts.

**Answer (owner, 2026-11-07): (a).** Owner rule 3 ("XP never drops") means
"never drops on one install".

**Consequence.**
- No server change and no contract change.
- Suppose a learner restores onto a new install after a difficulty edit.
  Their total there can differ from the old install's by the size of that
  edit.
- Option (b) keeps totals identical across installs. Its cost is an API
  migration inside a launch-gated feature.

### 6. What is the track catalogue called?

**Evidence.**
- "Track map" is "the browsable view of a track", one track (verified:
  `CONTEXT.md:45-46`, 2026-11-06). So the term fits `/tracks/:slug`, not the
  list of every track.
- "Tracks" is already the title of the settings screen and of its Profile
  row (verified: `apps/web/src/app/router.tsx:49`,
  `docs/design/copy/en.json:117,127`, 2026-11-06).
- No glossary term names a list of every track.

**Options.**
- (a) Name the row and the page heading "All tracks". The settings screen
  stays "Tracks".
- (b) Rename the settings screen "Your tracks", and name the catalogue
  "Tracks".
- (c) Add a glossary term first, through a grill.

**Answer (owner, 2026-11-07): (a).** "Track map" stays the name of each
track page, as CONTEXT.md defines it.

**Consequence.**
- One new copy key, and no rename of a screen that already passed the 014
  review.
- Profile shows "All tracks" directly above "Tracks". The two names are
  close, but they say what each row holds.
- Whichever name is chosen, CONTEXT.md should gain an entry for it
  (Conflicts, item 12).

## Dependencies and cut order

- **Content pipeline, before the deploy.**
  - FR-001 and FR-002 (question 4).
  - This touches `scripts/bank_bundle.py`, the core `Card` and `Bundle`
    types, and the 001 and 012 contracts.
  - Then the owner runs a publish. Agents never hold `BANK_PUBLISH_URL`
    (CLAUDE.md, "Out of the spec flow").
- **The 014 gate tooling, reused as it is:**
  - the lint rule;
  - the copy test;
  - `apps/web/test/kit/catalogue.test.ts`;
  - `apps/web/review/run.mjs`.
- **015 Practice** supplies the Practice XP amount later. 016 does not wait
  for it.
- **017 Session panel** builds on the track pages after the checkpoint.
- **Cut order.** This is ADR-0021 as amended by ADR-0023 (verified:
  ADR-0023:18-19, 2026-11-06). First to go:
  1. 016 Track map and XP
  2. Practice
  3. motion polish beyond the core loop
  4. every track except the 3 most complete

  If the owner has not recorded a pass for 016 by 2026-12-13, 016 is cut
  from the launch build (AC-38). It may ship later, during the beta.

## Assumptions

- **The reviewer tooling covers the new routes.** The 014 reviewer script
  and the `/kit` test pick up the new routes once their states are listed in
  `states.md` and in the kit (assumed from 014 T061 and
  `apps/web/test/kit/catalogue.test.ts`; cost if wrong: a small edit to the
  script).
- **Fetching one un-added track's bundle is fast enough on the Preview.** A
  bundle is about 0.5 MB of JSON, served gzip-compressed (assumed from the
  contract's example sizes; cost if wrong: the un-added page needs a loading
  state, which the layout-shift check then measures).

## Conflicts with earlier docs and code

This spec edits none of these files. Each item lists the current text and
the change it needs, for the owner, or for the 016 plan where noted.

1. **ADR-0021, cut order.**
   - Current (verified: `docs/adr/0021-web-is-the-beta-launch-client.md:38-40`,
     2026-11-06): "Cut order, first to go: Practice, motion polish beyond
     the core loop, every track except the 3 most complete."
   - Change to: "Cut order, first to go: 016 Track map and XP, Practice,
     motion polish beyond the core loop, every track except the 3 most
     complete (amended by ADR-0023)."
2. **stage.md, scope "In".**
   - Current (verified: `specs/1-mvp/stage.md:43-50`, 2026-11-06): the list
     names the web client as the launch client, and Practice as "shipped
     during the beta when ready". It has no Track map and no XP.
   - Change: add this bullet. "**Track map and XP** (016, ADR-0023):
     browsable tracks with Progress, and XP on Done, Profile and the map.
     Web only. Aims for launch, first in the cut order, may ship during the
     beta."
3. **stage.md, cut order.**
   - Current (verified: `specs/1-mvp/stage.md:82-89`, 2026-11-06): "1.
     Practice / 2. motion polish beyond the core loop / 3. every track
     except the 3 most complete", citing ADR-0021.
   - Change: insert "1. Track map and XP (016)", renumber the rest, and cite
     "(ADR-0021, amended by ADR-0023)". The never-cut sentence at lines
     88-89 stays as it is.
4. **stage.md:157-159 is stale.**
   - Current (verified: `specs/1-mvp/stage.md:157-159`, 2026-11-06):
     "`012-web-client`: … After beta launch, before the checkpoint; second
     in the cut order."
   - It is stale because ADR-0021 made the web client the beta launch
     client and put the web daily loop on the never-cut list (verified:
     `docs/adr/0021-web-is-the-beta-launch-client.md:16-20,37`;
     `specs/1-mvp/stage.md:43,88`, 2026-11-06).
   - Change to: "The beta launch client (ADR-0021); never cut."
5. **stage.md:164-165, the 015 entry.**
   - Current (verified: `specs/1-mvp/stage.md:164-165`, 2026-11-06): "Ships
     during the beta; first in the cut order."
   - Change: "second in the cut order". Also add entry 15
     (`016-track-map`, first in the cut order) and entry 16
     (`017-session-panel`, after the checkpoint).
6. **ADR-0022:7-9.**
   - Current (verified:
     `docs/adr/0022-practice-catalogue-runs-in-the-browser.md:7-9`, working
     tree, 2026-11-06): Practice is "first in the cut order (ADR-0021)".
   - This file has uncommitted edits, so it is left to the owner.
   - Change to: "second in the cut order (ADR-0021, amended by ADR-0023)".
7. **ADR-0013:7-8.**
   - Current (verified: `docs/adr/0013-content-bundles-served-by-api.md:7-8`,
     2026-11-06): "a client fetches the bundles of the learner's active
     tracks".
   - 016 also fetches bundles of tracks that are not active:
     - when the page of an un-added track opens (FR-004);
     - once, to replay old reviews (question 1).

     The endpoint and the offline loop are unchanged.
   - Change: add a consequence line. "Track map pages (016) may fetch a
     non-active track's bundle for display, or to rebuild XP. Sessions still
     use active tracks only."
8. **ADR-0023 and ADR-0021: the tension of shipping during the beta.**
   Recorded here, not reopened.
   - ADR-0021 rejected launching early with the old design because "a UI
     changing mid-cohort would muddy the kill-limit numbers" (verified:
     `docs/adr/0021-web-is-the-beta-launch-client.md:47-48`, 2026-11-06).
   - ADR-0023 rejected the map as home page because it "changes a never-cut
     core screen before launch" (verified: ADR-0023:34-35, 2026-11-06). It
     deferred the panel partly because of a mid-beta change to the core
     loop (ADR-0023:21-23).
   - 016 adds a line to Done, and figures and a row to Profile. Both are
     never-cut screens (verified:
     `docs/adr/0021-web-is-the-beta-launch-client.md:21-22,37`,
     2026-11-06). Yet ADR-0023:18 lets 016 ship during the beta.
   - The "Shipping during the beta" edge case records the ship date for the
     005 report. No file needs editing; the owner may want to weigh this
     when choosing whether to cut 016.
9. **`content/SCHEMA.md:206` versus the code.**
   - The doc says "the FSRS scheduler seeds initial difficulty from it". In
     the code, every card starts from `createEmptyCard`, with no difficulty
     (verified: `content/SCHEMA.md:206`, `packages/core/src/fsrs.ts:6-8`,
     2026-11-06).
   - This is outside 016, which uses difficulty only for XP and changes no
     scheduling. The owner decides whether the sentence or the scheduler
     changes.
10. **`CONTEXT.md:23` (Domain, *Avoid*).**
    - It says "the content files' `track:` field means this, not a track".
      But the bank lesson's `track` field is the skill slug (verified:
      `content/SCHEMA.md:58`, 2026-11-06), and so is a bundle card's `track`
      (verified: `packages/core/src/bundle.ts:11`,
      `scripts/bank_bundle.py:58-62`, 2026-11-06).
    - The note describes the frozen markdown files. CONTEXT.md has
      uncommitted edits, so it is left to the owner.
    - Change: limit the note to the frozen markdown, or drop it.
11. **`CONTEXT.md:58` (Progress).**
    - It says Progress "only goes up, except when a publish adds cards or
      the learner changes goal" (verified: `CONTEXT.md:57-58`, 2026-11-06).
      Retiring a met card lowers it as well (AC-22).
    - CONTEXT.md is left to the owner.
    - Change to: "except when a publish adds or retires cards, or the
      learner changes goal".
12. **CONTEXT.md has no term for the list of every track.**
    - The track catalogue is a new learner-facing concept, and CLAUDE.md
      "Grooming" sends new terms into CONTEXT.md.
    - CONTEXT.md is left to the owner.
    - Change: add an entry for the name chosen in question 6, for example:
      "**Track catalogue**: the list of every track a learner can browse,
      whether active or not. _Avoid_: Library, course list."

## Claims

Every load-bearing claim is tagged inline. The main thread re-read every
verified citation on 2026-11-06. The table lists the assumptions that would
have cost real time if wrong, and the checks that settled them.

| Claim | Status |
| --- | --- |
| A publish is still to come, so the bundle change can ride it | Verified: 41 change sets in `content/changes/`, no `published.log`, no `Publish cs-` commit in `git log`, 2026-11-06 |
| Mobile tolerates new bundle fields | Verified: `apps/mobile/App.tsx:27` casts `content.json` to `Bundle` with no validation, 2026-11-06 |
| No client code reads `also` | Verified: `packages/core/src/bundle.ts:9-41` has no `also`; a search of the core, app, store, web and mobile sources finds no read, 2026-11-06 |
| The server holds no XP or difficulty outside the content tables | Verified: only `api/db/migrations/00002_content.sql` mentions either, 2026-11-06 |
| Bundles are rebuilt only at publish | Verified: `scripts/bank.py:506-551`, 2026-11-06 |
| About 30 lessons per track, for bundle growth | Assumed from the local draft, one source only; cost if wrong: a slightly slower first fetch |
| No review pruning | Assumed from a search of the store and API queries; cost if wrong: some old reviews earn no XP |
