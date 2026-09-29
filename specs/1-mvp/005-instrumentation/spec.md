# Feature Specification: Instrumentation

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-28

**Status**: Approved 2026-09-28

**Input**: `specs/1-mvp/stage.md` candidate feature 005: "computing the
kill-limit metrics and logging payer signals", within the stage scope items
"Kill-limit instrumentation, able to compute D30 active and week-1 completion
exactly as `CONTEXT.md` defines them" and "Payer signals". The stage requires
the metrics to come from two independent sources (`stage.md`, Candidate
features, Risks and Claims).

Terms (learner, daily session, daily session done, day 0, D30 active, week-1
completion, beta launch, beta cohort, kill limit, checkpoint, payer signal)
follow [`CONTEXT.md`](../../../CONTEXT.md). The kill limit and checkpoint rules
are [ADR-0002](../../../docs/adr/0002-mvp-soft-kill-limit.md) as amended by
[ADR-0008](../../../docs/adr/0008-uncapped-cohort-fixed-checkpoint.md).

This feature produces the checkpoint numbers. It adds a second source of daily
sessions done (PostHog, [ADR-0007](../../../docs/adr/0007-posthog-second-analytics-source.md)),
extends the first source (the server) to cover learners who never sign in,
computes the beta cohort, D30 active and week-1 completion from each source,
and says whether the two agree. It also defines how payer signals are stored
and counted. 006 builds the fake-door cards and the work email field and
records through what 005 defines.

Decided by the user on 2026-09-28 and not reopened here:

1. The second source is PostHog Cloud EU. The first source is the server's
   `daily_session` records. Events are keyed by the 003 install id and linked
   to the learner id after sign-in.
2. The cohort candidates are everyone who installs the beta build and reaches
   day 0, minus an exclusion list that the founder maintains in a Postgres
   table. There is no new UI for it: the list holds emails and install ids, and
   the app shows no install id. The founder asks personal-favour joiners to sign in and
   excludes them by email.
3. For learners who are not signed in, the server accepts minimal install-only
   done records, so both sources cover every cohort learner.
4. Analytics is on by default. Events carry no personal data. It is disclosed
   in the privacy policy (007) and the beta invite. There is no in-app toggle.
5. The cohort is uncapped and the checkpoint is beta launch plus 8 weeks
   (ADR-0008). The founder supplies the beta launch date.
6. The founder runs the metric report locally, as a Go command that reads the
   database and PostHog's query API. It has no endpoint and no schedule.
7. Account deletion also deletes the learner's PostHog data, for the learner's
   install ids, as part of 003's `DELETE /v1/me`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A learner who never signs in still counts (Priority: P1)

A recruited learner installs the beta build, does a daily session most days
and never creates an account. At the checkpoint, their days count in the kill
limit, in both sources.

**Why this priority**: 003 lets cohort learners skip sign-in (003 FR-002,
Decision 6). If they are invisible to the metrics, the cohort is undercounted
and the verdict is wrong, and the stage's biggest risk is already a thin cohort
(`stage.md`, Risks).

**Independent Test**: on a fresh install with a local API (Postgres in Docker)
and a mock PostHog capture, never sign in and finish daily sessions on 5
scripted local days. Confirm the server holds 5 install-only done records for
the install, the mock received 5 `daily_session_done` events, and the metric
report shows that install as one learner with 5 days done in both sources.

**Acceptance Scenarios**:

1. **Given** a learner who is not signed in, **When** they finish a daily
   session, **Then** an install-only done record for that local day reaches the
   server at the next sync opportunity (FR-003), and a `daily_session_done`
   event is captured at the first sync trigger after the day is done
   (FR-017).
2. **Given** the network is off, **When** the learner finishes daily sessions
   on 3 days, **Then** the loop behaves exactly as with network, and all 3
   records and events are sent once the network returns.
3. **Given** the same install-only done record is sent 3 times, **When** the
   server stores it, **Then** it holds exactly one record for that install and
   local day (FR-001).

---

### User Story 2 - The founder gets the checkpoint numbers from both sources (Priority: P1)

At any point after beta launch, the founder runs the metric report on their
own machine with the beta launch date. It shows the candidates so far, the
checkpoint date, the beta cohort, D30 active and week-1 completion from each
source, whether the sources agree, and, once the checkpoint has passed,
whether the kill limit was missed.

**Why this priority**: this is the stage's measurement. A wrong D30 query gives
a wrong verdict (`stage.md`, Risks: "Metric correctness"), and ADR-0002 requires
a decision ADR within 7 days of a miss.

