# Feature Specification: Payer Signals

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-29

**Status**: Approved 2026-09-29 (the owner pre-approved the spec, plan and
tasks chain in writing on 2026-09-29)

**Input**: `specs/1-mvp/stage.md` candidate feature 006: "fake-door cards and
work email capture", within the stage scope item "Payer signals: a 'Pro'
fake-door card and a 'Bring your team' fake-door card. A tap is logged and
shows 'coming soon — want an invite?' with an optional email field. No price
is shown. Optional work email at signup; only the domain is stored." The
stage lists payer signals among the things that are never cut and reports
four figures at the checkpoint (`stage.md`, "Payer signals reported at the
checkpoint"); none of them is a pass/fail gate.

Terms (learner, install, client, individual subscriber, team, payer signal,
daily session done, day 0, beta cohort, checkpoint, skin) follow
[`CONTEXT.md`](../../../CONTEXT.md).

What 005 and 011 already provide, and 006 builds on rather than repeats:

- 005 defines the three payer-signal records, stores them in the device
  outbox `payer_signal`, sends them with `POST /v1/install/sync` whether or
  not the learner is signed in, keeps them out of PostHog, deletes them with
  the account, and computes the four checkpoint figures (005 FR-021 to
  FR-025, `api/metrics.go` `payerFigures`). 005's handoff note says 006
  records only through `recordFakeDoorTap(door)`, `recordInvite(door, email)`
  and `recordWorkDomain(domain)` in `apps/mobile/src/db.ts`, may lower-case
  on the device but must not rely on case, and adds no PostHog event.
- 011 gives every learner-facing flow a reducer and a hook in the headless
  `packages/app` package, ports for storage, auth and clock, two skins as copy
  maps, and a design guide under `docs/design/` (ADR-0012). 006's cards and
  the work-email step are flows in that package, rendered by each client.

006 owns: where and when each fake door appears, what it says in each skin,
what a tap and an invite email do, where the work email is asked, what counts
as a work domain, what the learner sees afterwards, how they opt out, and the
exact records written. 006 adds no server route, table, column or query.

## Decisions (author, 2026-09-29, under the owner's pre-authorisation)

Each is marked reversible or not. None needs an ADR: every one is a number, a
placement or a copy string that a later change set can move without data
migration; the options considered are listed so the owner can reverse them.

1. **The fake doors live on the Done screen only.** One card at the bottom of
   the Done screen, below the summary, the 004 streak block and the
   "next session opens at" line. Never on a card, never inside the answer
   flow (design direction: retention and sales chrome are banned from the
   quiz screen), never on the nothing-due screen (no achievement moment to
   attach to), never in onboarding (002 SC-001: under 60 s to the first card,
   account-free), never in Profile as a standing row (a permanent upsell row
   is a price list without prices). Reversible.
   - Rejected: a home screen (the app has none: the day screen is session,
     done or nothing due); after the sign-in prompt (stacks two asks on one
     moment, 003 FR-002); a Profile row (see above).
2. **Schedule: from the 3rd daily session done, at most one door per local
   day, at least 7 days between shows, at most 3 shows per door per install,
   Pro first, then whichever door has fewer shows.** A learner with fewer
   than 3 sessions done has not yet decided whether the product is for them;
   a tap before that measures curiosity, not intent. 7 days keeps the doors
   from reading as nagging over an 8-week window (at most 8 shows in the
   cohort window, capped to 6 by the per-door limit). Reversible: four
   numbers in one pure function.
   - Rejected: every done day until tapped (nagging, and the tap rate would
     measure exposure, not interest); once ever per door (a single missed
     glance loses the signal); a random schedule (untestable and unfair
     between the two doors).
3. **A show lasts the local day, or until an invite is sent.** The same door
   stays on the Done screen for the rest of that day across re-opens, in the
   offer or invite state the learner left it. Sending the invite ends the
   show: the confirmation line is on screen until the learner leaves the
   Done screen, and no card shows on a later open that day. That way the
   invite email lives only in the outbox row 005 owns; 006 keeps no copy of
   it for a re-render. One tap record per show, at the first tap; later taps
   on the same show record nothing. A new day re-decides. Reversible.
4. **The invite panel prefills the account email when the learner is signed
   in**, editable. Leaving an invite is then one tap for a signed-in learner
   and one field for an unsigned one. Reversible.
5. **A door through which an invite email was left retires on that install.**
   Asking for the invite again after it was given is nagging, and the report
   counts distinct emails per door anyway (005 FR-023). Reversible.
6. **One opt-out for both doors, per install, from the card itself.** "hide
   these" (Terminal) / "Don't show these again" (Plain). It writes no
   payer-signal record; it is a preference, not evidence. It is reversed only
   by account deletion or reinstall (both make a fresh install). Reversible.
   - Rejected: a per-show dismiss (the show ends with the day anyway); a
     Profile toggle to turn the doors back on (a setting nobody will look
     for; adds a screen row for a rare case).
7. **The work email is asked once per install, on the first Done screen
   after a successful sign-in, and can be added or changed later from the
   Account screen** (014 FR-052). In this product "signup" (stage.md) is
   account creation, which 003 puts after the first daily session done,
   never in onboarding. Asking on the next Done keeps onboarding
   account-free and under 60 s (002 SC-001, 003 Decision 3), reaches the
   learner after day 0 (so it cannot lower week-1 completion by lengthening
   day 0), and comes after the day's cards, so it never sits between the
   learner and their data or their session. Sign-in itself returns straight
   to where the learner came from. Done shows one row that opens the step;
   the row appears on that first Done day only, whether or not it is
   opened. Learners who never sign in are never asked; they cannot be a
   team's signed-in seat either. The mobile client, frozen at the beta
   (ADR-0021), still asks right after the first sign-in. Not an ADR: the ask
   moves with one screen-decision function. Reversible.
   - Rejected: onboarding end (adds a field before the first card, against
     002 SC-001, and asks for trust before giving anything); after the first
     daily session done (the 003 sign-in prompt already owns that moment;
     two asks in a row); settings only (passive; near-zero yield); deriving
     the domain from the sign-in email silently (the server already holds
     the sign-in email through the identity provider, but the learner did
     not offer it as a work email; the stage says "optional", so it is asked).
8. **A work domain is the domain part of an email that is not on the
   free-mail list.** The list is the `free-email-domains` package (MIT,
   1.12.13 on 2026-09-29), imported as data by the shared package. A
   free-mail address is refused with a plain sentence and the learner can
   still skip. The check is on the device because 005's report counts every
   stored domain (`api/metrics.go:299-338` has no free-mail filter), and
   `gmail.com` shared by two learners is not a payer signal. Reversible.
9. **The work email never leaves the flow's memory.** The flow derives the
   domain, lower-cased and trimmed, and calls `recordWorkDomain(domain)`;
   the email is not written to the device database, `kv`, or any log, and is
   never sent (005 FR-021). The last stored domain is kept in `kv` so the
   Account row can show it. Reversible.
10. **The report is not changed.** 005's `payerFigures` already counts a
    tapper once, invite emails distinct per door, and a learner's latest
    domain (`api/metrics.go:299-338`). 006 adds scenarios to its tests, not a
    second implementation.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tap a fake door and ask for an invite (Priority: P1)

On the Done screen of their third day, a learner sees a card headed "pro"
that names what Pro would add, with one ring button. They tap it. The card
now says "coming soon — want an invite?" with an email field, prefilled with
their account email if they are signed in. They tap "invite me". The card
says "queued — we'll write to a@acme.example". A week later the "bring your
team" card appears; they ignore it. On the next Done screen it is gone.

**Why this priority**: the two tap rates and the invite counts are three of
the four checkpoint figures (`stage.md`) and the evidence the stage-2 grill
chooses `2-b2b/` or `2-subscription/` on. Without taps there is no payer
signal at all.

**Independent Test**: on the AVD, fresh install, finish daily sessions on 3
scripted local days (emulator clock). Day 1 and day 2 Done screens show no
door. Day 3 shows the Pro card; tap it, leave `a@acme.example`, see the
confirmation. Pull the device DB: one `fake_door_tap` row (`door = 'pro'`)
and one `fake_door_invite` row (`door = 'pro'`, `email = 'a@acme.example'`),
both `synced = 0` with the API black-holed, both `synced = 1` and on the
server within 60 s of the network returning. Move the clock to day 10: the
team card shows. Day 11 to day 16: no card. Day 17: the team card again
(Pro is retired).

**Acceptance Scenarios**:

1. **Given** an install with 2 daily sessions done, **When** the Done screen
   shows, **Then** it holds no fake-door card (FR-002).
2. **Given** an install with 3 daily sessions done and no show yet,
   **When** the Done screen shows, **Then** it holds the Pro card: a title, a
   body naming what Pro adds, one ring button, a "hide these" link, and no
   price, number, countdown or badge (FR-002, FR-004).
3. **Given** the Pro card in its offer state, **When** the learner taps the
   button, **Then** exactly one `fake_door_tap` record with `door = 'pro'` is
   written through `recordFakeDoorTap`, and the card shows "coming soon —
   want an invite?", an email field and an "invite me" button (FR-005,
   FR-006).
