# Feature Specification: Goal Picker

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-27

**Status**: Approved 2026-09-27

**Input**: `specs/1-mvp/stage.md` candidate feature 002: "onboarding, skill
selection, and a Learn/Refresh/Polish goal per skill."

Terms (learner, skill, track, active track, goal, daily session, day 0,
week-1 completion) follow [`CONTEXT.md`](../../../CONTEXT.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pick skills and goals on first launch (Priority: P1)

A new learner opens the app for the first time. Before any card, they see the
tracks on offer, pick one or more, and for each one choose Learn, Refresh or
Polish. Then their first daily session starts straight away.

**Why this priority**: until this exists, every learner gets the development
default (Go, Refresh). The loop from 001 can't serve a real learner without
it, and onboarding is the first part of week-1 completion.

**Independent Test**: fresh install, pick Kubernetes with Learn, and confirm
the first card is a Kubernetes L1 card, reached without any account or network.

**Acceptance Scenarios**:

1. **Given** a fresh install, **When** the app opens, **Then** the learner sees
   the track list, not a card, and no account or sign-in is asked for.
2. **Given** the track list, **When** the learner looks at it, **Then** it shows
   exactly the 12 launch tracks and no retired or held track.
3. **Given** the learner selects a track, **When** they continue, **Then** they
   must choose Learn, Refresh or Polish for it, each shown with its one-line
   meaning from `CONTEXT.md` ("new to me", "knew it once, decayed", "use it
   daily, keep it sharp"). No goal is preselected.
4. **Given** every selected track has a goal, **When** the learner confirms,
   **Then** today's daily session is built from those active tracks and its
   first card is shown.
5. **Given** Learn is chosen for a track, **When** its first new card appears,
   **Then** it is from L1; for Refresh from L2, for Polish from L3 (001 FR-012).

---

### User Story 2 - Change a goal later (Priority: P2)

A learner finds Refresh too easy or too hard for a track and switches its goal.

**Why this priority**: a goal picked in the first minute is a guess. Being
stuck with the wrong level is a quiet reason to quit in week 1.

**Independent Test**: with Go on Refresh and some cards answered, switch Go to
Polish, advance to the next day, and confirm new Go cards start at L3.

**Acceptance Scenarios**:

1. **Given** an active track, **When** the learner opens the profile menu and
   then tracks (FR-012), **Then** they can change its goal to either of the
   other two.
2. **Given** a goal change, **When** the next daily session is built, **Then**
   new cards for that track follow the new goal's start level and intent filter.
3. **Given** a goal change, **When** cards already introduced fall below the new
   start level, **Then** they keep coming back when due (Decision 2).

---

### User Story 3 - Add or remove a track later (Priority: P2)

A learner adds a second skill after a week, or drops one they no longer need.

**Why this priority**: the product promise is "any skill", and learners' needs
change; without this the only way out of a track is reinstalling.

**Independent Test**: add Postgres with Learn, confirm Postgres L1 cards appear
in the next session; remove it, confirm no Postgres card appears in the session
after that; add it back, confirm earlier Postgres progress is kept.

**Acceptance Scenarios**:

1. **Given** fewer than 3 active tracks (Decision 1), **When** the
   learner adds a track and chooses a goal, **Then** it becomes active from the
   next daily session.
2. **Given** the cap is reached, **When** the learner tries to add a track,
   **Then** the app says the cap is reached and offers to remove one; nothing is
   added silently.
3. **Given** more than one active track, **When** the learner removes one,
   **Then** none of its cards appear in later sessions.
4. **Given** only one active track, **When** the learner tries to remove it,
   **Then** the app refuses; a learner always has at least one active track.
5. **Given** a removed track is added back, **When** sessions are built,
   **Then** its earlier card states resume on their old schedule, overdue
   cards included (Decision 3).

---

### Edge Cases

- **Today's session is already built.** A session's card list is fixed when
  built (`data-model.md:44`). Changes to tracks or goals take effect from the
  next local day's session; today's session is left as it is, answered or not.
  First-launch onboarding is the exception: no session exists yet, so it is
  built on confirm.
- **App killed during onboarding.** Nothing is saved until the learner
  confirms; the next launch starts onboarding again.
- **Existing installs with the dev default.** Builds made during 001 have
  `go`/`refresh` seeded (`apps/mobile/src/db.ts:39-41`). There is no real
  learner on them, so 002 removes the seed and a one-time database migration
  clears it on existing installs, which then open onboarding with their review
  history kept. No reinstall.
- **A track is retired after a learner picked it.** Its cards stop being
  scheduled (ADR-0003 retire-on-rot). If it was the learner's only active
  track, onboarding opens again so they pick another. If today's session was
  built before the retirement, its cards that are no longer in the content
  bundle are skipped; the session never crashes on a missing card.
- **A track runs out of new cards.** It stays active; its due cards keep coming
  (001 behaviour, `packages/core/src/session.ts:52-56` skips exhausted queues).
- **Held tracks.** backend-engineering, frontend-engineering and sre are not in
  the launch bundle (`scripts/build_content.py`, ADR-0003) and never appear in
  the list.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On first launch, the system MUST show onboarding before any card:
  choose one or more tracks, then a goal for each.
- **FR-002**: The track list MUST contain exactly the tracks in the content
  bundle that are not retired.
- **FR-003**: Every active track MUST have exactly one goal: Learn, Refresh or
  Polish. The system MUST NOT preselect or compute a goal (`CONTEXT.md`, Goal).
- **FR-004**: The number of active tracks MUST be at least 1 and at most 3.
- **FR-005**: Learners MUST be able to change a track's goal, add a track and
  remove a track at any time after onboarding.
- **FR-006**: Changes under FR-005 MUST take effect from the next daily session
  built, and MUST NOT alter a session already built.
- **FR-007**: Onboarding MUST work with no network connection and no account.
  Accounts are feature 003.
- **FR-008**: The system MUST store the active tracks on the device, replacing
  the 001 development default, in the order the learner picked them; that order
  sets how new cards alternate between tracks (001 FR-002).
- **FR-009**: The system MUST record each onboarding completion, goal change,
  track add and track remove with a timestamp, so feature 005 can relate goals
  to week-1 completion. Sending the records anywhere is 003/005.
- **FR-010**: The screens MUST use the default Terminal Prestige look and the
  design memory's motion grammar, as 001 FR-014 does.
- **FR-011**: A daily session of at most 12 cards MUST reserve 2 slots for new
  cards. It takes up to 2 eligible new cards first, then due cards (most
  overdue first) up to 12 minus the new cards taken, then fills any open slots
  with more new cards. So a session with a full due backlog holds 10 due and 2
  new when 2 or more new cards are eligible, 11 due and 1 new when exactly one
  is, and 12 due when none is. This replaces 001's due-first rule
  (`packages/core/src/session.ts:91-92`, 001 FR-001).
- **FR-012**: Track settings (FR-005) MUST be reachable from a profile menu,
  opened by an avatar button in the header of every day screen (session, done,
  nothing due). In 002 the menu holds one entry, tracks; later features add
  theirs (reminder time in 004, account in 003).

### Key Entities

- **Active track**: a track the learner works on, its goal, and its position in
  the pick order. Replaces the 001 dev default (`data-model.md:52-58`).
- **Track choice event**: one onboarding completion, goal change, add or remove,
  with its time. Read by 005.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Median time from first app open to the first card on screen is
  under 60 seconds, across at least 5 people other than the builder on a fresh
  install.
- **SC-002**: For every one of the 12 tracks and each of the 3 goals, the first
  new card after onboarding is at the goal's start level and passes the 001
  eligibility rules. Checked automatically over all 36 combinations.
- **SC-003**: After a track is removed, 30 simulated days of sessions contain no
  card from it. Checked automatically.
- **SC-004**: On a simulated day with 12 or more due cards and 2 or more
  eligible new cards across the active tracks, the session holds exactly 2 new
  cards and the 10 most overdue due cards. Checked automatically.

## Decisions

Settled by the user on 2026-09-27.

1. **Cap on active tracks: 3.** Trade-off: fewer skills at once, in exchange
   for a daily review load that stays inside a 12-card session.
2. **Goal change keeps cards below the new start level.** Already-introduced
   cards keep coming back when due; only new cards follow the new goal.
   Trade-off: a Polish learner still sees some L2 reviews for a while.
3. **Re-adding a removed track resumes its old schedule.** `card_state` is kept
   (no `DELETE` in `apps/mobile/src/db.ts`). Trade-off: a learner returning
   after months meets a backlog of overdue reviews, in exchange for keeping
   their history and the review log 005 reads.
4. **Due cards stay pooled across tracks, most overdue first**
   (`packages/core/src/session.ts:72-75`). Trade-off: one heavy track can fill
   the due slots of a day; revisit with 005 data.
5. **Onboarding target: median under 60 seconds from first open to first card**
   (SC-001). Trade-off: no placement test, skill quiz or explainer carousel,
   in exchange for a short first step into day 0.
6. **2 slots reserved for new cards per session** (FR-011, SC-004). Trade-off:
   a large backlog clears more slowly, in exchange for learning never stalling.

## Non-goals

- Accounts, sign-in and sync (003). The work email field (006).
- A placement test or computed goal. The learner chooses (`CONTEXT.md`, Goal).
- Picking non-tech skills, held tracks or new tracks (stage.md, Out; ADR-0003).
- Choosing a push reminder time. That is 004.
- Reordering active tracks after onboarding.
- Choosing a session size or daily card count.

## Assumptions

- **No account in onboarding.** Assumed: 003 adds accounts later without making
  the learner redo onboarding.
- **Pick order is good enough for alternation.** Assumed: learners don't need to
  reorder tracks; the first pick leads.
- **Changes apply from the next day.** Assumed: learners accept that a change
  made today shows tomorrow. It keeps today's fixed session intact.
- **Goal is per track, not per domain.** Assumed, following `CONTEXT.md`
  (Goal is declared per skill).

## Conflicts with stale docs

- `README.md:116` puts multi-track out of the MVP and `README.md:102` allows one
  track only. Superseded by ADR-0003 (all 12 tracks ship).
- `README.md:83` and `README.md:114` list a "daily goal". That is a daily card
  target, not the Learn/Refresh/Polish Goal; the MVP fixes the session at 12
  cards and has no daily-goal setting.
- `README.md:103` asks to capture employer and role at signup. stage.md keeps
  only an optional work email, domain stored (006), and there is no signup in
  002.

## Claims

| Claim | Status |
| --- | --- |
| The launch bundle holds 12 tracks, 4,417 cards (agentic-engineering 344, ai-fundamentals 342, algorithms 354, aws-cloud 356, data-intensive 335, go 336, kubernetes 354, linux 596, nestjs 354, postgres 354, rust 342, system-design 350) | Verified 2026-09-29: parsed `apps/mobile/assets/content.json`; linux includes 329 `### Launch` renditions |
| Held tracks are excluded from the bundle | Verified: `scripts/build_content.py` `held` set, commit `8183a3f`, 2026-09-27 |
| The dev default is `go`/`refresh`, seeded when `active_track` is empty | Verified: `apps/mobile/src/db.ts:39-41`, `plan.md:94-95`, 2026-09-27 |
| `active_track` has `track`, `goal`, `position` | Verified: `apps/mobile/src/db.ts:33-37`, `data-model.md:52-58`, 2026-09-27 |
| Due cards fill up to 12 slots before new cards | Verified: `packages/core/src/session.ts:91-92`, 2026-09-27 |
| Due cards are filtered by active track, not goal | Verified: `packages/core/src/session.ts:70-73`, 2026-09-27 |
| New cards alternate across tracks by position | Verified: `packages/core/src/session.ts:43-56`, 2026-09-27 |
| Start levels Learn L1, Refresh L2, Polish L3 | Verified: `packages/core/src/session.ts:24`, 2026-09-27 |
| `card_state` rows are never deleted | Verified 2026-09-27: no `DELETE` in `apps/mobile/src/db.ts` |
| A session's card list is fixed when built | Verified: `data-model.md:44`, 2026-09-27 |
| 2 reserved slots keep new cards flowing under any backlog | Assumed; SC-004 checks it |
| 60 s median first-open-to-first-card is reachable | Assumed; SC-001 checks it |