**Independent Test**: load a scripted fixture into a local Postgres (server
source) and a fixture of PostHog query rows (second source): 60 learners with
known histories, including every case in Edge Cases. Run the report with a
given beta launch date and compare its candidates, beta cohort, day 0 values,
checkpoint date, D30 active, week-1 completion and agreement result with
hand-computed values.

**Acceptance Scenarios**:

1. **Given** a beta launch date, **When** the report runs, **Then** it shows the
   checkpoint as that date plus 56 days (FR-010).
2. **Given** a date before the checkpoint, **When** the report runs, **Then** it
   shows the candidates so far, how many of them have day 30 on or before the
   checkpoint, and no verdict.
3. **Given** the checkpoint has passed, **When** the report runs, **Then** it
   shows the beta cohort size, and D30 active and week-1 completion over the
   beta cohort as a count and a percentage per source, and "missed" if D30
   active is below 10%, week-1 completion is below 40%, or the beta cohort has
   fewer than 50 learners (FR-011).
4. **Given** candidates whose day 30 falls after the checkpoint, **When** the
   report runs, **Then** it lists them separately with their metrics, marked
   as not part of the verdict (FR-012).
5. **Given** the same data and inputs, **When** the report runs twice,
   **Then** both runs produce identical metric output.

---

### User Story 3 - A disagreement between the sources is visible, not averaged away (Priority: P1)

A sync bug drops one learner's day 3 on the server, while PostHog has it. The
report says the sources disagree and names the learner and the day.

**Why this priority**: two sources are required so that errors surface
(`stage.md`, Claims). A report that silently prefers one source defeats that.

**Independent Test**: with the US2 fixture, delete one server done record for
a cohort learner's day 3, and separately drop one PostHog row for another
learner's day 30. Run the report. Confirm that it says "sources disagree" and
lists exactly those two learner and day pairs with each source's value.

**Acceptance Scenarios**:

1. **Given** both sources hold the same beta cohort, the same day 0 per learner
   and the same done days on days 0–6 and day 30, **When** the report runs,
   **Then** it says "sources agree" (FR-013).
2. **Given** any of those differs, **When** the report runs, **Then** it says
   "sources disagree", lists every difference, and marks the checkpoint
   verdict as unagreed (FR-014).
3. **Given** a record whose device clock time is more than 5 minutes later
   than the time the server received it, **When** the report runs, **Then**
   that learner is flagged for clock skew. The flag changes no number
   (FR-015).

---

### User Story 4 - Deleting an account removes the learner from both sources (Priority: P2)

A learner deletes their account from the profile menu. Their server records and
their PostHog data are deleted, and they drop out of the metrics.

**Why this priority**: account deletion is 003 US4 (P3). This story extends it
to the data 005 adds, which is needed for privacy but used by few learners.

**Independent Test**: with the Go API pointed at a mock PostHog, create an
account on an install, send done records and events, and delete the account.
Confirm the mock received a deletion request with that install id, the server
holds no install-only or payer-signal records for it, and the install is marked
erased. Repeat with the mock returning an error, and confirm the account
deletion still succeeds and the install stays pending until a later retry
succeeds.

**Acceptance Scenarios**:

1. **Given** a signed-in learner with two installs, **When** they delete their
   account, **Then** the server requests PostHog deletion of both install ids
   with their events (FR-026).
2. **Given** PostHog fails or cannot be reached, **When** the learner deletes
   their account, **Then** the deletion of their account and server rows
   completes as in 003 and the learner sees no error, and each install id stays
   pending PostHog deletion (FR-027).
3. **Given** installs pending PostHog deletion, **When** a later account
   deletion runs or the founder runs the metric report, **Then** the pending
   deletions are retried, and each is cleared only when PostHog accepts it
   (FR-027).

---

### User Story 5 - Payer signals are counted at the checkpoint (Priority: P2)

After 006 ships, learners tap the Pro or team fake door, some leave an invite
email, and some share a work email domain. The report shows the four
payer-signal figures listed in `stage.md`, "Payer signals reported at the
checkpoint".

**Why this priority**: payer signals are reported at the checkpoint but are not
a pass/fail gate (`stage.md`), so they rank below the kill limit.

**Independent Test**: load a fixture of payer-signal records for a known beta
cohort. Run the report and compare the Pro tap rate, the team tap rate, the
invite emails per door and the count of shared work domains with
hand-computed values.