4. **Given** the invite panel, **When** the learner taps the button 4 more
   times or re-opens the app the same day and taps again, **Then** no second
   tap record is written (FR-005).
5. **Given** the invite panel and a signed-in learner, **When** it renders,
   **Then** the field holds the account email and can be edited (FR-006).
6. **Given** a valid email in the field, **When** the learner taps "invite
   me", **Then** one `fake_door_invite` record with that door and the email,
   trimmed and lower-cased, is written through `recordInvite`, and the card
   shows the confirmation line naming the email (FR-006, FR-007).
7. **Given** an invite was left through the Pro door on this install,
   **When** a later show is due, **Then** the Pro door is never shown again
   on this install and the team door takes the slot (FR-006).
8. **Given** a door on show today, **When** the local day changes (midnight,
   or a foreground on a new day), **Then** the Done screen of the new day
   holds no door unless 7 days have passed since the show (FR-002, FR-003).
9. **Given** any door, **When** the learner taps "hide these", **Then** the
   card disappears at once, no record is written, and no door shows again on
   this install (FR-008).

---

### User Story 2 - Leave a work email after signing in (Priority: P1)

A learner signs in for the first time on this install. After the sign-in
finishes (and after keep-which, if it was needed), one screen asks for a work
email, says only the domain is kept, and offers "skip". They type
`me@acme.example`; the app stores `acme.example` and returns to the screen
they came from. Weeks later they open Account and see "work: acme.example";
they change it to `me@newco.example`.

