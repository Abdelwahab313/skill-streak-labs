# Feature Specification: Beta Launch

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-29

**Status**: Approved by the owner 2026-12-28, web rewrite 2026-12-24

**Input**: `specs/1-mvp/stage.md` candidate feature 009 and its risk "Recruiting
50 learners whose day 0 falls within 26 days of beta launch";
[ADR-0021](../../../docs/adr/0021-web-is-the-beta-launch-client.md) (the web
client is the beta launch client);
[ADR-0024](../../../docs/adr/0024-beta-launch-by-2027-01-17-with-a-scope-cut.md)
(launch by 2027-01-17, a miss means kill).

Terms (learner, client, install, preview, beta launch, beta cohort, daily
session done, day 0, checkpoint, kill limit, publish) follow
[`CONTEXT.md`](../../../CONTEXT.md). An **install** here is one browser profile
holding its own local record; nothing is installed from a store. The cohort and
checkpoint rules are [ADR-0002](../../../docs/adr/0002-mvp-soft-kill-limit.md)
as amended by
[ADR-0008](../../../docs/adr/0008-uncapped-cohort-fixed-checkpoint.md).

**L** is the beta launch date, planned as **2027-01-17**. Every date below comes
from [`calendar.md`](./calendar.md).

This feature puts the finished web client in recruited learners' hands and gets
at least 50 of them to day 0 in time to count. It covers production, recruiting,
who is kept out of the cohort, and the launch date.

What 009 relies on and does not repeat:

- 012 builds the web client, its deploy target, its version check
  (`MIN_WEB_VERSION`) and its supported-browser guard.
- 007 supplies the site: `/beta` (sign-up form, `beta_signup` rows with
  `source`), `/beta/done`, `/privacy`, `/terms`, `/support`, `/delete-account`.
- 003 and 014 supply email-code sign-in, sync and problem reports.
- 005 supplies `api exclude` and `api report --launch <date> [--as-of <date>]`,
  and the beta PostHog project.
- 010 supplies `bank.py publish`, `check` and `rebuild --verify`.
- The API runs on one pinned Fly.io Machine in Frankfurt
  ([ADR-0015](../../../docs/adr/0015-api-on-fly-io-frankfurt.md)).

Numbers not in use: User Stories 2 and 3, FR-001 to FR-009, FR-014, and SC-004
to SC-006 described store distribution, which is outside the beta (ADR-0021).
They are retired and never reused.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The founder recruits enough learners in time (Priority: P1)

From L − 14 to L + 24 the founder runs the chosen channels, compares sign-ups
with the plan every week, sends invites, and knows on L + 27 whether at least 50
recruited learners reached day 0.

**Why this priority**: fewer than 50 learners is a miss on its own (ADR-0008
rule 3), and `stage.md` calls it the most likely way to miss.

**Serves**: the kill limit's cohort size; exit criterion 1.

**Independent Test**: on a copy of the production schema with `beta_signup` rows
dated across the window, run the funnel query and `api report --launch <L>
--as-of <L + 27>`. The query gives sign-ups per plan week and per source; the
report's candidate count is the number of learners with day 0 on or before
L + 26.

**Acceptance Scenarios**:

1. **Given** the weekly targets are in `calendar.md`, **When** a plan week ends,
   **Then** the founder reads that week's sign-ups per source from one query and
   compares them with its target (FR-020, SC-001).
2. **Given** a sign-up row, **When** the founder sends the invite by hand,
   **Then** the invite carries the web client's link, the analytics disclosure,
   the 30-day ask and the support address, and the learner needs nothing else to
   start (FR-010, FR-011).
3. **Given** L + 27 has come, **When** the founder runs `api report`, **Then** it
   shows how many candidates there are and the founder records the number in
   `calendar.md` (FR-021, SC-002).
4. **Given** sign-ups are more than 25% under target at a check date, **When**
   the founder opens the calendar, **Then** it names the action for that date
   (FR-020).

---

### User Story 4 - A favour joiner and the founder are kept out of the cohort (Priority: P1)

The founder, the three rehearsal testers and anyone who joins as a personal
favour use the same web client. They sign in when asked, the founder excludes
them by email, and `api report` never counts them.

**Why this priority**: `CONTEXT.md` "Beta cohort" excludes them, and one
uncounted favour joiner is a wrong verdict at the margin of 50.

**Serves**: a correct D30 active and week-1 completion.

**Independent Test**: the founder and one helper each sign in, finish a daily
session on production and are excluded with `api exclude add`; `api report
--launch <that date>` lists neither as a candidate and says "sources agree".

**Acceptance Scenarios**:

1. **Given** a person asked to join as a favour, **When** the founder invites
   them, **Then** they get the "helper" invite, which asks them to sign in with a
   named email before their first session (FR-012).
2. **Given** they signed in, **When** the founder runs `api exclude add <email>
   --note favour`, **Then** the next `api report` excludes them in both sources
   (FR-013; 005 FR-009).
3. **Given** a helper who never signs in, **When** the founder cannot learn their
   install id, **Then** they stay in the cohort and the founder records them in
   `calendar.md` as a known contamination (FR-013).

---

### User Story 5 - Beta launch is one date and the checkpoint follows from it (Priority: P1)

On the day the first learner invite is sent, the founder records that date as the
launch date. The checkpoint, the day-0 deadline and the decision deadline are
computed from it.

**Why this priority**: 005 takes the launch date as an input it never derives
(005 FR-010). A date recorded late shifts every deadline.

**Serves**: the checkpoint; exit criterion 1.