**Acceptance Scenarios**:

1. **Given** 006 calls the 005 recording function for a fake-door tap, **When**
   the next sync opportunity comes, **Then** the server holds the tap for that
   install, whether or not the learner is signed in (FR-021).
2. **Given** a cohort learner tapped the Pro door 3 times, **When** the report
   computes the Pro tap rate, **Then** that learner counts once (FR-023).
3. **Given** two cohort learners stored the same work email domain, **When**
   the report runs, **Then** that domain counts once toward "domains shared by
   2 or more learners" (FR-023).

---

### Edge Cases

- **DST transition.** Every day is the device's recorded `local_day`, and day
  N is day 0 plus N calendar days, computed on dates. A daily session done at
  23:30 on the night clocks change counts on the local day the device
  recorded. Neither source derives a day from a timestamp.
- **Timezone change around day 30.** Day 30 is day 0's date plus 30 days,
  whatever zone the learner is in. A learner who flies east and whose device
  skips that local date has no chance at day 30 and is not D30 active; a
  learner whose device repeats a local date can still only count it once. The
  zone travels with every record, so the report can show why.
- **Day 30 on the checkpoint date.** A candidate whose day 30 is the
  checkpoint date itself is in the beta cohort. Membership depends only on the
  day 0 date, so a learner's time zone cannot move them in or out.
- **Reinstall.** A reinstall gets a new install id. If the learner signs in on
  the new install, both installs resolve to their learner id and they stay one
  learner. If they never sign in, the new install is a separate learner with a
  new day 0, in both sources alike. Reconciliation cannot detect this; it is a
  known limit.
- **Two devices.** Two installs signed in to the same account resolve to one
  learner. A local day done on both devices counts once. Two devices that are
  never signed in are two learners, as above.
- **Clock skew.** `local_day` comes from the device clock and zone, and both
  sources receive the same value, so a wrong device clock moves the day in both
  and reconciliation does not catch it. The server flags a record whose
  `done_at` is more than 5 minutes after its received time (FR-015). A clock
  set in the past cannot be detected.
- **Sign-in after days of unsigned use.** The install-only records of days
  0–N stay as they are. At sign-in, 003 links the install to the learner and
  uploads the same days as `daily_session` rows. The server source counts each
  local day once per learner (FR-006), so nothing is double counted and
  nothing is merged or rewritten.
- **Account switch on one install.** 003 moves the install's link to the
  learner who signed in last (`api/db/queries/learner.sql:8-13`). The install's
  records then count for that learner. PostHog follows the same rule through
  the latest `install_linked` event (FR-005).
- **Account deletion (003 `DELETE /v1/me`).** The learner's server rows are
  hard-deleted by 003. 005 also deletes the install-only and payer-signal
  records of every install linked to the learner, marks those installs erased
  (FR-025), and deletes their PostHog data (FR-026). Erased installs are left
  out of the candidates in both sources, so the sources still agree, even
  before PostHog finishes deleting. The app returns to the fresh-install state
  with the same install id (`apps/mobile/src/db.ts:483-487`); later records
  from it are stored but stay excluded.
- **PostHog deletion fails.** The account deletion still completes; the
  install stays pending PostHog deletion and is retried (FR-027). The metrics
  are unaffected, because erased installs are excluded either way.
- **Events still queued at deletion.** PostHog deletes only events captured
  before the deletion request. The app therefore sends no event captured
  before the account deletion once the deletion is confirmed (FR-028).
- **Signed out, or sign-in expired.** Install-only done records do not depend
  on sign-in (FR-003), so days done while signed out or while a token is stale
  still reach the server.
- **PostHog outage or long offline period.** Events queue on the device and
  are sent later. Each event carries its own `local_day`, so a late event still
  counts on the right day. An event that is never delivered appears as a
  disagreement (US3). The learner never sees an analytics error.
- **Record still in flight at the checkpoint.** A learner who did day 30
  offline and has not opened the app since has not uploaded it yet. The report
  flags every cohort learner with no server record received after the end of
  their day 30 (FR-015). The report can be re-run.
- **Beta cohort under 50.** The kill limit is missed on cohort size alone. The
  report still shows D30 active and week-1 completion over the beta cohort,
  and the candidates whose day 30 falls after the checkpoint, separately.
- **Personal-favour joiners.** The founder asks them to sign in and excludes
  them by email. The app shows no install id, so a joiner who never signs in
  can be excluded by install id only if the founder already has it.