**Why this priority**: "work email domains shared by 2 or more learners" is
the one checkpoint figure that can point at a team, which is what `2-b2b/`
would need.

**Independent Test**: on the AVD with the local API, finish onboarding and
one session unsigned, sign in by email code with `me@acme.example`. The
work-email screen shows with the field prefilled; tap "save". `psql` shows a
`work_domain` row with `domain = 'acme.example'` for the install and no
email anywhere in `payer_signal`. Pull the device DB: `kv.work_domain =
acme.example`, `kv.work_email_asked = 1`, and no row or key anywhere holds
`me@acme.example`. Sign out and in again: no work-email screen. Open
Account: the row reads `acme.example`; change it to `x@newco.example` and
`psql` shows a second row with `newco.example`.

**Acceptance Scenarios**:

1. **Given** a successful sign-in on this install, **When** the next Done
   screen shows, **Then** it carries one row that opens the work-email
   screen, with a one-line reason, a field, "save" and "skip"; the row shows
   on that Done day only (FR-009).
2. **Given** the work-email screen and a signed-in email whose domain is not
   on the free-mail list, **When** it renders, **Then** the field is
   prefilled with that email (FR-010).
3. **Given** the work-email screen and a signed-in email on the free-mail
   list, **When** it renders, **Then** the field is empty with the
   placeholder (FR-010).
4. **Given** `Me@Acme.Example ` in the field, **When** the learner taps
   "save", **Then** one `work_domain` record with `acme.example` is written
   through `recordWorkDomain`, the email is not stored or sent, and the app
   returns to the screen it came from (FR-010, FR-011).
5. **Given** `me@gmail.com` in the field, **When** the learner taps "save",
   **Then** nothing is recorded, the screen says that looks like a personal
   address and asks for a work one, and "skip" still works (FR-010).
6. **Given** the work-email screen, **When** the learner taps "skip",
   **Then** nothing is recorded, the app returns to the screen it came from,
   and the screen never shows again on this install by itself (FR-009).
7. **Given** a second sign-in on the same install, **When** it finishes,
   **Then** no work-email screen shows (FR-009).
8. **Given** Account, **When** the learner opens the "work email" row and
   saves `x@newco.example`, **Then** a new `work_domain` record with
   `newco.example` is written and the row now reads `newco.example`; the
   report takes the latest (005 FR-023) (FR-012).
9. **Given** onboarding, **When** it runs, **Then** no email field of any
   kind appears (002 FR-001, FR-009).

---

### User Story 3 - Both skins say it their way (Priority: P2)

A learner on the Plain skin sees the same cards and the same work-email screen
with Plain wording: "Pro" and "Bring your team" in sentence case, "Coming
soon — want an invite?", "Thanks — we'll email a@acme.example", and no `✔`,
`exit`, `queued` or other shell words. Switching skin while a card is on
screen re-labels it in place.

**Why this priority**: `CONTEXT.md` "Skin" says a skin changes words, glyphs
and colours, never what a screen does or when; 011 FR-012 requires both copy
maps to have identical key sets, so 006 cannot ship a Terminal-only card.

**Independent Test**: in the shared package's tests, render the doors hook
under each skin through the copy map and assert every key 006 adds resolves
in both; on the AVD, switch to Plain in Profile with the Pro card in its
invite state and confirm the wording changes and the typed email stays.

**Acceptance Scenarios**:

1. **Given** `docs/design/copy/terminal.json` and `copy/plain.json`,
   **When** their keys are compared, **Then** every 006 key exists in both
   with a non-empty value (FR-014).
