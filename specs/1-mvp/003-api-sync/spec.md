# Feature Specification: API and Sync

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-28

**Status**: Approved 2026-09-28

**Input**: `specs/1-mvp/stage.md` candidate feature 003: "Go API, auth, and
review-log sync", within the stage scope item "Go API on Postgres for auth,
review-log sync, the authoritative streak and timezone, and push scheduling"
(`stage.md:32-33`).

Terms (learner, track, active track, goal, daily session, daily session done,
day 0, beta cohort, D30 active, week-1 completion) follow
[`CONTEXT.md`](../../../CONTEXT.md).

This feature gives each learner an account and copies their on-device record
to the server. Features 004 (streak, push), 005 (instrumentation) and 006
(payer signals) read what 003 stores. 003 stores the facts they need but does
not compute streaks, schedule pushes or report metrics.

Backend decided by the user on 2026-09-28: Supabase used only as managed
Postgres plus Supabase Auth; the Go API verifies tokens itself and no data
path goes through Supabase's generated API or row-level security
([`research.md`](research.md), "Recommendation"). Requirements below name
behaviour, not vendor calls, so the plan owns the Supabase specifics.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in without losing anything (Priority: P1)

A learner who has been answering cards without an account is asked to sign in.
They sign in, and everything they have done on the device so far is still
there and now also on the server.

**Why this priority**: signed-in learners' server records are one of the two
sources 005 computes the kill limit from (stage.md, Claims; ADR-0002), and a
learner who loses progress at sign-in is likely to quit in week 1. Cohort
learners do not have to sign in to count; unsigned learners are covered by
005's own source through the install id (FR-017).

**Independent Test**: on a fresh install, finish onboarding and one daily
session with no network. Turn the network on, sign in, and confirm that the
server holds exactly that learner's reviews, session and track events, and
that the app still shows today's session as done.

**Acceptance Scenarios**:

1. **Given** a fresh install, **When** the learner opens the app, **Then**
   onboarding and the first daily session run without an account or network
   (002 FR-001 stays true).
2. **Given** the sign-in prompt (FR-002), **When** the learner signs in with a
   supported method (FR-001), **Then** they return to the screen they were on
   and no on-device review, session, card state or track choice is changed.
3. **Given** a learner signs in, **When** the first sync completes, **Then**
   the server holds every review, daily session and track event recorded on
   the device before sign-in, attributed to that learner.
4. **Given** the learner dismisses the sign-in prompt, **When** they keep
   using the app, **Then** the daily loop works as before, and the prompt
   returns as FR-002 describes.

---

### User Story 2 - Answers reach the server without the learner doing anything (Priority: P1)

A signed-in learner answers cards on a train with no signal. Later that day the
phone reconnects and the answers appear on the server. The learner never sees a
sync button or a sync error.

**Why this priority**: D30 active and week-1 completion depend on the server
knowing each daily session done on the right local day. Missing or duplicated
rows produce a wrong verdict (stage.md, Risks: "Metric correctness").

**Independent Test**: signed in, turn off the network, finish a daily session,
kill the app, turn the network on, reopen. Confirm the server has the 12
reviews once each and the session with its done time. Repeat the upload
(simulated retry) and confirm the server row counts do not change.

**Acceptance Scenarios**:

1. **Given** a signed-in learner and no network, **When** they answer cards,
   **Then** answering behaves exactly as with network: no spinner, no error,
   no delay.
2. **Given** unsynced records on the device, **When** the network returns while
   the app is open or at the next app open, **Then** the records are uploaded
   without learner action.
3. **Given** a batch was uploaded but the device never received the
   confirmation, **When** the device uploads the same batch again, **Then** the
   server stores each record once (FR-008).
4. **Given** a review is overruled ("I was right", 001 FR-005) after it was
   synced, **When** the next sync runs, **Then** the server's copy of that
   review shows the pass and the overrule.

---

### User Story 3 - Restore on a new phone (Priority: P2)

A learner replaces their phone or reinstalls the app. They sign in and pick up
where they left off: same active tracks and goals, same cards due, same record
of past days.

**Why this priority**: a lost streak or a reset schedule is a strong reason to
quit, but it happens to few learners during an 8-week cohort window, so it
ranks below getting data to the server at all.

**Independent Test**: on device A, run 3 simulated days of sessions and sync.
Install on device B, sign in, and confirm that B's active tracks, goals and
per-card due dates match A's, and that B builds the same next session A would.

**Acceptance Scenarios**:

1. **Given** a fresh install, **When** the learner chooses to sign in with an
   existing account instead of starting onboarding, **Then** their active
   tracks, goals, reviews, daily sessions and track events are downloaded.
2. **Given** the download finishes, **When** the next daily session is built,
   **Then** card states are the ones rebuilt on the device by replaying the
   downloaded reviews through `core` (FR-011), not values computed by the
   server.