**Independent Test**: with a fixture holding an unsigned rehearsal install with
done days on 2027-01-07 and 2027-01-17, and a recruited learner's first done day
on 2027-01-18, the launch query returns the recruited learner's row, and `api
report --launch 2027-01-17` counts that learner only and prints checkpoint
2027-03-14.

**Acceptance Scenarios**:

1. **Given** the first learner invite has been sent, **When** the founder opens it
   in the support mailbox, **Then** its local send date is the launch date recorded
   that day, whenever the first session is finished (FR-015, FR-016).
2. **Given** the launch date, **When** the founder runs `api report --launch
   <date>`, **Then** the checkpoint it prints equals the one in `calendar.md`
   (FR-017).
3. **Given** the calendar is written, **When** the founder opens it, **Then** it
   shows L, L + 26, L + 56 and L + 63 and says the reminders for L + 57 and L + 63 exist
   (FR-017, FR-018).

---

### User Story 6 - A recruited learner goes from the invite to a first finished session (Priority: P1)

An engineer who signed up on `/beta` gets an email, taps one link and is in
SkillStreak in the browser they already use, on a phone or a desktop. They pick
tracks and goals, finish today's session, and can come back tomorrow. They see
no store, no price and no request to create an account first.

**Why this priority**: every learner in the cohort arrives through this path. A
break anywhere in it costs learners the funnel cannot spare.

**Serves**: day 0, and through it week-1 completion and D30 active.

**Independent Test**: a person who has never opened SkillStreak follows a real
invite on a phone, and another on a desktop. Each finishes a session without
help, and for each the founder sees one done day on the server, from an install
with platform `web`, and one `daily_session_done` event in the beta PostHog
project.

**Acceptance Scenarios**:

1. **Given** an invite opened on an iPhone, an Android phone or a desktop,
   **When** the learner opens its link in a supported browser, **Then** the first
   screen is the start of onboarding on the web client's real origin, with no
   page, sign-in or download in between (FR-022).
2. **Given** a new learner, **When** they pick at least one track and a goal,
   **Then** the first card shows without an account being asked for (FR-022).
3. **Given** the last card of the session is answered and the network is up,
   **When** 60 seconds have passed, **Then** the server holds that install's done
   day and the beta PostHog project holds its event (SC-009).
4. **Given** a learner who finished yesterday, **When** they open the same link
   in the same browser today, **Then** they get today's session, not onboarding.
5. **Given** a learner who asks for a sign-in code, **When** the email is sent,
   **Then** it arrives within 2 minutes at an address outside the project's own
   team, shows a code whether the address is new or returning, and the code signs
   them in (FR-025).
6. **Given** a learner signed in on a phone, **When** they sign in with the same
   email in a new desktop browser, **Then** their tracks, goals and done days
   appear there (SC-009).
7. **Given** a browser that cannot run the web client, **When** the learner opens
   the link, **Then** they see a plain message naming browsers that work, never a
   blank page (012 FR-007).

---

### User Story 7 - Production is live, rehearsed and recoverable before the first learner invite (Priority: P1)

By L − 15 the founder has the database, the API and the site running from steps
the team prepared, and by L − 12 the question bank and the web client. By L − 7
three testers have walked the learner's whole path on it. Before the first learner
invite, the founder knows that a bad deploy can be undone and that the data can be
restored.

**Why this priority**: there is no date after 2027-01-17 to recover in (ADR-0024),
and sign-ups from L − 14 already write to this database.

**Serves**: every kill-limit metric, which is computed from production data; exit
criterion 2 (payer signals reported).

**Independent Test**: from outside the founder's network, the site, the web
client and the API answer on their real origins; the rehearsal in SC-009 passes;
the restore in SC-011 matches.

**Acceptance Scenarios**:

1. **Given** the production database is migrated and the API is deployed,
   **When** anyone requests the API's health check over HTTPS, **Then** it
   answers 200 (FR-023, FR-024).
2. **Given** the first publish is done, **When** a client asks for the content
   manifest, **Then** it lists the 12 launch tracks and no held track (FR-026).
3. **Given** the site is live, **When** a visitor submits `/beta`, **Then** they
   land on `/beta/done` and production holds one sign-up with its source
   (FR-027).
4. **Given** a deploy that breaks the web client or the API, **When** the founder
   follows the written rollback step, **Then** the previous version is serving
   within 15 minutes and no learner's record is lost (FR-029).
5. **Given** the backup taken before launch, **When** it is restored into an
   empty database, **Then** every table's row count equals the source (FR-030).
6. **Given** a tester on their third finished day, **When** they tap the Pro offer
   and leave an email, **Then** production holds one tap and one invite email
   from their install (SC-009).
7. **Given** the site, the sign-up form or the production API is not live when
   L − 15 ends, **When** the founder opens the calendar, **Then** it says that no
   channel post goes out until all three are, and the launch date is unchanged
   (FR-032).

---

### Edge Cases

- **A gate fails on L − 7.** It is fixed and walked again by L − 1. Launch does
  not move: no later date exists.
- **Setup is late, or a gate still fails on L − 1 or L.** FR-019 and FR-032 apply.
- **The first invites go out on 2027-01-17 but nobody finishes until the next
  day.** The deadline is met, because recruited learners could complete a session
  (ADR-0024). L stays 2027-01-17, and so does every date computed from it.
- **The mail app opens the link in its own built-in browser.** That browser may
  not run the web client, or may keep its record apart from the learner's usual
  browser (assumed). The invite tells learners to open the link in Safari, Chrome,
  Edge or Firefox.
- **Safari removes an unsigned learner's record.** Safari deletes a site's stored
  data after 7 days without a tap, click or key press on it (Claims). A learner
  who comes back after that is a new install with a new day 0. The sign-in itself
  is probably deleted too (Claims), so a learner who had signed in gets their
  record back by signing in again. The invite gives this as the reason to sign in.
  The report already flags cohort learners who never signed in.
- **An ad blocker stops the analytics event.** The server holds the done day and
  PostHog does not. One such difference in the cohort makes the verdict "unagreed"
  (Claims), which is likely with developers (assumed). An unagreed verdict is never recorded as a pass on its own: by L + 63
  the decision ADR lists every difference with what can be known about it, states
  both sources' verdicts, and applies the rule chosen in Decision 5.
- **Phone and desktop without signing in.** Two installs, counted as two learners
  (`CONTEXT.md` "Install"). The invite says to sign in to use both. The rest is a
  known limit, not corrected.
- **SkillStreak is open in two tabs.** The second tab says so and offers a retry
  (012).
- **The API or database is down during the window.** A learner with their tracks
  loaded keeps going, and done days are sent later. A new learner cannot start, so
  the founder pauses invites until it is back.
- **A published question is wrong.** Content is fixed forward: a new change set
  corrects or retires it and is published. There is no content rollback.
- **The database has to be restored.** Records sent after the backup are lost on
  the server, and clients do not send them again. PostHog still holds the done
  days. The founder records the gap in `calendar.md`, and the report shows the
  sources disagreeing.
- **Sign-up after L + 24.** The person still gets an invite. If their day 0 falls
  after L + 26 they are a later candidate, reported outside the verdict (ADR-0008
  rule 4).
- **The invite lands in spam.** One follow-up goes out after 3 days (FR-011). The
  rest is part of the funnel's assumed loss.
- **A preview or rehearsal session.** A learner whose day 0 is before L is never a
  candidate (Claims), so unsigned rehearsal sessions before launch do not reach
  the cohort, and the launch query ignores them (FR-015). Signed-in testers are
  also excluded by email, because they may continue after L in another browser.

## Requirements *(mandatory)*

### Functional Requirements

**Recruitment and invite**

- **FR-010**: The invite is a plain-text email sent by hand from the support
  mailbox to each `beta_signup` row, in two variants: "learner" (recruited through
  a channel) and "helper" (rehearsal testers and favour joiners). Both contain:
  - what SkillStreak is, in one line;
  - the link to the web client, and "works on your phone or computer; open it in
    Safari, Chrome, Edge or Firefox";
  - that a daily session takes about 3 minutes;
  - the ask: "do your session most days for 30 days; that is the whole test";
  - that there is no reminder in the beta, so they should bookmark the link;
  - that analytics is on by default, what the two events are, that they carry no
    personal data, and a link to `/privacy` (005 FR-018);
  - that sign-in is optional but recommended, because browsers can clear saved
    progress and signing in brings it back and joins phone and computer;
  - the support address, and how to leave: stop using it, or delete the data by
    the paths on `/delete-account`.

  The helper variant adds: "please sign in with <email> before your first session
  so we can leave you out of the numbers". No learner count, no price, no promise
  of a public release, no mention of a store or an app to install.
- **FR-011**: One invite per sign-up: the waiting list on L, everyone else within
  24 hours of signing up. One follow-up goes out 3 days later to anyone whose
  email has no signed-in done day. The server cannot tell whether an unsigned
  learner has started, so the follow-up says "if you have already started, ignore
  this". Nothing after that. The invite date is not stored in the product.
- **FR-012**: Before the rehearsal, the founder excludes their own emails and the
  three testers' emails with `api exclude add`. Every helper is asked to sign in
  before their first session and is excluded the day their invite goes out. The
  list is saved into `calendar.md` on L − 1 and L + 27.
- **FR-013**: A helper who never signs in and whose install id cannot be obtained
  stays in the cohort. The founder records the name and date in `calendar.md`
  under "Known contamination" so the checkpoint ADR can state it.
- **FR-020**: Recruiting follows the numbers in "Funnel". `calendar.md` holds a
  target per plan week, a seven-day week counted from L − 14 (W6 has four days),
  and the action for each check date when the count is more than 25% under target.
  Sign-ups are counted by plan week, never by Monday-based calendar week, because
  L is a Sunday. Test sign-ups are deleted from the database by hand before W1 is
  counted, and later ones on the day they are made; the founder's deletion command
  does not remove them.
- **FR-021**: On L + 27 the founder runs `api report --launch L --as-of <L + 27>`
  and records both sources' candidate counts in `calendar.md`; the gap is the first
  measure of blocked analytics. If the server's count is under 50, the
  decision ADR draft starts that day, because the verdict on cohort size is
  already known.

**The learner's way in**

- **FR-022**: The invite's link opens the web client directly on its real origin.
  The site has no install page: `/beta/install` is removed. The client serves
  onboarding to a new browser and never requires an account before the first
  session.

**Production**

- **FR-023**: One production Supabase project exists on the Pro plan (ADR-0006)
  in an EU region, set up for email-code sign-in, holding the learner tables, the
  sign-ups and the question bank. It is set up in this order: create the project,
  switch sign-in to asymmetric signing keys (the API refuses any other), run the
  API's own migrations, check the Data API, create the bank logins (they join roles
  that a migration creates), deploy the API, publish. The Data API check: with one
  test row in `beta_signup`, a request with the project's public key returns no
  row; the test row is then deleted. An empty table would pass without proving
  anything. No learner, sign-up or tester uses any other database. Its secrets are
  never in the repo.
- **FR-024**: The API runs on Fly.io against that database (ADR-0015), answers
  over HTTPS on its real origin, accepts requests from the web client's real
  origin only, and has its site origin, minimum web version (`1.0.0`) and Supabase
  settings in place from its first deploy, and its PostHog and mail settings by
  L − 12.
- **FR-025**: Sign-in codes and problem reports are sent through the owner's mail
  provider from the product's own domain. Supabase sends new addresses its "Confirm
  sign up" email and returning ones its "Magic link or OTP" email; both templates
  show the code (`{{ .Token }}`). By L − 7 the sign-in email allowance
  is at least 200 an hour, and the provider's daily allowance is at least 200.
  Basis: 80 people on the waiting list, two codes each, with a margin (assumed).
- **FR-026**: The first production publish is the import change set, followed by
  every change set the owner has approved for launch. Afterwards `bank.py check`
  reports no problem, `bank.py rebuild --verify` matches, and the manifest lists
  the 12 launch tracks. If 016 passes its gate and needs its own publish, that
  publish is done before the launch build.
- **FR-027**: The site and the web client are deployed on their real origins with
  no placeholder domain or address left. The site's pages describe the web beta:
  `/privacy`, `/terms`, `/support` and `/delete-account` no longer describe a phone
  app, an uninstall or a version number the web client does not show. Their
  statement about backups matches FR-030. No draft line is left on `/privacy` or
  `/terms`. For the site this is true before the first channel push, because the
  form collects emails from that day; for the web client, by L − 12.
- **FR-028**: The launch build is made on L − 7 from `main`, without whatever has
  no recorded UI "pass" that day (ADR-0024). It points at the production origins
  and the beta PostHog project, and does not serve `/kit`. From L to the
  checkpoint, deploys carry only bug fixes, copy and accessibility fixes, and
  Practice if it is ready. Each deploy is recorded in `calendar.md` with its date
  and reason. From L, anyone who checks a deploy signs in with an excluded email
  before starting a session in that browser, or the check becomes a candidate.
- **FR-029**: A written rollback step exists for the site, the web client and the
  API, and each is rehearsed once on production by L − 7. The expectation:
  the previous version is serving within 15 minutes of the decision. Rolling back
  the API does not undo a database change, so from L − 7 to the checkpoint no
  migration ships that the previous API version cannot run with. The minimum web
  version is raised only for an API change the old client cannot survive or a bug
  that corrupts learner data; the use is recorded.
- **FR-030**: Daily backups are on from L − 15. On L − 1 the founder also takes a
  full copy and keeps it outside Supabase. A copy taken the same way is restored
  into an empty database once by L − 7 and compared (SC-011). The expectation
  after a disaster: at most 24 hours of server records lost. The L − 1 copy is
  deleted by L + 30, because it holds email addresses.
- **FR-031**: A rehearsal on production between L − 12 and L − 7 walks invite,
  first session, sign-in, sync, a second browser and the Pro offer with three
  testers who are not the founder (SC-009). After the launch build is deployed, the
  short check in SC-012 is repeated.
- **FR-032**: Late setup never moves the launch date (ADR-0024).
  - If the site, the sign-up form and the production API are not all live when
    L − 15 ends, no channel post goes out until they are. The first post goes out
    the day they are live. The founder records the slip and the new projection in
    `calendar.md`; the lost days shrink the cohort and are not added at the end.
  - If the question bank or the web client is not live when L − 12 ends, the
    rehearsal starts late by the same number of days and must pass by L − 1. The Pro
    offer needs three session days, so 2027-01-14 is the last day that can work.
  - If a "must" gate still fails when 2027-01-17 ends, the launch is missed and
    the stage is killed.

**Launch, checkpoint and calendar**

- **FR-015**: L is the founder's local date on which the first learner invite is
  sent (Decision 6). Helper invites do not count. That invite goes out at 15:00 UTC
  or later, when 04:00 has passed in every inhabited time zone, so no invited
  learner is still on L − 1. This matters because `api report` drops a learner whose
  day 0 is before L, with all their later days (Claims). A device set to a wrong
  time zone can still be dropped; that is a known limit.
  The launch query shows the first recruited finish and never sets L: the earliest
  server row (`install_day_done`, or `daily_session` with `done_at`) received after
  that invite from a learner not on the exclusion list, ignoring any learner or
  install with a done day received before it.
- **FR-016**: The founder records the launch date in `calendar.md` and in
  `stage.md` (one line under Timebox) on the launch day, and passes it as
  `--launch` to every `api report` run. A correction is made in place with the
  reason; no second launch date exists.
- **FR-017**: `calendar.md` holds, for L: L − 15 (Supabase Pro, production API and
  the site live; FR-032 checked), L − 14 (first channel push), L − 12 (first
  content publish and the web client live; FR-032 checked), L − 7
  (readiness gate walked, rehearsal done, UI passes recorded, launch build made,
  invites signed off, W1 checked), L − 1 (second walk, backup, exclusion list
  saved), L (go live, W2 checked), L + 7, L + 14, L + 21 (W3, W4 and W5 checked),
  L + 13 (measured rate), L + 24 (last sign-up that can still reach day 0 in time),
  L + 26 (day-0 deadline), L + 27 (cohort count recorded), L + 56 (checkpoint),
  L + 57 (`api report` run at 15:00 UTC or later: it gives no verdict on L + 56, and
  a day 30 on L + 56 ends at 04:00 the next morning), L + 63 (decision ADR due if
  missed, ADR-0002 rule 3, or unagreed). It is generated from L by a script, and
  each entry names its owner and its evidence.
- **FR-018**: Reminders for L + 57 and L + 63 exist in the founder's own calendar,
  created on the launch day; `calendar.md` records that they were created.
- **FR-019**: Launch readiness is the list of gates below, walked on L − 7 and
  again on L − 1 and recorded in `calendar.md` with evidence. A "must" gate that
  fails blocks the first learner invite. The owner may waive a "may waive" gate in writing.
  Open tasks that only concern the mobile apps are not gates.

| Gate | Kind | Shown by |
| --- | --- | --- |
| Production database, API and settings live | must | FR-023, FR-024 |
| Supabase on Pro; restore proven; L − 1 copy taken (second walk) | must | FR-030, SC-011 |
| Question bank published; 12 tracks served | must | FR-026 |
| Site and web client live; legal text final | must | FR-027 |
| Email codes reach outside addresses; allowance raised | must | FR-025; 003 T004, 012 T045 (email part) |
| Rehearsal passed on production | must | SC-009 |
| Pro tap, invite email and work domain recorded in production | must | SC-009 |
| Rule for an "unagreed" verdict recorded in ADR-0008 (second walk) | must | Decision 5 |
| Team tap recorded in production (second walk) | may waive | SC-009 |
| Rollback rehearsed for the site, the web client and the API | must | SC-010 |
| Live analytics checks on the beta project; both sources agree | must | 005 T027 (web), SC-009 |
| Owner's UI "pass" for the core loop | must | 014 T071, ADR-0021 |
| Safari on iPhone runs onboarding, a session and a reload | must | 012 T046 (Safari part) |
| Exclusion list holds the founder and the testers | must | FR-012 |
| Invite texts signed off | must | FR-010 |
| Launch build deployed; short check passed (second walk) | must | FR-028, SC-012 |
| Channels scheduled with their source slugs | may waive | Decision 3 |
| Firefox checked | may waive | 012 T046 (Firefox part) |
| Problem report reaches the owner's inbox | may waive | 014 T072 |

### Who does what

The dates fit one person over the holidays: nothing is due on 2026-12-25 or
2027-01-01, and only what recruiting needs is due by L − 15. Steps 1 to 5 can start
before any approval, but step 4 needs Decision 7 first. The Fly.io configuration
(step 6) and the site wording (step 8) are product changes, so they need this spec approved by 2026-12-26 and the plan and
setup tasks by 2026-12-28. "Waits on" names another company whose answer can take
time; those lead times are assumed unless Claims says otherwise.

| # | Only the owner | The team prepares in advance | Waits on | Do by |
| --- | --- | --- | --- | --- |
| 1 | Buy the domain; name the site, web client and API origins (007 T001, 012 T001) | The list of places each origin goes, ready to fill | Registrar | 2026-12-26 |
| 2 | Create the Cloudflare account and its two projects; point the domain at it (007 T002, 012 T001) | Builds that pass every check | Registrar and Cloudflare, up to 24 hours | 2026-12-27 |
| 3 | Choose the mail provider, start the domain check, create the support mailbox (003 T004, 014 T001, 007 T004) | The settings list and the text of both code emails | Mail provider: domain check, perhaps an account review | Started 2026-12-28, passed 2026-12-31 |
| 4 | After Decision 7, in this order: create the production Supabase project, pay for Pro, switch to asymmetric signing keys, run `go -C api run ./cmd/api migrate`, check the Data API (FR-023), create the bank logins (003 T001, 010 T001) | Step-by-step settings; the migrations, tried on an empty database | – | 2026-12-29 |
| 5 | Create the PostHog organisation, projects and keys (005 T001 to T003) | The settings list | – | 2027-01-04 |
| 6 | Create the Fly.io account, add a card, enter the secrets, deploy the API (after 4) | The deploy configuration (none exists today) and the secrets list | Fly.io: card check | 2026-12-30 |
| 7 | Run the first publish (010 T035; after 4) | The ordered list of change sets; the check commands | – | 2027-01-04 |
| 8 | Supply the legal details and accept the text (007 T003) | The web wording of the four pages | A legal reviewer, if the owner uses one | 2026-12-31 |
| 9 | Deploy the site (007 T021; after 1, 2, 3, 6 and 8), then the web client (012 T044; after 5 and 7) | The commands and the live checks | – | Site: L − 15, 2027-01-02. Web client: L − 12, 2027-01-05 |
| 10 | Name three testers: one iPhone, one Android, one desktop; one of them does sessions on three days | Helper invites, the rehearsal script and the evidence sheet | The testers | 2027-01-04; first sessions 2027-01-06 |
| 11 | Post in the channels; ask newsletters for prices and dates | Draft posts with their source links | Newsletters: their reply | L − 14, 2027-01-03, then weekly |
| 12 | Try the rollbacks and the test restore | The written steps | – | L − 7, 2027-01-10 |
| 13 | Sign off the invite texts; record the UI "pass"; make and deploy the launch build | The texts; the reviewer report; the build steps | – | L − 7 |
| 14 | Take the backup; accept the ADR-0008 amendment (Decision 5); walk the gates again | The amendment's draft; the walk, with evidence already collected | – | L − 1, 2027-01-16 |
| 15 | Send the invites, from 15:00 UTC; record L | The recipient list and the launch query | – | L, 2027-01-17 |

### Funnel

Target: at least **50** beta cohort learners (day 0 on or before L + 26). Planning
target: **65**, a 30% margin for unsigned helpers, people counted twice and the
differences 005 flags.

| Step | Value | Basis |
| --- | --- | --- |
| Sign-up → day 0 | **35%** | **Assumed, and not made for the web.** It was set for app installs, as 50% installing times 70% finishing a session. The web has no store step, which should help; opening a link is also a weaker commitment, which may hurt. Nobody has measured either |
| Sign-ups needed for 65 | 186, planned as **190** | 65 ÷ 0.35 |
| Sign-ups needed for 50 | 143 | 50 ÷ 0.35 |
| Window in which a sign-up can still count | L − 14 … L + 24 | 2 days from sign-up to a first session |

The rate stays one number: a learner who opens the link and stops leaves no
reliable trace (Claims), and new instrumentation is out of scope.

| Week | Dates | Target sign-ups | Cumulative | Expected learners at 35% |
| --- | --- | --- | --- | --- |
| W1 | 2027-01-03 … 01-09 | 40 | 40 | 14 |
| W2 | 2027-01-10 … 01-16 | 40 | 80 | 28 |
| W3 | 2027-01-17 … 01-23 | 50 | 130 | 45 |
| W4 | 2027-01-24 … 01-30 | 25 | 155 | 54 |
| W5 | 2027-01-31 … 02-06 | 20 | 175 | 61 |
| W6 | 2027-02-07 … 02-10 | 15 | 190 | 66 |

What a different rate costs:

| Sign-up → day 0 | Sign-ups for 65 | Sign-ups for 50 |
| --- | --- | --- |
| 25% | 260 | 200 |
| 50% | 130 | 100 |

### Weekly check

At each date the founder runs the funnel query and, from L, `api report`. The
founder writes two numbers in `calendar.md`: sign-ups in the week, and
**projected learners** = day-0 learners so far + (people invited in the last 3
days + sign-ups still planned) × the current rate. "Behind" means the week's
sign-ups are under the number shown, or, from L + 7, the projection is under 50.

| Date | Checks | Behind if under | If behind |
| --- | --- | --- | --- |
| L − 7, 2027-01-10 | W1 | 30 | Post in the next two communities this week and ask five contacts to repost. Separately, if the waiting list is under 60, book the newsletter slot for W4 (Decision 3) |
| L, 2027-01-17 | W2 | 30 | Launch anyway. Post in the next community today, besides the Product Hunt listing |
| L + 7, 2027-01-24 | W3 | 38 | Post in the next community. If the newsletter is not booked, spend the paid cap on the earliest slot that runs by L + 21 |
| L + 13, 2027-01-30 | The rate | 25% | Replace 35% with the measured rate; raise W5 and W6 to what 65 learners need at that rate; use whatever is left of the paid cap |
| L + 14, 2027-01-31 | W4 | 19 | Post in every community not used yet |
| L + 21, 2027-02-07 | W5 | 15 | Last push: repost through the founder's network. Later posts cannot bring learners who count |
| L + 24, 2027-02-10 | W6 | 12 | Send the last invites that can count. No recruiting action is left |
| L + 27, 2027-02-13 | Candidates | 50 | Start the decision ADR draft (FR-021) |

The measured rate on L + 13 is day-0 learners divided by people invited on or
before L + 10. Starting the first push one week late loses about 14 learners from
the plan and leaves about 52; two weeks late leaves about 38, a miss.

### Channels

Yields and prices are estimates (assumed); none has been measured.

| Channel | Use | Cost | Expected sign-ups | Main risk |
| --- | --- | --- | --- | --- |
| **A. Developer communities**: r/kubernetes, r/devops, r/golang, r/ExperiencedDevs, Hacker News, dev.to, Lobsters, CNCF Slack; one post each | Base, W1 to W3 | 0 | 20–60 per post that stays up; 100–400 from a Hacker News front page, under 20 otherwise | Self-promotion rules; timing |
| **B. Founder's network**: LinkedIn and X posts, five people asked to repost | Base, W1 to W3 | 0 | 30–60 | Someone asked personally is a favour joiner and is excluded; only sign-ups from a public post count |
| **C. One newsletter slot** | Backstop, W4 | $300–2,500 | 30–150 | 2 to 6 weeks to book; may cost more than the cap |
| **D. Paid ads** | Not used | – | – | Lowest yield per dollar |
| **E. Product Hunt** | On L | 0 | 50–200 on the day | One day of traffic; L is a Sunday |

Every channel link is `/beta?src=<slug>`, one slug per post, stored in
`beta_signup.source` when JavaScript is on (007 FR-010).

## Success Criteria *(mandatory)*

- **SC-001**: For every plan week from L − 14 to L + 24, `calendar.md` records
  sign-ups per source against the target within 2 days of the week's end. Checked
  by the founder, weekly.
- **SC-002**: `api report --launch L --as-of <L + 27>` shows at least 50
  candidates, each with day 0 on or before L + 26. Checked once, on L + 27.
- **SC-003**: The sign-up → day 0 rate measured on L + 13 is in `calendar.md` and
  replaces the assumed 35% in "Funnel". Checked once.
- **SC-007**: On the launch day, `calendar.md` and `stage.md` carry L;
  `calendar.md` carries L + 26, L + 56 and L + 63 equal to the generator's output;
  `api report --launch L` prints the same checkpoint. Checked once.
- **SC-008**: Every "must" gate in FR-019 reads "pass" with its evidence before
  the first learner invite is sent, and every waived gate has the owner's written reason.
  Checked on L − 7 and L − 1.
- **SC-009**: Rehearsal, on production, by L − 7. Three testers (iPhone
  Safari, Android Chrome, a desktop browser), none of them the founder and none
  using an ad blocker, each:
  - receive the helper invite from the support mailbox and open its link;
  - sign in with an emailed code, which arrives within 2 minutes;
  - finish onboarding and one daily session without help;
  - sign in on a second browser, with a second emailed code, and see the same
    tracks, goals and done day.

  Within 60 seconds of each session, the server holds the done day with platform
  `web` and PostHog holds the event. `api report --launch <rehearsal date>` counts
  none of them and says "sources agree". One more session done without signing in
  also reaches both sources.

  One tester finishes sessions on three days in the same browser, which brings up
  the Pro offer, taps it and leaves an email. The Team offer follows at least 7 days
  later and is tapped before the second walk. A signed-in tester also saves a work
  email, at an address that is not a free mail provider's. Production holds the Pro
  tap, the invite email and the work domain (never the work address) by L − 7 and the
  Team tap by L − 1, read from the database, because the report counts only the
  cohort's.
- **SC-010**: In the rollback rehearsal the site, the web client and the API each
  go back one version and forward again on production, each within 15 minutes, and
  a browser with a session in progress keeps its answers. The times are recorded.
- **SC-011**: A copy of the production database restored into an empty database
  has the same row count in every sign-in account, learner, sign-up, exclusion and
  question-bank table, and `bank.py check` passes against it. Checked once, by L − 7.
- **SC-012**: After the launch build is deployed, and again on L − 1, a new browser
  on a phone and one on a desktop each go from the invite link to a finished
  session, and a signed-in session syncs within 60 seconds. The page loads no
  placeholder address, `/kit` is not served, and the done day lands in the
  production database and the beta PostHog project.

## Non-goals

- The iOS and Android apps, store listings, store accounts, the widget, push, any
  daily reminder, and Google or Apple sign-in (ADR-0021).
- An installable web app, a "what's new" screen, or any change to the daily loop,
  onboarding, streak, payer signals or instrumentation. 009 ships production
  setup, site copy and invite texts.
- Measuring who opened the invite or the link.
- A mail tool, tracking pixels, or automated invites.
- Paid acquisition beyond the $500 cap; agencies; press; a launch video.
- High availability, a second region, or point-in-time recovery.
- A public launch without an invite, though the web client's address is not
  secret and is not locked.

## Assumptions

- **The 35% rate**, the channel yields and the newsletter prices are estimates.
  The sensitivity table bounds the cost of being wrong; SC-003 replaces the rate.
- **The setup dates hold.** Only Cloudflare's lead time has a source (Claims).
  2027-01-01 and 2027-01-02 are the only slack before recruiting; FR-032 covers a
  slip.
- **The migrations succeed on Supabase.** No record shows them run there. Step 4 is
  the first try, and a failure there delays every later step.
- **One production Supabase project is enough** (Decision 7). The live
  checks that other tasks place on a development project run on production before the
  first learner invite. The founder's deletion command removes signed-in test
  accounts. Unsigned test installs stay: their day 0 is before L, so they are never
  candidates.
- **A learner opens the invite on the device they will use.** If not, the same
  link works on the other one.

## Decisions

1. ADR-0016 (store accounts) and ADR-0017 (over-the-air updates) concern the
   mobile apps and have no effect on this launch.
2. Launch scope and the gate date (2027-01-10) are ADR-0024's.
3. Recruitment channels (owner, 2026-09-30): A and B as the base over W1 to W3, E
   on L, and C as the backstop, booked for W4 only if the waiting list is under 60
   on L − 7. D is not used. Paid budget cap: $500 without a new decision. Slugs:
   `hn`, `r-kubernetes`, `r-devops`, `r-golang`, `r-experienceddevs`, `devto`,
   `lobsters`, `cncf-slack`, `linkedin`, `x`, `ph`, `nl-<name>`.
4. Still the owner's: the three testers, the invite sign-off, the legal details,
   and the UI "pass".
5. **Open, needed by L − 1 (a "must" gate)**: which source decides an "unagreed"
   verdict. No ADR says. Recommended: the server's verdict stands if, for every
   learner listed, PostHog only lacks days the server has; any other difference is
   explained first. Record it as an amendment to ADR-0008 before there is data to
   favour.

   The report prints one line for a `cohort` or `day0` difference and hides that
   learner's other days. So for those the founder compares all the learner's done
   days in the server's tables with PostHog's events, matching installs to learners
   by the server's `install` table.

   | Report line | What it shows by itself |
   | --- | --- |
   | `day N`: server "done" | PostHog lacks that day |
   | `day N`: PostHog "done" | The server lacks that day |
   | `day0`: the two dates | The source with the later date lacks the earlier day |
   | `cohort`: "in cohort" and "absent" | Not the cause: missing days, an earlier day 0, or a lost sign-in event that leaves the days under the install |

   A blocked event, a lost event and a forged upload for an install that never signed
   in cannot be told apart. The decision ADR states how many such installs the server
   has and PostHog lacks entirely.
6. **Open, needed with this spec's approval**: L is the date the first learner invite
   is sent (FR-015). Recommended: yes. If L were the first finished session, a finish
   on 2027-01-18 would move the checkpoint to 2027-03-15, past ADR-0024's limit.
7. **Open, needed before step 4**: one Supabase project, production only.
   Recommended: yes. The cost is no separate place to try database changes once
   learners arrive.

## Conflicts with other documents

- `calendar.md` and `scripts/calendar.py`: the L − 7 row expects a waiting list of
  80, which the funnel reaches on L − 1; W1 and W2 have no check; the W3 action
  ("second wave to the waiting list") has nobody left to send to, because the whole
  list is invited on L; the footnote splits the rate in two; the L − 15 row includes
  the first publish and there is no L − 12 row; the report runs on L + 56, not
  L + 57. The funnel query groups by Monday-based weeks. The launch query does not ignore learners with earlier done
  days (FR-015). The spec's tables above are final.
- 009 `plan.md`, `tasks.md` and `invites/` describe store distribution until they
  are rewritten from this spec.
- 012 FR-023 and 018 `plan.md` expect `/beta/install` to be rewritten with a link
  to the web client. FR-022 removes the page instead.
- 003 T001, 010 T001 and T035, and 012 T002 name a development Supabase project.
  This spec needs the production one. 003 `quickstart.md` step 2 says `go run .
  migrate`, which has no main package to run; step 4 has the working command.
- `stage.md` candidate 8 still mentions "test-channel distribution" and store URLs.
- `README.md` describes a pre-build gate, a widget and other kill numbers. ADR-0001,
  ADR-0002, ADR-0008 and ADR-0021 replace them.

## Claims

| Claim | Status |
| --- | --- |
| The web is the launch client; email code is the only sign-in; no reminder at launch | Verified: ADR-0021, 2026-12-24 |
| Launch is due by 2027-01-17; the date is met when the first invites go out and a recruited learner can complete a session; gate date 2027-01-10 | Verified: ADR-0024 "Decision", 2026-12-24 |
| A learner counts only if day 0 is on or before L + 26 | Verified: ADR-0008 "Consequences" |
| For L = 2027-01-17: L − 15 = 2027-01-02, L − 14 = 01-03, L − 7 = 01-10, L − 1 = 01-16, L + 13 = 01-30, L + 24 = 02-10, L + 26 = 02-12, L + 27 = 02-13, L + 56 = 03-14, L + 63 = 03-21 | Verified: `calendar.md`, generated by `scripts/calendar.py` |
| L − 12 = 2027-01-05, L + 57 = 2027-03-15 | Verified: counted from the rows above; not yet in `calendar.md` |
| `api report` gives no verdict while its as-of date is on or before the checkpoint | Verified: `api/internal/httpapi/report.go:303`, `api/internal/metrics/metrics.go:182`, 2026-12-24 |
| The API accepts only ES256 and RS256 sign-in tokens | Verified: `api/internal/httpapi/auth.go:71`, 2026-12-24 |
| A learner day starts at 04:00 local; the last inhabited zone is UTC − 11, where that is 15:00 UTC | Verified: `api/internal/day/day.go:8`, 2026-12-24. The zone is general knowledge (assumed) |
| Web learners can save a work email after sign-in; free mail addresses are refused and only the domain is recorded | Verified: `packages/app/src/flows/workEmail.ts:84-93`, `apps/web/src/screens/Done.tsx:28-32`, 2026-12-24 |
| The bank logins join `content_reader` and `content_writer`, which migration 00002 creates | Verified: `api/db/migrations/00002_content.sql:87-92`; 010 `tasks.md` T001, 2026-12-24 |
| The first offer (Pro) shows after 3 finished days and the next (Team) at least 7 days after it, on the web Done screen | Verified: `packages/app/src/flows/doors.ts:8-9,41-49`, `apps/web/src/screens/Done.tsx:58,98`, 2026-12-24 |
| After the checkpoint, any cohort difference between the sources makes the verdict "unagreed", even when both verdicts match; neither ADR-0002 nor ADR-0008 says what follows | Verified: `api/internal/httpapi/report.go:302-309`, `api/internal/metrics/metrics.go:250-286`, both ADRs, 2026-12-24 |
| The web client sends events straight to `eu.i.posthog.com` and does not queue unsent ones | Verified: `apps/web/src/ports/analytics.ts:15-25`, 2026-12-24. That common ad blockers stop them is assumed |
| The founder's deletion command finds a learner by sign-in email only and does not touch `beta_signup` | Verified: `api/internal/httpapi/deletelearner.go:55-83`; no use of `beta_signup` deletion in `api/internal`, 2026-12-24 |
| New or unconfirmed addresses get the "Confirm sign up" email, confirmed ones "Magic link or OTP"; each needs `{{ .Token }}` to show a code | Verified: supabase.com/docs/guides/auth/auth-email-passwordless, fetched 2026-12-24 |
| A nameserver change to Cloudflare can take up to 24 hours | Verified: developers.cloudflare.com/dns/zone-setups/full-setup/setup, fetched 2026-12-24 |
| No Fly.io configuration exists and nothing has been published to a production bank | Verified: no `fly.toml` and no `content/changes/published.log` in the repo, 2026-12-24 |
| The API image builds from `api/Dockerfile`; `serve` refuses to start with migrations pending or `SITE_URL` unset | Verified: `api/Dockerfile`, `api/cmd/api/main.go:52-75`, 2026-12-24 |
| The API reads `WEB_ORIGIN`, `MIN_WEB_VERSION`, the Supabase, PostHog and mail settings from its environment | Verified: `api/internal/config/config.go:39-61`, 2026-12-24 |
| The web client sends nothing to the install route until there is a done day, an offer tap or a day with nothing due | Verified: `packages/store/src/sync.ts:207-219`, 2026-12-24 |
| `api report` drops a learner whose first done day is before the launch date | Verified: `api/internal/metrics/metrics.go:151-156`, 2026-12-24 |
| The report flags cohort learners who used the web without signing in | Verified: `api/testdata/report-60.golden.txt:26`, 2026-12-24 |
| A learner is excluded by email only through their sign-in account | Verified: `api/internal/httpapi/exclude.go:125-135`, 2026-12-24 |
| `bank.py publish` runs only from a clean `main`, writes the served bundles in the same transaction and commits to `main` | Verified: `scripts/bank.py:488-561`, 2026-12-24 |
| The committed bundle has 12 tracks | Verified: 010 `tasks.md` "Final check", 2026-09-30 |
| `/beta/install` gives TestFlight and Google Play steps; the site's domain and support address are placeholders | Verified: `apps/site/src/pages/beta/install.astro:5-31`; `skillstreak.invalid` in `Footer.astro`, `astro.config.mjs`, `_headers`, `robots.txt`, 2026-12-24 |
| `/delete-account` says "there is no backup to restore from" and "it goes when you uninstall the app"; `/privacy` says the app reports iOS or Android; `/support` asks for a version shown on Profile | Verified: `delete-account.astro:22,25`, `privacy.astro:33`, `support.astro:18`, 2026-12-24 |
| The web Profile screen shows no version | Verified: no version in `apps/web/src/screens/Profile.tsx`, 2026-12-24 |
| Supported browsers: Chromium 108, Firefox 111, Safari 17 or later | Assumed: 012 `plan.md` Claims; 012 T046 checks it |
| Supabase Pro keeps 7 days of daily backups; the project is unavailable during a restore; passwords of custom roles are not kept | Verified: supabase.com/docs/guides/platform/backups, fetched 2026-12-24 |
| Supabase must be on Pro before the first beta tester | Verified: ADR-0006 |
| With a custom mail provider set in the dashboard, Supabase allows 30 sign-in emails an hour until the limit is changed; the built-in sender allows 2 | Verified: supabase.com/docs/guides/auth/auth-smtp and /auth/rate-limits, fetched 2026-12-24 |
| Safari deletes script-written storage after 7 days without interaction | Verified for the storage types it lists, LocalStorage among them: webkit.org/tracking-prevention, fetched 2026-12-24. That it covers the file storage SkillStreak uses, and that the sign-in is kept in LocalStorage (the Supabase library's default), is assumed |
| The web client asks the browser to keep its storage | Verified: `apps/web/src/storage/db.ts:22`, 2026-12-24. That it stops Safari's 7-day deletion is unverified |
| Fly.io can redeploy an earlier image; settings, secrets and database changes are not undone | Verified: docs.fly.io/blueprints/rollback-guide, fetched 2026-12-24 |
| Cloudflare Pages can return to an earlier production deployment from its dashboard | Verified: developers.cloudflare.com/pages/configuration/rollbacks, fetched 2026-12-24. That it works for directly uploaded projects is assumed; SC-010 checks it |
| `/beta` stores the source slug when JavaScript is on | Verified: `apps/site/src/pages/beta/index.astro:39-44`, 2026-12-24 |