2. **Given** a card in any state, **When** the skin is switched, **Then** the
   words and glyphs change, and the door, its state, the typed email and the
   records are unchanged (FR-014).
3. **Given** the Plain skin, **When** any 006 string renders, **Then** it
   contains no `✔`, `exit`, `pts`, `uptime` or `queued` (FR-016).

---

### User Story 4 - The founder counts the signals at the checkpoint (Priority: P2)

The founder runs `api report` after the checkpoint. The payer-signal block
shows the Pro and team tap rates, the invite emails per door and the shared
work domains, computed by 005, from records that 006 wrote exactly as 005
expects.

**Why this priority**: the figures are reported, not gated (`stage.md`), and
005 already computes them; 006 must only feed them correctly. It ranks below
the learner-facing stories because a wrong record is caught by the tests
below, not by a learner.

**Independent Test**: 005's `TestPayerFigures` on `cohort-60.json` passes
unchanged, and a new table-driven case in `api/metrics_test.go` built from
006's scenarios (three taps by one learner; the same email twice through one
door; the same email through both doors; a domain changed later; a tapper
outside the cohort) gives hand-computed figures.

**Acceptance Scenarios**:

1. **Given** the records the flows write, **When** they are read back with
   `pendingInstallBatch`, **Then** each is a valid `POST /v1/install/sync`
   signal per 005 contracts/api.md: `fake_door_tap` with `door` only,
   `fake_door_invite` with `door` and an `email` of 3–254 chars with one
   `@`, `work_domain` with a `domain` of 1–253 chars without `@` (FR-013).
2. **Given** a learner who tapped Pro 3 times, left `a@acme.example` twice
   through Pro and once through team, and stored `acme.example` then
   `newco.example`, **When** `payerFigures` runs over a cohort holding that
   learner and one other who stored `newco.example`, **Then** Pro taps = 1,
   team taps = 0, invites Pro = 1, invites team = 1, shared domains = 1
   (`newco.example`) (FR-013, SC-005).
3. **Given** the whole app test suite, **When** it runs, **Then** no PostHog
   capture other than 005's two events happens, and every write to
   `payer_signal` goes through one of the three 005 functions (FR-013).

---

### Edge Cases

- **Offline tap.** The tap and the invite are stored in the device outbox and
  go out at the next sync trigger once the network is back (005 FR-003,
  FR-021; `apps/mobile/src/sync.ts:119-142`). The card behaves the same
  offline; no spinner, no error.
- **Tap before sign-in, then sign-in.** The records are keyed by install id.
  At sign-in 003 links the install to the learner and 005 resolves the
  install's signals to that learner (005 FR-005). Nothing is re-sent or
  rewritten.
- **Same email twice through one door.** Impossible on one install (the door
  retires after the invite, FR-006). Across installs of one learner, or on a
  second door, two rows are stored; the report counts distinct emails per
  door (005 FR-023), so the learner counts once per door.
- **Same email through both doors.** Two rows, one per door; the report
  counts it once under each door.
- **Free-mail domain as work email.** Refused on the device with a sentence;
  nothing recorded; skip stays available (FR-010). The list can be stale on
  an old build; a new free-mail provider may slip through. Accepted: the
  founder reads the shared-domains list by eye at the checkpoint.
- **Account deletion.** The server deletes the `payer_signal` rows of every
  install linked to the learner (005 FR-025), and `wipeLocal` deletes the
  device `payer_signal` rows and every `kv` key but `install_id`
  (`apps/mobile/src/db.ts:500-505`), so the door schedule, the opt-out, the
  work-email flag and the stored domain reset with the rest. The fresh
  install may show doors again; that is what a fresh install means.
- **Sign-out.** Keeps every local row and `kv` key (003 FR-006), so the door
  schedule, opt-out, retired doors and work-email flag survive sign-out.
- **Skin switch mid-card.** Copy re-labels on the next render; the door,
  phase, typed email and records are untouched, because no 006 reducer reads
  the skin (011 FR-014).
- **App killed with the invite panel open.** The show and its tapped state
  are in `kv`, so the panel re-opens on the next Done screen the same day;
  the typed email is memory only and is lost (nothing personal is persisted
  before "invite me"). Killed after "invite me": the row is in the outbox,
  the door is retired, and the next open that day shows no card (FR-007).
- **Two installs, one account.** Door state is per install: each install
  runs its own schedule and may show a door on the same day. The report
  counts the learner once per door (005 FR-023). The work-email step is per
  install too: the second install asks once as well, prefilled with the
  account email; saving the same domain twice adds a row and changes no
  figure.
- **Day change while the Done screen is open.** 011's app-view hook rebuilds
  on a foreground with a new day; the doors hook re-decides for the new day.
  A show never straddles two days.