- **Forged uploads.** The install-only endpoint takes no token, so anyone can
  post records for a random install id. Such an install exists only on the
  server, so it shows up as a disagreement (a learner missing in PostHog), not
  as a silent change to the verdict.
- **Days done before this feature ships.** The app backfills install-only
  records for every local day done (FR-003). PostHog gets no backfill; those
  days predate beta launch and fall outside the candidates (FR-008).
- **Dev and test installs.** Only beta builds send to the production API and
  the beta PostHog project. Dev builds send to a separate dev PostHog project
  (FR-016), so dev installs never reach cohort data. Days before the beta
  launch date never start a candidate.
- **Sessions saved before 003.** They have no time zone. Their install-only
  records carry a null zone and count like any other day (FR-001).

## Requirements *(mandatory)*

### Functional Requirements

**Install-only done records (first source)**

- **FR-001**: The API accepts install-only done records without a sign-in
  token. Each record carries exactly: install id, `local_day`, `done_at`
  (device clock) and the IANA time zone the day's session was built in, which
  is null for sessions saved before 003. The server adds the time it received
  the record. A record with a null zone counts like any other, because
  `local_day` is authoritative and the zone is informational. It stores at most one record
  per install and local day; a re-send, changed or not, has no effect. The
  field set is minimal: `local_day` is the counted fact; `done_at` exposes a
  future-dated clock against the received time (FR-015); the time zone is the
  only zone the server has for a learner who never signs in (003's
  `timezone_change` is learner-only), and explains a missed or doubled local
  date. No card, track, goal, review or device field is sent.
- **FR-002**: The API rejects a whole batch of install-only records if any
  record has an install id that is not a UUID, a `local_day` that is not a
  date, a missing or non-positive `done_at`, or a time zone that is an empty
  string. A null time zone is accepted. The server
  never recomputes `local_day`. The minimum app version check applies as in
  003.
- **FR-003**: The app sends an install-only done record for every local day
  with a daily session done on the device, whether or not a learner is signed
  in, including days done before this feature shipped. It sends at the same
  moments as 003 sync (003 FR-014): app open, network return while open, and
  after a daily session done. A record is marked sent only after the server
  confirms it. Sending never delays showing or answering a card.
- **FR-004**: Signing in does not copy, move or merge install-only records into
  `daily_session` or any learner row. The install's link to the learner, which
  003 records at sign-in, is the only join.

**Learners, days and cohort (both sources)**

- **FR-005**: Each source identifies a learner by a learner key: the learner
  id the install is linked to, or the install id if it is not linked. The
  server takes the link from its `install` table. PostHog takes it from the
  install's latest `install_linked` event. All installs with the same learner
  key are one learner.
- **FR-006**: A learner's done days are the distinct local days on which the
  source holds a done record for any of the learner's installs. On the server
  that is `daily_session` rows with `done_at` set for the learner id, together
  with the install-only done records of the learner's installs. In PostHog it
  is the `daily_session_done` events of the learner's installs. A local day
  counts once per learner, however many records or devices report it.
- **FR-007**: Day 0 is a learner's earliest done day. Day N is day 0 plus N
  calendar days, computed on dates.
- **FR-008**: The candidates are the learners whose day 0 is on or after the
  beta launch date, who are not excluded (FR-009), and who have no erased
  install (FR-025). The beta cohort is every candidate whose day 30 is on or
  before the checkpoint date. There is no cap on its size (ADR-0008).
- **FR-009**: The exclusion list holds emails and install ids, stored
  lower-cased in a Postgres table. The founder maintains it through a
  founder-run command, without an app release, a code change, an HTTP endpoint
  or any new UI; the app does not display the install id. An install id
  excludes the learner that install resolves to. An email is resolved to a
  learner id through the identity provider's user store when the report runs.
  Emails from the list are stored only in that table and never sent to
  PostHog.
- **FR-010**: The checkpoint is the beta launch date plus 56 days. The founder
  supplies the beta launch date to the report; the report does not derive it.
- **FR-011**: The report computes, per source, over the beta cohort and
  exactly as `CONTEXT.md` defines them: beta cohort size; D30 active, the share
  with a done day on day 30; week-1 completion, the share with done days on at
  least 4 of days 0–6. Once the checkpoint date has passed, the kill limit is
  missed if D30 active is below 10%, if week-1 completion is below 40%, or if
  the beta cohort has fewer than 50 learners (ADR-0002 as amended by
  ADR-0008).