3. **Given** a fresh install that has already done onboarding without an
   account, **When** the learner signs in to an account that already has data,
   **Then** the app asks which to keep before changing anything (FR-012).

---

### User Story 4 - Sign out and delete the account (Priority: P3)

A learner signs out, or deletes their account and all their server data from
inside the app.

**Why this priority**: required for store listing if the app offers account
creation (assumed, see Claims), and for privacy, but used by few learners.

**Independent Test**: create an account, sync a day, delete the account from
the profile menu, and confirm the server holds no rows for that learner and
the same sign-in method creates a new, empty account.

**Acceptance Scenarios**:

1. **Given** a signed-in learner, **When** they sign out from the profile menu,
   **Then** unsynced records are uploaded first if the network allows, the
   learner is told if some could not be, and all on-device data is kept. The
   daily loop continues unchanged.
2. **Given** a learner signed out, **When** they sign in again to the same
   account, **Then** they continue on the same local record and any records
   still unsynced are uploaded; signing in to a different account that has data
   follows FR-012, and no learner batch reaches that account until it is linked
   and the learner's FR-012 choice is recorded.
3. **Given** a signed-in learner, **When** they confirm account deletion,
   **Then** the server immediately and permanently deletes their account and
   every row attributed to them, and the app returns to the fresh-install
   state.

---

### Edge Cases

- **Travel and timezone change.** The device's current IANA timezone decides
  "today" (001 edge case "Timezone change mid-day";
  `apps/mobile/App.tsx:34-37`). Each daily session and review is uploaded with
  its `local_day` as recorded on the device; the server never recomputes a
  local day from a timestamp. The learner's current timezone on the server is
  updated whenever it changes (FR-013).
- **Wrong device clock.** `answered_at` is the device clock and cannot be
  trusted absolutely. The server also stores when it received each record, so
  005 can detect clock skew. The server does not reject records for skew.
- **Two devices signed in at once.** Out of scope as a supported flow (see
  Non-goals). If it happens, both devices' records are stored, none are lost,
  and duplicates follow FR-009. Card state may diverge between the devices.
- **Answer on the same card and day on two devices.** The server keeps the
  earlier `answered_at` as the review for that card and day and stores the
  other as a duplicate that 005 ignores (FR-009).
- **Sign-in token expires while offline for weeks.** The daily loop keeps
  working. On reconnect the app refreshes the session if the provider allows,
  otherwise asks the learner to sign in again, then uploads everything queued.
- **Account deleted while another install still holds data.** That install's
  next upload is rejected as unauthenticated; the app signs out and keeps
  working locally.
- **Server down or API version too old.** The daily loop is unaffected. The
  app retries with back-off. If the server says the app version is no longer
  supported, sync stops and the learner sees an "update the app" notice; the
  loop keeps working.
- **Content bundle changed between answer and upload.** Each review is
  uploaded with the content bundle version it was answered under
  (`packages/core/src/bundle.ts:45-49`), so a later retire-on-rot decision
  (ADR-0003) can find reviews of a changed question.
- **Existing installs from 001/002.** Their review and track-event rows have
  only device-local integer ids (`apps/mobile/src/db.ts:18`, `:45`). They are
  given globally unique ids once, before their first upload (FR-007).

## Requirements *(mandatory)*

### Functional Requirements

**Accounts**

- **FR-001**: A learner can create an account and sign in with the supported
  methods: email one-time code, native Sign in with Apple, and native Google
  sign-in (decided 2026-09-28; `research.md:97-101`).
- **FR-002**: The app first asks the learner to sign in right after their
  first daily session done. The prompt can be skipped. Until the learner signs
  in, it is shown again at most once per local day, after that day's daily
  session done. Onboarding never asks for an account (002 FR-001, SC-001), and
  signing in is also available at any time from the profile menu.
- **FR-003**: Signing in never blocks, pauses or resets the daily loop. The
  loop works identically for a learner who never signs in.
- **FR-004**: Sign-in credentials are stored only in the platform's secure
  storage, not in the app database or plain app storage.
- **FR-005**: The API accepts a request only with a valid, unexpired token from
  the chosen identity provider, verified by the API itself, and serves or
  changes only rows belonging to the token's learner.
- **FR-006**: A signed-in learner can sign out and can delete their account
  from the profile menu (002 FR-012). Sign-out keeps all on-device data.
  Deletion is an immediate hard delete of the account and every server row
  attributed to the learner; nothing is kept in a soft-deleted or recoverable
  state.

**Sync**

- **FR-007**: Every record that syncs has an id generated on the device that is
  unique across all devices and learners, fixed at creation and never reused.
  Rows created before 003 get one before their first upload.