- **Sign-in prompt and door on the same day.** From day 3 an unsigned learner
  may get the 003 sign-in prompt right after the session (003 FR-002), which
  replaces the Done screen; after "not now" the Done screen shows with its
  door. The prompt is never delayed or suppressed by a door, and the door
  never appears on the SignIn screen.
- **Keep-which after sign-in.** The work-email step waits until the learner
  has chosen and the restore or upload has finished, then shows once.
- **Restore on a fresh install.** After a restore the after-sign-in path ends
  on the day screen; the work-email step shows before it (first sign-in on
  this install). The restored data carries no door state (it is `kv`, not
  synced), so the schedule starts fresh.
- **Invite email of a signed-in learner that differs from the account
  email.** Stored as typed. The report keys invites by email, not learner.
- **Very long or malformed email.** Refused on the device with the 005 rule
  (3–254 chars, exactly one `@`) plus at least one `.` in the domain, so the
  API's 400 for the whole batch (005 FR-002) can never be caused by a 006
  record. A 400 would also hold back the install-only done records in the
  same batch; that is why the device is stricter than the server.
- **Update required (426).** Signals stay in the outbox with everything else
  (005 sync behaviour); nothing to do in 006.
- **Reduced motion.** The card has no animation; it appears with the screen.
- **A door retires before it was ever tapped.** After 3 shows without a tap
  the door stops showing; the learner is not asked a 4th time.
- **Learner outside the beta cohort taps.** The record is stored; the report
  counts only cohort keys (005 FR-023). Nothing for 006 to do.
- **Web client (012).** The flows are in the shared package; 012 renders the
  same card and screen with DOM elements and implements the three storage
  methods in its storage port. 006 does not build the web renderer.

## Requirements *(mandatory)*

### Functional Requirements

**Fake doors**

- **FR-001**: The two fake doors, Pro and team, appear only as one card at
  the bottom of the Done screen, below the session summary, the 004 streak
  block and the "next session opens at" line. No door appears on a card, in
  the answer flow, on the nothing-due screen, in onboarding, on the SignIn,
  KeepWhich, Tracks, Account or Profile screens, or anywhere on the static
  site.
- **FR-002**: A pure function decides the door for a local day from the
  install's state: no door while the learner has fewer than 3 daily sessions
  done on the device, while the doors are hidden (FR-008), or within 7
  calendar days after the previous show's day; otherwise the door with fewer
  shows so far, Pro when tied, skipping a door that has retired (FR-006) or
  has been shown 3 times; no door when both are skipped. Days are compared as
  calendar dates, never through timestamps (005 edge cases).
- **FR-003**: A show is bound to the local day it started on and persists on
  the device: the same door, in the offer or invite state the learner left
  it, is on the Done screen for the rest of that day across re-opens and
  foregrounds. Sending an invite ends the show (FR-007). A new local day
  runs FR-002 again. A show counts once toward the door's show count, when
  it starts.
- **FR-004**: In its offer state the card shows: a title, a body of at most
  two lines naming what the door would add, one ring button, and a "hide
  these" link. It shows no price, no currency, no discount, no seat count,
  no "N people joined", no countdown, no badge, no icon and no colour other
  than the tokens the Done screen already uses. Pro names: more than 3
  active tracks (002 FR-004 is the cap), full run history, and a review
  forecast. Team names: seats for a team, shared tracks, and a view of where
  the team is sharp. Nothing named is built or promised; the copy says
  "coming soon" only after a tap.
- **FR-005**: The first tap on the button of a show writes exactly one
  `fake_door_tap` record for that door through `recordFakeDoorTap(door)` and
  moves the card to its invite state. Later taps on the same show write
  nothing.
- **FR-006**: The invite state shows the line "coming soon — want an invite?"
  (Plain: "Coming soon — want an invite?"), an email field, and an "invite
  me" button. The field is optional; leaving it empty writes nothing. The
  field is prefilled with the account email when the learner is signed in
  and empty otherwise. On "invite me" with a valid email (trimmed; 3–254
  characters; exactly one `@`; at least one `.` after it), the flow writes
  exactly one `fake_door_invite` record with the door and the lower-cased
  email through `recordInvite(door, email)`, moves the card to its sent
  state, and retires that door on this install: it is never shown again
  there. An invalid email shows one error line and writes nothing.