- **FR-012**: The metric report is a Go command that the founder runs locally
  against the database and PostHog's query API. It has no API endpoint and no
  schedule. Its inputs are the beta launch date, which the founder passes when
  running it, and the exclusion list, which it reads from its table. Apart
  from retrying pending PostHog deletions (FR-027), it changes nothing, and on
  the same data and inputs it gives the same metric output. It shows: run time,
  beta launch date, checkpoint date, candidate count, beta cohort size, both
  sources' metrics, the agreement result, every difference, every flag, the
  verdict once the checkpoint has passed, the candidates whose day 30 falls
  after the checkpoint with their metrics marked as outside the verdict, the
  count of installs pending PostHog deletion, and the payer-signal figures.

**Reconciliation**

- **FR-013**: The sources agree when they have the same beta cohort, the same
  day 0 for each cohort learner, and the same done or not-done value for each
  cohort learner on each of days 0–6 and day 30. With agreement, both sources
  give identical metrics by construction. No tolerance applies.
- **FR-014**: When the sources do not agree, the report says "sources
  disagree" and lists each difference as learner key, what differs (cohort
  membership, day 0, or day N), the server value and the PostHog value. It
  shows both sources' metrics and marks the verdict as unagreed. It never
  picks, averages or corrects one source with the other.
- **FR-015**: The report flags, without changing any number: clock skew, a
  server record whose `done_at` is more than 5 minutes after its received
  time; an inconsistent day, a record whose `local_day` differs from the date
  of `done_at` in its own time zone (records with a null zone are not
  checked); and possibly pending, a cohort learner with no server record
  received after the end of their day 30 in their latest known time zone, or
  UTC if none is known.

**PostHog (second source)**

- **FR-016**: The app sends events to PostHog Cloud EU through the PostHog
  React Native SDK. There are two PostHog projects, each with its own project
  key chosen by build profile: beta builds send to the beta project, and
  development builds send to a separate dev project. Test runs send nothing.
  The report and account deletion use the beta project only, so dev installs
  never reach cohort data. The install id is the PostHog distinct id. The app does not call
  PostHog's identify or alias, and the metrics do not rely on PostHog merging
  persons. Each install that sends events has a PostHog person, so that FR-026
  can delete its events.
- **FR-017**: The app sends exactly two events:
  - `daily_session_done`, once per done day, captured at the start of the
    first sync run after the daily session is done (a 003 FR-014 trigger that
    finds a sync already in flight is a no-op, as in 003, so the capture waits
    for the next run), with
    `local_day`, `done_at` and `time_zone`, the same values as the
    install-only record (FR-001);
  - `install_linked`, after each successful sign-in (003 `PUT /v1/me`), with
    `learner_id`.

  Autocapture, app lifecycle events, screen views, session replay and feature
  flags are off.
- **FR-018**: Events carry no email, name, email domain, invite email or free
  text, and the beta PostHog project stores no client IP. Analytics is on by
  default, has no in-app toggle, and is disclosed in the privacy policy (007)
  and the beta invite (009).
- **FR-019**: Capturing and sending events never blocks, delays or changes the
  daily loop. Events captured offline are sent when the network returns. A
  PostHog failure is never shown to the learner.
- **FR-020**: The report reads the second source through PostHog's query API.
  The reconciliation and metric logic takes PostHog data as rows of install
  id, event name, `local_day`, `done_at`, `time_zone` and `learner_id`, so a
  fixture of such rows can stand in for PostHog.

**Payer signals**

- **FR-021**: The API accepts, without a sign-in token and keyed by install id,
  three payer-signal records, each with a device-generated unique id and the
  device time:
  - `fake_door_tap`: door (`pro` or `team`);
  - `fake_door_invite`: door and the invite email;
  - `work_domain`: the domain of a work email. The email itself is never sent.

  A re-send of the same id has no effect. Payer signals are sent at the same
  moments as FR-003, whether or not the learner is signed in, and are never
  sent to PostHog.
- **FR-022**: 005 provides one app function per payer-signal record that
  stores it on the device and queues it for sending. 006 calls these
  functions; it owns the cards, the invite field, the work email field and
  what they accept.
- **FR-023**: The report computes, over the beta cohort, with learners
  resolved as in FR-005:
  - Pro tap rate: learners with at least one Pro tap, divided by beta cohort
    size;
  - team tap rate, computed the same way;
  - invite emails per door: distinct emails left through each door;
  - shared work domains: domains whose latest stored value is shared by 2 or
    more learners.