- **FR-008**: Upload is idempotent. Sending a record the server already holds,
  unchanged, has no effect. The device marks a record synced only after the
  server confirms it.
- **FR-009**: Reviews are append-only on the server, with one exception: an
  overrule may change a review's `verdict` from `fail` to `pass` and its
  `overruled` flag from 0 to 1, and never the reverse (matches the only
  on-device update, `apps/mobile/src/db.ts:252-271`). When two reviews for the
  same learner, card and local day reach the server, the one with the earlier
  `answered_at` is the review of record and the other is kept, flagged as a
  duplicate.
- **FR-010**: These records sync, with at least the fields listed:
  - **Review**: card id, track, local day, answered at, verdict, overruled,
    self-graded, time taken, content bundle version.
  - **Daily session**: local day, card ids, created at, done at, and the IANA
    timezone the session was built in. `done_at` is set once and never
    cleared.
  - **Track event**: kind, track, old goal, new goal, at, local day
    (`apps/mobile/src/db.ts:44-52`).
  - **Active tracks and goals**: the current set, with position.
- **FR-011**: Card state (FSRS) is never computed on the server. On restore,
  the device rebuilds card state by replaying the learner's reviews of record,
  in `answered_at` order, through `core` (stack rule, `CLAUDE.md`; FSRS in TS
  only).
- **FR-012**: When a device with local data signs in to an account that already
  has data, the app shows both (days done, active tracks) and the learner
  picks one to keep; nothing is merged or overwritten silently.
- **FR-013**: The server holds the learner's current IANA timezone and the
  history of changes to it, each with the time it took effect. The device
  sends its timezone at every sync where it differs from the last one sent.
- **FR-014**: Sync runs in the background of normal use: at app open, when the
  network returns while the app is open, and after a daily session is done.
  It never delays showing or answering a card.
- **FR-015**: The server records, for every stored record, when it was received,
  and for every learner, the app version and platform of their last sync.

**Hand-offs**

- **FR-017**: On first launch the app creates a random install id, stored on
  the device, never derived from device or personal identifiers, and kept
  across sign-in and sign-out. Every upload carries it, and the server links it
  to the learner at sign-in. Every 003 upload requires an account, so 003
  uploads nothing account-free; 005 adds account-free install-only done
  records keyed by the install id, and joins them to a learner's records
  through this link without double counting a day.

- **FR-016**: The server schema leaves room for, but 003 does not build: the
  authoritative streak and push token and schedule (004), metric queries and a
  second analytics source (005), and the work email domain and fake-door taps
  (006).

### Key Entities

- **Learner account**: one per learner. Identity comes from the provider; the
  API keeps its own learner row keyed by the provider's user id.
- **Review (server copy)**: the synced copy of an on-device review, plus its
  global id, bundle version, received time and duplicate flag.
- **Daily session (server copy)**: one per learner and local day, with its
  timezone and done time. The source for daily session done, day 0, D30 active
  and week-1 completion in 004 and 005.
- **Track event (server copy)**: the synced goal and track changes.
- **Timezone change**: learner, IANA zone, effective from.
- **Install**: a random install id, linked to at most one learner at a time
  (FR-017).

## Success Criteria *(mandatory)*

- **SC-001**: For a scripted 30-day on-device history of a learner with 3
  active tracks, a full sync followed by a restore on a fresh install produces
  identical card states, active tracks, goals, and daily sessions done. Checked
  automatically.
- **SC-002**: Uploading the same 30-day history 3 times, including a retry
  after a dropped confirmation, leaves the server with exactly the row counts
  of one upload. Checked automatically.
- **SC-003**: With the network off, the time from submit to verdict on the AVD
  is the same as with the network on (within 50 ms at the median over 20
  answers). Checked on device.
- **SC-004**: Records answered offline reach the server within 60 seconds of
  the network returning while the app is open. Checked on device.
- **SC-005**: A request with no token, an expired token, or another learner's
  token cannot read or change any learner's rows. Checked automatically
  against the API.
- **SC-006**: From the server data alone, the list of local days with a daily
  session done for each learner matches the device's list for the scripted
  history, across a timezone change and a DST transition. Checked
  automatically.
- **SC-007**: After account deletion, a query for the learner's id returns no
  rows in any learner-owned table. Checked automatically.

## Decisions

Settled by the user on 2026-09-28.

1. **Backend: Supabase as managed Postgres plus Auth only.** Trade-off:
   identity depends on Supabase's token issuer, in exchange for about a day of
   auth wiring instead of a hand-built auth (`research.md:264-286`).
2. **Sign-in methods: email one-time code, Apple, Google** (FR-001).
3. **Sign-in prompt after the first daily session done, skippable, at most once
   per day** (FR-002). Trade-off: fewer learners sign in on day 0, in exchange
   for keeping onboarding account-free and under 60 seconds (002 SC-001).