- **FR-007**: The sent state shows one confirmation line naming the email
  (Terminal: "queued — we'll write to {email}"; Plain: "Thanks — we'll email
  {email}") and no button, until the learner leaves the Done screen. The
  show is then over: no card shows on a later open that day, the email is
  kept nowhere but the 005 outbox row, and the door is retired (FR-006).
- **FR-008**: "hide these" on any card, in any state, sets the doors hidden
  on this install, removes the card at once, writes no payer-signal record,
  and no door is shown again on this install. The hidden state is cleared
  only with the rest of `kv` (`wipeLocal`).

**Work email**

- **FR-009**: The work-email screen is offered once per install, on the
  first Done day after a successful sign-in on that install (014 FR-052):
  Done shows one row that opens it, and the row is gone on the next Done
  day whether or not it was opened. Sign-in returns straight to the screen
  the learner came from. The frozen mobile client (ADR-0021) still shows
  the screen right after the first sign-in. The screen shows a one-line
  reason that says only the domain is kept and why, one field, "save" and
  "skip". Both "save" and "skip" mark the install as asked so it is never
  offered again. It never appears in onboarding,
  before the first daily session done, on a later sign-in, or for a learner
  who never signs in, and it never blocks, delays or resets the daily loop.
- **FR-010**: A work domain is the part after `@` of a valid email (FR-006's
  rule), trimmed and lower-cased, that is not on the free-mail list. The
  list is the `free-email-domains` package, imported by the shared package as
  data. When a signed-in learner's account email has a work domain, the field
  is prefilled with it; otherwise the field is empty with the placeholder
  "you@company.com". A free-mail address is refused with the line "that
  looks like a personal address — a work one, if you have it" (Plain
  sentence case) and nothing is recorded; "skip" remains available.
- **FR-011**: On "save" with a work email, the flow writes exactly one
  `work_domain` record with the domain through `recordWorkDomain(domain)`
  and stores the domain under `kv.work_domain`. The email itself is never
  written to the device database, `kv`, a log or the console, and is never
  sent anywhere by 006. The flow keeps it in memory only until the screen
  closes.
- **FR-012**: The Account screen gains a "work email" row that shows the
  stored domain (or "none") and opens the same work-email flow to add or
  change it, with the same rules. Each save writes a new `work_domain`
  record; the report uses the latest per learner (005 FR-023). The Profile
  screen is unchanged.

**Records and boundaries**

- **FR-013**: 006 writes payer signals only through the three 005 functions
  (`recordFakeDoorTap`, `recordInvite`, `recordWorkDomain`, exposed to the
  flows through the storage port) and reads nothing back from
  `payer_signal`. It writes no other row, sends no request of its own, adds
  no PostHog event or property (005 FR-017 allows exactly two events), and
  adds no server route, table, column, query or report change. Every record
  it writes satisfies 005 contracts/api.md's validation, so a 006 record can
  never cause a 400 on an install batch.
- **FR-014**: The doors and the work-email step are flows in `packages/app`
  (a reducer, selectors, one hook each, and the pure schedule function of
  FR-002), tested with no renderer, and rendered by each client: React
  Native in `apps/mobile` in 006; the DOM in 012 later. Every 006 string is
  a key in both copy maps (`docs/design/copy/terminal.json` and
  `copy/plain.json`) and no 006 reducer or decision function takes the skin
  as an input (011 FR-014). The three record functions are added to
  `StoragePort`.
- **FR-015**: The 006 state on the device is `kv` keys only (data-model.md):
  the current show's day, door and tapped flag, the show count per door, the
  retired flag per door, the hidden flag, the asked flag and the stored
  domain. `wipeLocal` clears them with the rest of `kv`; sign-out keeps them.
  Nothing 006 stores is synced or restored.
- **FR-016**: The card and the screen use the tokens and rules of
  `docs/design/`: hairline rings, mono labels under Terminal and sans under
  Plain, `textMuted` for the reason and the hide link, the accent ring and
  label for the one primary button, no filled button, no animation, no
  emoji, no exclamation mark, no sentence starting with "Unlock", no
  "Upgrade" or "Premium" wording, no icon. Terminal copy is lower-case shell
  vocabulary; Plain copy is sentence case with no shell word (011 research
  section 7 rule).

### Key Entities

- **Door**: `pro` or `team`. Per install it has a show count, a retired flag
  and, when on show, a day and a phase (`offer`, `invite`, `sent`).
- **Show**: one appearance of one door on the Done screen for one local day.
  At most one tap record per show.
- **Work domain**: the domain of a work email, as 005 stores it; on the
  device also the latest value under `kv.work_domain`.
- **Payer-signal record**: as 005 defines it; 006 creates them and never reads
  them.

## Success Criteria *(mandatory)*

- **SC-001**: For one install simulated over 60 consecutive local days with a
  daily session done every day and no tap, the schedule function shows the
  Pro door on days 3, 17, 31 and the team door on days 10, 24, 38 and nothing
  on any other day: each door at most 3 times, never two doors in one day,
  never within 7 days of the previous show, never before the 3rd done day.
  With an invite left through Pro on day 3, the team door shows on days 10,
  17 and 24 and Pro never again. Checked automatically in the shared
  package.