- **FR-024**: Payer-signal figures come from the server alone and the report
  labels them single-sourced. They are reported, not gated (`stage.md`).

**Account deletion**

- **FR-025**: When 003 deletes an account (003 FR-006), the server, in the same
  transaction as the learner's rows and before their link to the installs is
  cleared, deletes the install-only done records and payer-signal records of
  every install linked to that learner and marks those installs erased and
  pending PostHog deletion. An erased install carries nothing but its random
  id, the erasure time and its PostHog deletion state. Records later sent from
  an erased install are stored and stay excluded (FR-008).
- **FR-026**: In the same `DELETE /v1/me` request, after FR-025, the server
  asks PostHog to delete the person and all events of each of the learner's
  install ids. A deletion is done when PostHog accepts the request with no
  deletion error; PostHog then deletes the events asynchronously.
- **FR-027**: If a PostHog deletion is not accepted (an error status, a
  deletion error, a timeout or no network), the account deletion still
  completes as 003 defines it and the learner sees no error from PostHog. The
  install stays pending PostHog deletion. Pending deletions are retried by every
  later `DELETE /v1/me` and at every run of the metric report, and cleared only
  when accepted. The PostHog calls are made through one client that tests
  replace with a mock.
- **FR-028**: After the server confirms an account deletion, the app sends no
  PostHog event that was captured before the deletion.

### Key Entities

- **Install-only done record**: install id, local day, done time, time zone,
  received time. At most one per install and local day. Not owned by a learner
  row; reaches a learner only through the install's link.
- **Install (extended from 003)**: gains an erased time and a PostHog deletion
  state (pending or done), set when the linked account is deleted.
- **Learner key**: how each source identifies one learner: the linked learner
  id, or the install id if unlinked.
- **Candidate**: a learner whose day 0 is on or after beta launch, not
  excluded and not erased. The beta cohort is the candidates whose day 30 is
  on or before the checkpoint.
- **`daily_session_done` event**: PostHog event, distinct id = install id,
  with local day, done time and time zone.
- **`install_linked` event**: PostHog event, distinct id = install id, with
  learner id.
- **Exclusion list**: emails and install ids the founder maintains in a
  Postgres table, read when the report runs.
- **Payer-signal record**: fake-door tap, fake-door invite or work domain, keyed
  by install id.
- **Metric report**: the output of FR-012, computed from both sources.

## Success Criteria *(mandatory)*

- **SC-001**: For a scripted fixture of 60 learners covering every edge case
  above (unsigned, sign-in after 4 days, two devices, reinstall, DST, timezone
  change on day 29, day 30 on the checkpoint date, account deletion, excluded
  by install id and by email, clock skew), the report's candidates, beta
  cohort, day 0 per learner, checkpoint date, D30 active, week-1 completion and
  flags equal hand-computed values, and the sources agree. Checked
  automatically against a local Postgres and fixture PostHog rows.
- **SC-002**: Removing any single done record from one source for a cohort
  learner on day 0–6 or day 30, or adding one, makes the report say "sources
  disagree" and list exactly that learner and day. Checked automatically.
- **SC-003**: Sending the same install-only records 3 times, including a retry
  after a dropped confirmation, leaves the server with one record per install
  and local day. Checked automatically.
- **SC-004**: A learner who did days 0–3 unsigned, then signed in and synced,
  has exactly 4 done days on the server source, and the same 4 in PostHog.
  Checked automatically.
- **SC-005**: Across the app test suite, every call to the mocked PostHog
  client captures one of the two events of FR-017 with only its listed
  properties, uses the install id as distinct id, and never calls identify or
  alias. Checked automatically.
- **SC-006**: After account deletion with a mock PostHog that accepts, the
  server holds no install-only or payer-signal records for the learner's
  installs, those installs are erased and not pending, the mock received one
  deletion request covering every install id with events, and the report
  leaves them out of both sources. Checked automatically.
- **SC-007**: For a fixture of 55 candidates with a given beta launch date,
  where 47 have day 30 on or before launch plus 56 days and 8 have it after,
  the report shows a checkpoint of launch plus 56 days, a beta cohort of 47,
  "missed: beta cohort under 50", the 8 later candidates listed separately,
  and metrics over the 47 only. Checked automatically.
- **SC-008**: For a fixture of payer-signal records, the four figures of
  FR-023 equal hand-computed values. Checked automatically.