4. **Sign-out keeps local data** (FR-006). Trade-off: on a shared device the
   next person sees the previous learner's progress, in exchange for never
   losing unsynced answers at sign-out.
5. **Account deletion is an immediate hard delete** (FR-006). Trade-off: no
   undo, and 005 loses that learner's history for the checkpoint.
6. **Cohort learners do not have to sign in to count** (FR-017). Trade-off:
   005 needs a second source that covers unsigned learners; 003 only supplies
   the install id that joins it to server records.

## Non-goals

- Streak computation, streak freeze, push tokens and push scheduling (004).
- Metric queries, dashboards and the second analytics source (005).
- Work email domain capture and fake-door taps (006).
- Real-time multi-device use, live merging of card state across devices.
- Server-side FSRS or any server-built daily session.
- Guest-to-account merging beyond the explicit choice in FR-012.
- Serving the content bundle; owned by `012-web-client` on the 010 question
  bank (ADR-0013).
- Web sign-in or any web client; owned by `012-web-client` (ADR-0011).
- Account recovery beyond what the identity provider offers.

## Assumptions

- **A learner uses one phone at a time.** Assumed; two devices at once is
  tolerated, not supported.
- **Replaying reviews through `core` reproduces card state exactly.** Assumed:
  `card_state` is derived only from reviews via `schedule` and overrule
  recomputes from `card_before` (`apps/mobile/src/db.ts:226-234`,
  `:265-267`). SC-001 checks it.
- **A share of cohort learners will never sign in.** Assumed; that is why
  FR-017 hands their counting to 005 instead of making sign-in required.
- **The on-device `local_day` is correct.** Assumed: it is computed from the
  device's own zone at answer time (`packages/core/src/day.ts:14-16`), so the
  server trusts it rather than recomputing.
- **The API stays thin.** It stores and returns records and verifies tokens.
  It holds no scheduling logic (`docs/idea.md:105-113`).

## Conflicts with stale docs

- `README.md:103` says to capture employer and role at signup. stage.md keeps
  only an optional work email with the domain stored, in 006; 003 captures
  neither.
- `README.md:41` says "no signup wall to start". This spec agrees (FR-002,
  FR-003), but note that README's reason (B2B lead capture) is no longer the
  MVP goal; the reason here is onboarding speed and week-1 completion.

## Claims

| Claim | Status |
| --- | --- |
| On-device `review` columns: id (autoincrement), card_id, local_day, answered_at, verdict, overruled, self_graded, ms_taken, card_before | Verified: `apps/mobile/src/db.ts:17-27`, 2026-09-28 |
| `review` has no track column; `card_state` has one | Verified: `apps/mobile/src/db.ts:9-27`, 2026-09-28 |
| On-device ids are device-local integers, not globally unique | Verified: `AUTOINCREMENT` at `apps/mobile/src/db.ts:18`, `:45`, 2026-09-28 |
| The only review update is an overrule, fail to pass, typed input only | Verified: `apps/mobile/src/db.ts:259-271`; `001-daily-loop/data-model.md:36-37`, 2026-09-28 |
| One review per card per local day on a device | Verified: duplicate check `apps/mobile/src/db.ts:204-209`, 2026-09-28 |
| `session` stores local_day, card_ids, created_at, done_at; no timezone | Verified: `apps/mobile/src/db.ts:29-34`, 2026-09-28 |
| `track_event` kinds: onboarding_complete, goal_change, track_add, track_remove | Verified: `apps/mobile/src/db.ts:44-52`, 2026-09-28 |
| "Today" is decided by the device's current IANA zone, re-read on every foreground | Verified: `apps/mobile/App.tsx:34-37`, `:52-55`, 2026-09-28 |
| The content bundle carries a `version` | Verified: `packages/core/src/bundle.ts:45-49`; top-level keys of `apps/mobile/assets/content.json` are `version, tracks, cards`, 2026-09-28 |
| No auth or secure-storage package is installed in the app yet | Verified: `apps/mobile/package.json` dependencies, 2026-09-28 |
| Backend is Supabase as Postgres plus Auth only, Go API verifying JWTs from JWKS | Verified: `research.md:264-286`; decided by the user 2026-09-28 |
| Email one-time code, native Apple and native Google sign-in have documented Expo paths on Supabase | Verified in research: `research.md:97-101` (sources cited there), 2026-09-27 |
| Kill-limit metrics can be computed from server review logs plus a second source | Assumed (`stage.md:183`); 005 owns it, and must cover unsigned learners (FR-017) |
| Apple requires in-app account deletion when accounts can be created | Assumed; verify against the App Store Review Guidelines in `plan.md` |
| Replaying reviews through `core` reproduces card state exactly | Assumed; SC-001 checks it |