- **SC-002**: Across 5 taps on one show, 2 app restarts on the same day and
  a skin switch, exactly one `fake_door_tap` call reaches the storage port.
  Checked automatically (hook test with a fake storage port).
- **SC-003**: In the shared package's flows for 006, the only storage-port
  methods called that write are `recordFakeDoorTap`, `recordInvite`,
  `recordWorkDomain` and `setKv`; and across the whole mobile test suite the
  PostHog mock (005 SC-005) records no capture other than 005's two events.
  Checked automatically (a source check over the two flow files, plus the
  existing mock rule).
- **SC-004**: For every domain in the free-mail list, an email at that domain
  is refused and no `recordWorkDomain` call is made; `me@acme.example`,
  `Me@Acme.Example ` and `me@sub.acme.example` are accepted and recorded as
  `acme.example`, `acme.example` and `sub.acme.example`. Checked
  automatically.
- **SC-005**: For a hand-written set of payer rows covering 8 learners (three
  taps by one learner; the same email twice through one door; the same email
  through both doors; a domain changed later; two learners sharing one
  domain; a tapper outside the cohort; an invite with mixed case), 005's
  `payerFigures` returns the hand-computed four figures. Checked
  automatically in `api/metrics_test.go`; 005's `TestPayerFigures` still
  passes unchanged.
- **SC-006**: Every record written by the flows through the real `db.ts`
  functions reads back from `pendingInstallBatch` as a signal that
  `POST /v1/install/sync` accepts (200) on the local API. Checked
  automatically (jest for the shape; the 005 Go test `TestInstall` for the
  acceptance of each shape).
- **SC-007**: The onboarding Maestro flow (`apps/mobile/e2e/onboarding.yaml`)
  passes unchanged, and the work-email screen is reachable only through a
  sign-in: an automated case runs onboarding, three sessions and a restart
  with no sign-in and asserts the screen never mounts. Checked automatically.
- **SC-008**: The time from the last answer to the Done screen on the AVD,
  measured as 004 SC-002 measures it (or 001 SC-003's method if 004 is not
  yet built), differs by at most 20 ms at the median over 20 sessions with a
  door on screen and without. Checked on device.
- **SC-009**: After `wipeLocal`, the device holds no `payer_signal` row and no
  `door_*`, `doors_hidden`, `work_*` key; after sign-out every one of them is
  unchanged. Checked automatically.
- **SC-010**: Every 006 copy key resolves to a non-empty string in both
  skins, and no Plain value contains `✔`, `exit`, `pts`, `uptime` or
  `queued`. Checked automatically in the shared package's copy test.

## Out of scope

- Payments, prices, checkout, trials, receipts, subscriptions of any kind
  (`stage.md`, Out).
- The team dashboard, seats, invitations to colleagues, an org model
  (`2-b2b/`).
- Building anything the cards name (more than 3 tracks, run history,
  forecast, team view).
- Sending the invite: the emails are read by the founder from the report; no
  email is sent by 006 (007 FR-010 has the same rule for beta sign-ups).
- Verifying that an email exists or that a domain belongs to a company.
- The web renderer of the card and the screen (012).
- A Profile row for the doors, a toggle to un-hide them, or any settings UI
  beyond the Account work-email row.
- Changing the report, the figures or their definitions (005 FR-023,
  FR-024); the landing page's team line and its `source = team` count (007
  FR-003, FR-010).
- Privacy policy text: 007 FR-006 already covers the invite emails and the
  work-email domains of 006.
- Any analytics about the doors beyond the three records (no impression
  count, no hide count, no time-to-tap).

## Assumptions

- **Three sessions is the right first show.** Assumed: earlier taps would
  measure curiosity; a later first show loses learners who churn in week 1.
  The number is one constant.
- **A 7-day gap and 3 shows per door do not read as nagging.** Assumed; no
  beta data yet. Reversible constants.
- **Learners who never sign in are not team buyers.** Assumed; it is why the
  work email is asked only after sign-in. If the checkpoint shows many
  unsigned learners with taps, 2-b2b can ask differently.
- **The free-mail list is complete enough.** Assumed; the package is
  maintained (last published 2026-09-29) and the founder eyeballs the shared
  domains at the checkpoint.
- **The 004 streak block sits above the door on the Done screen.** Assumed
  from 004 FR-010 (draft on 2026-09-29); if 004 changes the Done layout, the
  card stays last.
- **011's `useAfterSignIn.run()` is the one place the after-sign-in path
  ends.** Assumed from 011 contracts/flows.ts:187-189; the work-email
  decision hooks in there.

## Claims