- **SC-009**: With both the API and PostHog unreachable, the median time from
  submit to verdict on the AVD over 20 answers is within 50 ms of the same
  measurement with both reachable (003 SC-003 method). Checked on device.
- **SC-010**: With a mock PostHog that returns an error or times out, account
  deletion returns success, the learner's server rows are gone, and the
  installs stay pending; a later `DELETE /v1/me` by another learner or a
  report run against a mock that accepts clears them. Checked automatically.

## Out of scope

- The fake-door cards, the invite email field, the work email field and their
  copy and validation (006).
- The privacy policy text (007) and the beta invite text (009).
- Any metric beyond candidates, beta cohort size, checkpoint, D30 active,
  week-1 completion and the four payer-signal figures: no funnels,
  dashboards, per-track or per-goal metrics, streak metrics, screen analytics,
  crash reporting or session replay.
- Any PostHog event beyond the two in FR-017, including app opens, card
  answers, onboarding steps and sign-in prompts.
- Showing any metric, analytics data or install id inside the app.
- A report endpoint, a hosted report or a scheduled report run.
- An in-app analytics toggle, and the recruitment channel (009).
- Correcting one source from the other, or detecting reinstalls of unsigned
  learners.
- Live checks against a real PostHog project or a real Supabase project. They
  need accounts the user owns and are user-owned tasks in `tasks.md`.

## Assumptions

- **Both sources start from the same device values.** Assumed, and accepted:
  the sources are independent in transport, storage and query, not in how the
  device computes `local_day`. Device-side day computation is covered by 003
  SC-006 and the 001 tests, not by reconciliation.
- **Every cohort learner's device reaches the network at least once after their
  day 30.** Assumed; FR-015 flags those who have not.
- **Personal-favour joiners agree to sign in when asked.** Assumed; one who
  does not stays in the cohort unless the founder has their install id.
- **The whole beta cohort runs a build that includes 005.** Assumed: 005 ships
  before beta launch (stage.md build order).
- **Live PostHog is not needed to build or test 005.** The SDK calls are
  checked against a mock, the deletion calls against a mock server, and the
  metric logic against fixture rows (FR-020, FR-027); the Go tests already run
  against Postgres in Docker (`api/main_test.go:27-32`).

## Claims