| Claim | Status |
| --- | --- |
| The three record functions exist and insert into `payer_signal` with `Date.now()` and a UUID | Verified: `apps/mobile/src/db.ts:579-603`, 2026-09-29 |
| Device `payer_signal` columns: `uid, kind, door, email, domain, at, synced` | Verified: `apps/mobile/src/db.ts:91-99`, 2026-09-29 |
| `wipeLocal` deletes `payer_signal` and every `kv` key except `install_id` | Verified: `apps/mobile/src/db.ts:500-505`, 2026-09-29 |
| Unsent signals go out with every sync run, signed in or not, through `POST /v1/install/sync` with `auth: false` | Verified: `apps/mobile/src/sync.ts:119-142`, 2026-09-29 |
| `syncNow` is single-flight and never throws | Verified: `apps/mobile/src/sync.ts:94-101`, 2026-09-29 |
| API validation: email 3–254 chars with one `@`; domain 1–253 chars without `@`; both stored lower-cased; a bad item rejects the whole batch | Verified: `api/install.go:44-57`, `:86-107`, 2026-09-29 |
| `payerFigures` counts a tapper once per door, invite emails distinct per door (lower-cased), and the latest domain per key; erased installs are excluded by the query | Verified: `api/metrics.go:299-338`, `api/db/queries/report.sql:16-20`, 2026-09-29 |
| The report labels the four figures single-sourced | Verified: `api/report.go:309-313`, 2026-09-29 |
| The PostHog test mock throws on any event other than 005's two | Verified: `apps/mobile/__mocks__/posthog-react-native.ts:41-43`, 2026-09-29 |
| `db.test.ts` already covers `recordFakeDoorTap` and `recordInvite` | Verified: `apps/mobile/test/db.test.ts:57-58`, 2026-09-29 |
| 011's `StoragePort` has no payer-signal method; `AuthPort.currentEmail()` exists; `useAfterSignIn.run()` returns `'done' \| 'keep_which'`; `useAccount` exists; `useCopy` gives `t(key, vars)` and `labelFont` | Verified: `specs/1-mvp/011-shared-layer/contracts/ports.ts:55-78`, `:95`; `contracts/flows.ts:187-189`, `:199-213`, `:226`, 2026-09-29 |
| 011 copy keys are dotted names in two JSON files with identical key sets typed by `tsc` | Verified: `specs/1-mvp/011-shared-layer/spec.md:184-186`, `research.md:153-253`, 2026-09-29 |
| The Done screen today: seal, summary, "done for today", "next session opens at"; centred layout; profile avatar | Verified: `apps/mobile/src/screens/Done.tsx:123-139`, `:156`, 2026-09-29 |
| The mobile view machine: `today, profile, tracks, signin, keepwhich, account`; after sign-in returns to `signinFrom` | Verified: `apps/mobile/App.tsx:89`, `:156-181`, 2026-09-29 |
| The sign-in prompt shows once per local day after a daily session done, never in onboarding | Verified: 003 spec FR-002; `apps/mobile/App.tsx:194-200`, 2026-09-29 |
| Onboarding must stay under 60 s and account-free | Verified: 002 spec SC-001, FR-001, FR-007, 2026-09-29 |
| Active tracks are capped at 3 (what the Pro card names) | Verified: 002 spec FR-004, Decision 1, 2026-09-29 |
| 004 puts the streak on the Done and Profile screens and bans it from cards | Verified: `specs/1-mvp/004-streak-push/spec.md:88-91`, FR-010 (draft), 2026-09-29 |
| The streak chip and retention chrome are banned from the quiz screen | Verified: memory `project_design_direction.md` (2026-09-21 grill), 2026-09-29 |
| 007's privacy policy covers 006's invite emails and work-email domains | Verified: `specs/1-mvp/007-static-site/spec.md:280-287` (FR-006), 2026-09-29 |
| 007's landing has a "Bring your team? Tell us." line to `/beta?src=team`, counted separately next to the payer figures | Verified: `specs/1-mvp/007-static-site/spec.md:240-241`, `:351-353`, 2026-09-29 |
| `free-email-domains` is 1.12.13, MIT, last modified 2026-09-29 | Verified: `npm view free-email-domains version license time.modified`, 2026-09-29 |
| `free-email-domains` is `domains.js` = `module.exports = require('./domains.json')`, a JSON array of 14,324 strings including `gmail.com`, `googlemail.com`, `outlook.com`, `icloud.com`, `proton.me`, `protonmail.com`; no dependencies, no DOM use | Verified: `npm view free-email-domains main dependencies`; `curl https://unpkg.com/free-email-domains@1.12.13/domains.{js,json}` read and parsed with `python3 json`, 2026-09-29 |
| The 011 flows and copy maps exist when 006 builds | Assumed: stage.md order (011 before 006); tasks.md states the 011 deliverables 006 waits for |
| 3 sessions, 7 days, 3 shows per door are the right constants | Assumed; see Assumptions |