| Claim | Status |
| --- | --- |
| Every existing API route except `/healthz` requires a sign-in token, so 003 accepts nothing account-free | Verified: `api/handlers.go:48-57`, `api/auth.go:17-41`, 2026-09-28 |
| `daily_session` has `learner_id NOT NULL`, `install_id`, `local_day`, `done_at`, `time_zone`, `received_at`; not unique per learner and day | Verified: `api/db/migrations/00001_init.sql:37-48`, 2026-09-28 |
| `install` has `id`, `learner_id` (FK `ON DELETE SET NULL`), `first_seen_at`, `linked_at`; nothing personal | Verified: `api/db/migrations/00001_init.sql:11-16`, 2026-09-28 |
| Deleting the learner row clears every install's link, so the learner's install ids must be read before it (FR-025) | Verified: `ON DELETE SET NULL` at `api/db/migrations/00001_init.sql:13`; `DeleteLearner` first in `api/handlers.go:497-503`, 2026-09-28 |
| An install's link moves to the learner who signed in last on it | Verified: `api/db/queries/learner.sql:8-13`, `api/handlers.go:101-107`, 2026-09-28 |
| `timezone_change` is keyed by learner, so the server has no zone for an unsigned install | Verified: `api/db/migrations/00001_init.sql:72-78`, 2026-09-28 |
| `DELETE /v1/me` deletes the learner row (cascade) and then the identity provider user, and a retry works without a learner row | Verified: `api/handlers.go:495-510`, 2026-09-28 |
| The install id is created in device migration 3 and survives sign-out and account deletion | Verified: `apps/mobile/src/db.ts:81-82`, `:483-487`, 2026-09-28 |
| Every sync carries the install id | Verified: `apps/mobile/src/sync.ts:96-97`, 2026-09-28 |
| API tests run against Postgres 17 in Docker via testcontainers, with a fake identity provider served by `httptest` | Verified: `api/main_test.go:27-32`, `api/helpers_test.go:25-63`, 2026-09-28 |
| No PostHog package is installed in the app yet | Verified: no match for `posthog` in `apps/mobile/package.json`, 2026-09-28 |
| PostHog's Expo install is `npx expo install posthog-react-native expo-file-system expo-application expo-device expo-localization` | Verified: `npx ctx7@latest docs /websites/posthog_libraries_react-native` (posthog.com/docs/libraries/react-native), 2026-09-28 |
| The SDK takes a `host` option; the EU ingestion host is `https://eu.i.posthog.com` | Verified: same source, 2026-09-28 |
| App lifecycle events are captured by default since SDK 4.39.0, so they must be turned off | Verified: same source, 2026-09-28 |
| The SDK has a `disabled` option, safe to call while disabled | Verified: same source, 2026-09-28 |
| PostHog runs SQL (HogQL) through `POST /api/projects/:project_id/query` | Verified: `npx ctx7@latest docs /websites/posthog` (posthog.com/docs/sql), 2026-09-28 |
| The first 1 million product analytics events a month are free | Verified: same command (posthog.com/docs/product-analytics/pricing), 2026-09-28 |
| PostHog deletion is by person: `POST /api/projects/:project_id/persons/bulk_delete/` takes `distinct_ids` (up to 1,000 per request) and `delete_events` (default false), and answers 202 with `persons_found`, `persons_deleted`, `events_queued_for_deletion` and `deletion_errors` | Verified: `npx ctx7@latest docs /websites/posthog` (posthog.com/docs/api/persons), 2026-09-28 |
| Event deletion is asynchronous: events are queued for deletion, only events captured before the request are deleted, and the queue can be checked at `GET …/persons/deletion_status` | Verified: same command (posthog.com/docs/api/persons, posthog.com/docs/privacy/data-storage), 2026-09-28 |
| The deletion API needs a personal API key sent as `Authorization: Bearer` | Verified: same command (posthog.com/docs/privacy/data-storage), 2026-09-28 |
| PostHog's private API (query and deletion) for an EU project is served from an EU app host, not `app.posthog.com` or `us.posthog.com` | Assumed; the docs show a `<ph_app_host>` placeholder and US examples. Verify in `plan.md` |
| How long PostHog takes to process queued event deletions | Assumed unknown; not needed for the metrics, since erased installs are excluded (FR-008) |
| An install that sends events without identify has a PostHog person that `bulk_delete` by `distinct_ids` finds, or the SDK can be configured so it does (FR-016) | Assumed; posthog-js defaults to `person_profiles: 'identified_only'` (posthog.com/docs/references/posthog-js, 2026-09-28), and the React Native SDK's behaviour was not checked. Verify in `plan.md`: if false, FR-026 deletes nothing |
| The app can drop PostHog events queued before an account deletion (FR-028) | Assumed; verify against the SDK in `plan.md` |
| MVP event volume stays far under the free tier (about 100 learners × 90 days × 1 event ≈ 9,000 events) | Assumed: arithmetic on a guessed candidate count, not measured |
| The SDK keeps queued events across app restarts and sends them when back online | Assumed; verify in `plan.md` against the SDK source or docs |
| A PostHog project can be set to discard client IP addresses | Assumed; verify in `plan.md`. FR-018 depends on it |
| PostHog Cloud EU keeps events at least until the checkpoint (8 weeks after beta launch) | Assumed; verify retention on the free tier in `plan.md` |
| SDK default properties (device model, OS and app version) are not personal data | Assumed |
| Default-on analytics with disclosure in the privacy policy and beta invite, no toggle, is legally adequate for EU learners | Assumed; not checked by anyone qualified |
| Emails can be resolved to learner ids through the identity provider's admin API when the report runs | Assumed; verify in `plan.md` against Supabase docs |
| Kill-limit metrics can be computed from the server plus a second analytics source | Verified: `api/metrics_test.go` (`TestMeasureCohort60`, `TestReconcileSingleDifference`) and `api/report_test.go` (`TestReportCohort60`) pass on `api/testdata/cohort-60.json`, 2026-09-29 |
| SC-009: verdict time is unaffected by an unreachable API and PostHog | Verified on the AVD `skillstreak`, dev build, 2026-09-29: median `verdict_ms` over 24 answers each, API reachable 59.5 ms, API port black-holed on the device (`iptables … --dport 8080 -j DROP`, requests hang; PostHog client keyless so it sends nothing) 75.5 ms; difference 16 ms, within 50 ms. Airplane mode could not be used: the debug dev client cannot load its bundle from Metro with it on |
| FR-003 offline: install-only records arrive once the network returns | Verified on the AVD, 2026-09-29: two days done with the API port black-holed (emulator clock moved one day), both rows on the server 5 s after the rule was removed and the app reopened |
