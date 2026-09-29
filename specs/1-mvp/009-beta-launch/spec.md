# Feature Specification: Beta Launch

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-29

**Status**: Draft (written 2026-09-29 under the owner's pre-authorisation; the
recruitment channel, the store account type, the OTA policy and the paid
budget cap are the owner's decisions and are presented as options with a
recommendation, not taken here)

**Input**: `specs/1-mvp/stage.md` candidate feature 009: "test-channel
distribution and the cohort recruitment plan" (`stage.md:141`); the Risks
entry "Recruiting 50 learners whose day 0 falls within 26 days of beta
launch … `009` needs a named channel before beta launch" (`stage.md:179-182`);
the Early decision "Recruitment channel … settled in 009" (`stage.md:168-172`);
and the two stage Claims rows that name 009: "50 recruited learners reach
day 0 within 26 days of launch — Assumed … `009` must turn it into a plan"
(`stage.md:203`) and "External TestFlight testers need Beta App Review before
install — Assumed; verify when `009` is specced" (`stage.md:205`).

Terms (learner, client, install, beta launch, beta cohort, daily session
done, day 0, checkpoint, kill limit, D30 active, week-1 completion) follow
[`CONTEXT.md`](../../../CONTEXT.md). The checkpoint and cohort rules are
[ADR-0002](../../../docs/adr/0002-mvp-soft-kill-limit.md) as amended by
[ADR-0008](../../../docs/adr/0008-uncapped-cohort-fixed-checkpoint.md); the
launch deadline is [ADR-0004](../../../docs/adr/0004-mvp-build-timebox.md).

This feature puts the finished app in recruited learners' hands and gets at
least 50 of them to day 0 in time to count. It has four parts: how each
client is distributed (TestFlight, Google Play testing, the web client once
012 ships), the recruitment funnel and calendar, the beta invite, and the
launch-readiness gates that turn "beta launch" into one recorded date with a
computed checkpoint. It builds nothing learner-facing beyond one install page
on the 007 site; its product code is build configuration under
`apps/mobile/`.

What 009 relies on from earlier features, and does not repeat:

- 003 already answers `426 app_too_old` when `X-App-Version` (the app's
  `expo.version`, `apps/mobile/src/sync.ts:31`) is below the server's
  `MIN_APP_VERSION` (`api/auth.go:42-47`), and the app then stops syncing and
  shows "update the app to keep your progress backed up"
  (`apps/mobile/App.tsx:107`, `:288`). That is the kill switch; 009 only
  defines when it is pulled.
- 005 keys the beta PostHog project by the build's `EXPO_PUBLIC_POSTHOG_KEY`
  (`apps/mobile/src/analytics.ts:13-15`) and says the beta token lives only
  in the beta build environment "which 009 defines" (005 plan.md, "Two
  projects"). 005 also gives the founder `api exclude add <email|install id>`
  and `api report --launch <date>`.
- 007 supplies `/beta` (sign-up form, `beta_signup` rows with `source`),
  `/beta/done`, `/privacy`, `/terms`, `/support` and `/delete-account`, and
  hands the three store URLs to 009 (007 tasks.md T022).
- 004 (draft) needs from 009 an EAS project id if its push provider is Expo,
  and the APNs key and FCM credentials uploaded with `eas credentials`
  whichever provider is picked; 009 is written so it does not depend on that
  choice or on the API host choice (003 T005), but names what each needs.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The founder recruits enough learners in time (Priority: P1)

From two weeks before launch to 26 days after it, the founder runs the
chosen channel, watches sign-ups per week against the plan, sends invites,
and knows by day +27 whether at least 50 recruited learners reached day 0.

**Why this priority**: a beta cohort under 50 is a miss on its own (ADR-0008
rule 3), and `stage.md` calls it the most likely way to miss. Everything
else in the stage is measured through this cohort.

**Independent Test**: with the API running against a copy of the production
database and a fixture of `beta_signup` rows dated across the window, run the
weekly funnel query in `plan.md` ("Funnel query") and `api report --launch
<date> --as-of <launch + 27>`; confirm the query gives sign-ups per ISO week
and per `source`, and the report's candidate count is the number with day 0
on or before launch + 26.

**Acceptance Scenarios**:

1. **Given** the channel is chosen and the plan's weekly targets are written
   into `calendar.md`, **When** any week of the window ends, **Then** the
   founder can read sign-ups that week per source from one query and compare
   them with that week's target (FR-020, SC-001).
2. **Given** a sign-up row, **When** the founder sends the invite by hand,
   **Then** the invite carries the install links for both mobile clients,
   the analytics disclosure, the 30-day ask and the support address, and
   nothing else is needed to install (FR-010, FR-011).
3. **Given** day +27 has passed, **When** the founder runs `api report`,
   **Then** it shows how many candidates have day 0 on or before launch + 26,
   and the founder records that number in `calendar.md` next to the target
   (FR-021, SC-002).
4. **Given** sign-ups are below the week's target at the end of any week,
   **When** the founder reads the calendar, **Then** it names the backstop
   action for that week (FR-020).

---

### User Story 2 - A recruited learner installs on iPhone (Priority: P1)

An engineer who signed up on `/beta` gets an invite, opens the TestFlight
link on their iPhone, installs the beta and finishes their first daily
session the same day. They never see a store listing, a price or a request
to create an account.

**Why this priority**: iOS is one of the two launch clients. External
TestFlight testers can only install once Apple's Beta App Review has passed
the first build, so this story fixes the launch date.

**Independent Test**: a person who is not an App Store Connect user of the
account opens the public TestFlight link on an iPhone that has never had
the app, installs, completes onboarding and one daily session, and the
founder sees one `install_day_done` row for a new install id within 60 s of
the session (005 FR-003) and a `daily_session_done` event in the beta PostHog
project.

**Acceptance Scenarios**:

1. **Given** the first `production` build was submitted to an external
   TestFlight group, **When** Beta App Review passes, **Then** the public
   link installs the build on a device outside the developer team (FR-001,
   FR-003).
2. **Given** an installed beta, **When** the learner opens it, **Then** it
   talks to the production API and the beta PostHog project (FR-005) and
   the Profile screen shows the app version that the server accepts (FR-006).
3. **Given** the learner opens the app 90 days after the build was uploaded,
   **When** TestFlight has expired it, **Then** a newer build has been
   available for at least 30 days before that date (FR-008).

---

### User Story 3 - A recruited learner installs on Android (Priority: P1)

The same as US2 on Android: the invite's Play link opens the internal
testing listing, the learner joins, installs from Google Play and finishes a
daily session.

**Why this priority**: the second launch client. Play internal testing needs
no review and is live within minutes, so Android can launch even if Apple's
review is late; the plan uses that.

**Independent Test**: as US2, with a Google account that is on the internal
testers list, on an Android phone.

**Acceptance Scenarios**:

1. **Given** the first `production` AAB is on the internal testing track and
   the learner's Google account is in the testers list, **When** they open
   the opt-in link, **Then** they can install from Google Play (FR-002,
   FR-003).
2. **Given** the internal testers list is at its 100-address cap, **When**
   the next learner is invited, **Then** the invite sends them to the closed
   testing track instead, which was opened and reviewed before launch
   (FR-002, edge case "Play internal cap").
3. **Given** an installed beta, **When** the learner opens it, **Then**
   scenario US2.2 holds unchanged.

---

### User Story 4 - A favour joiner and the founder are kept out of the cohort (Priority: P1)

The founder, the three dry-run testers and anyone the founder asked to join
as a personal favour use the same beta build. They sign in when asked, the
founder excludes them by email, and `api report` never counts them.

**Why this priority**: CONTEXT.md "Beta cohort" excludes them, and one
uncounted favour joiner is a wrong verdict at the margin of 50.

**Independent Test**: on a production build, the founder and one helper each
finish a daily session, sign in, and are excluded with `api exclude add`;
`api report --launch <date>` lists neither as a candidate and says "sources
agree".

**Acceptance Scenarios**:

1. **Given** a person the founder asked to join as a favour, **When** the
   founder sends them the invite, **Then** the invite is the "helper"
   variant that asks them to sign in with a named email before their first
   session (FR-012).
2. **Given** they signed in, **When** the founder runs `api exclude add
   <email> --note favour`, **Then** the next `api report` excludes them in
   both sources (FR-013; 005 FR-009).
3. **Given** a helper who never signs in, **When** the founder cannot learn
   their install id, **Then** they stay in the cohort and the founder records
   it in `calendar.md` as a known contamination (005 edge case
   "Personal-favour joiners") (FR-013).

---

### User Story 5 - Beta launch is one date and the checkpoint follows from it (Priority: P1)

The day the first recruited learner finishes a daily session, the founder
writes the launch date down, computes the checkpoint (launch + 56 days), the
day-0 deadline (launch + 26) and the decision-ADR deadline (checkpoint + 7),
and puts all four in the calendar.

**Why this priority**: 005 takes the launch date as an input it never derives
(005 FR-010); ADR-0008 says the checkpoint "is known at beta launch"; a launch
date recorded a week late shifts every deadline.

**Independent Test**: with a fixture where the first non-excluded
`install_day_done` row has `local_day` 2026-12-20, run the launch query in
`plan.md`; confirm it returns 2026-12-20, and that `api report --launch
2026-12-20` prints checkpoint 2027-02-14. Confirm `calendar.md` after the
launch task lists 2026-12-20, 2027-01-15, 2027-02-14 and 2027-02-21.

**Acceptance Scenarios**:

1. **Given** the first recruited learner's daily session done reaches the
   server, **When** the founder runs the launch query, **Then** it returns
   that row's `local_day` and the founder records it as the beta launch date
   the same day (FR-015, FR-016).
2. **Given** the launch date, **When** the founder runs `api report --launch
   <date>`, **Then** the checkpoint it prints equals the one in
   `calendar.md` (FR-017).
3. **Given** the calendar is written, **When** the founder opens it, **Then**
   it shows the four dates and a reminder entry at checkpoint + 7 for the
   decision ADR (FR-017, FR-018).

---

### Edge Cases

- **Beta App Review rejects the first build.** Apple sends a reason; the
  founder fixes it and resubmits. The plan submits the first external build
  on day −14 so that one rejection and one resubmission (each budgeted at 3
  days) still pass by day −3 (FR-007). If it is still not passed on day 0,
  Android launches alone: the launch date is the first Android learner's
  day 0, and iOS invites go out when the review passes. iPhone sign-ups are
  held, not lost; their day 0 must still fall by launch + 26.
- **A tester's TestFlight build expires.** Builds expire 90 days after
  upload. Launch build uploaded on day −14 expires around day +76, after the
  checkpoint (day +56), so no cohort learner loses the app before their
  day 30. The plan still uploads a fresh build no later than day +45 so the
  90-day clock never ends inside a learner's days 0–30 (FR-008).
- **A tester reinstalls.** A reinstall gets a new install id (005 edge case
  "Reinstall"). If they sign in, the two installs resolve to one learner; if
  not, they are two learners with two day 0s. The invite says "sign in if you
  reinstall or change phone" so the common case is covered; the rest is a
  known limit already accepted in 005.
- **A tester on both platforms.** Two installs. Signed in to one account they
  are one learner; two unsigned installs are two learners (CONTEXT.md
  "Install"). The invite carries both links, so this happens; the count is
  what CONTEXT.md defines, not corrected.
- **Sign-up after the day-0 deadline.** A sign-up whose earliest possible
  day 0 is after launch + 26 still gets an invite: they are a "later
  candidate" reported separately (ADR-0008 rule 4) and evidence for an
  extension cohort if one is needed. The funnel targets count only sign-ups
  that can reach day 0 by launch + 24 (two days for install and first
  session).
- **Play internal testers list reaches 100.** Internal testing caps at 100
  testers. The closed testing track is opened and submitted for review on
  day −14 as the overflow; its opt-in link replaces the internal link in
  invites from the 90th Android address on (FR-002).
- **New personal Play account rules.** A personal developer account created
  after 2023-11-13 must run a closed test with 12 testers for 14 continuous
  days before production access. Production is out of scope for the beta, so
  this never blocks launch; it is a reason to open the closed track early
  anyway (Claims).
- **The kill switch is pulled.** Raising `MIN_APP_VERSION` above a build's
  `expo.version` makes every install of that build stop syncing and show the
  update notice; the daily loop keeps working (003 edge case "Server down or
  API version too old"). Days done on a refused build still count once the
  learner updates and sync resumes, because records are marked sent only
  after the server confirms them (005 FR-003). It is pulled only for an
  incompatible API change or a data-corrupting bug, never for a copy fix
  (FR-009).
- **An OTA update breaks the app.** `eas update --republish` of the previous
  update on the same channel rolls back at the next app open. OTA changes
  are JavaScript only; anything native is a new build and a new TestFlight
  review (FR-009).
- **A learner is on a build older than the latest OTA update.** Nothing
  breaks: `runtimeVersion` follows `expo.version`, so an update only reaches
  builds it was built for.
- **The invite lands in spam or is never opened.** The invite is sent by hand
  from the support mailbox (007 T004), one per sign-up, plain text, no
  tracking. A sign-up with no install after 3 days gets one reminder; after
  that, nothing (FR-011). Unopened invites are the funnel's install-rate
  loss, budgeted in the assumptions.
- **Supabase Free plan pauses the project.** ADR-0006 requires Pro before
  the first beta tester installs; it is a readiness gate (FR-019).
- **The API host is not chosen by day −21.** 003 T005 and 004's host ADR are
  open on 2026-09-29. The production API must answer over HTTPS by day −21
  for the dry run; the gate lists it (FR-019). 009 does not pick the host.
- **Launch slips past 2026-12-20.** ADR-0004 allows one cut-scope slip to
  2027-01-17. Every relative date in this spec is unchanged; `calendar.md`
  is regenerated from the new date (FR-017).

## Requirements *(mandatory)*

### Functional Requirements

**Distribution**

- **FR-001**: iOS is distributed through TestFlight. The dry run uses an
  internal group (App Store Connect users, no review). Recruited learners
  install through one external group's public link; the first build added
  to that group goes through Beta App Review before anyone outside the
  account can install. The public link is the only iOS link in invites.
- **FR-002**: Android is distributed through Google Play testing tracks. The
  dry run and the first recruited learners use the internal testing track
  (testers listed by Google account email, up to 100, live within minutes,
  not subject to standard review). A closed testing track is created,
  populated with the same first build and submitted for review by day −14,
  and its opt-in link is used from the 90th Android address on. Production
  release is out of scope.
- **FR-003**: Both store builds come from one EAS `production` build profile
  (`apps/mobile/eas.json`): `distribution: store`, a `beta` update channel,
  and the environment in FR-005. A `preview` profile (Android APK,
  `distribution: internal`, same API, the dev PostHog project) exists for
  sideload smoke tests only and is never given to a learner. iOS builds are
  cloud builds; this Mac has no Xcode (memory
  `project_dev_machine_no_simulator.md`).
- **FR-004**: Signing is managed by EAS: an Android upload keystore and an
  Apple distribution certificate and provisioning profile generated and
  stored by EAS credentials. No signing file is committed
  (`apps/mobile/.gitignore` already ignores `*.jks`, `*.p8`, `*.p12`,
  `*.mobileprovision`).
- **FR-005**: The beta build's environment is set per EAS environment, not
  in the repo: `EXPO_PUBLIC_API_URL` (production API origin),
  `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (all production values from 003 T001,
  T002), and `EXPO_PUBLIC_POSTHOG_KEY` set to the beta project token (005
  T002). The `preview` environment holds the dev PostHog token. The server's
  `MIN_APP_VERSION` is set on the API host, not in the app. A build made with
  the wrong environment is not distributed (SC-005 checks the pair).
- **FR-006**: Versioning: `expo.version` in `apps/mobile/app.json` is the app
  version the server checks (`X-App-Version`). The launch build is `1.0.0`.
  Any change that needs a new native binary bumps the minor version
  (`1.1.0`); a JavaScript-only change shipped as an OTA update does not
  change `expo.version`. Build numbers (`ios.buildNumber`,
  `android.versionCode`) are EAS remote and auto-incremented. The Profile
  screen shows `expo.version` and, when available, the update id.
- **FR-007**: The first external TestFlight submission happens on or before
  day −14, with the test information Apple requires (beta description,
  feedback email = support address, privacy policy URL from 007, and a note
  that sign-in is optional so no demo account is needed). A rejection is
  fixed and resubmitted within 3 days.
- **FR-008**: A fresh `production` build is uploaded to both tracks no later
  than day +45, so that no learner's days 0–30 can cross a 90-day TestFlight
  expiry, and whenever a native change ships.
- **FR-009**: OTA policy: `expo-updates` is included in the beta build with
  `runtimeVersion: { policy: "appVersion" }` and the `beta` channel. OTA
  updates carry only bug fixes, copy and content-bundle changes; no new
  feature and nothing native. Every update is published from a tagged commit
  and recorded in `calendar.md`. Rollback is `eas update --republish`. The
  kill switch (`MIN_APP_VERSION` above the refused build) is pulled only for
  an API change the old build cannot survive or a bug that corrupts learner
  data, and its use is recorded in `calendar.md` with the date.

**Recruitment and invite**

- **FR-010**: The invite is a plain-text email sent by hand from the support
  mailbox to each `beta_signup` row, with two variants: "learner" (recruited
  through the channel) and "helper" (founder's dry-run testers and favour
  joiners). Both contain: what SkillStreak is in one line; the iOS public
  TestFlight link and the Android opt-in link, or a link to the install page
  (FR-014) that carries them; that the daily session is about 3 minutes; the
  30-day ask ("do your session most days for 30 days; that is the whole
  test"); that analytics is on by default, what the two events are, that
  they carry no personal data, with a link to `/privacy` (005 FR-018,
  ADR-0007); that sign-in is optional but recommended if they reinstall or
  change phone; the support address; how to leave (uninstall, and the
  deletion paths on `/delete-account`). The helper variant adds: "please
  sign in with <email> before your first session so we can leave you out of
  the numbers". No learner count, no price, no promise of a public release.
- **FR-011**: One invite per sign-up, within 24 hours of the sign-up during
  the window; one reminder after 3 days without an install where the
  founder can tell (Android: the tester list shows joins; iOS: TestFlight
  shows installs per tester for email invites, not for the public link);
  nothing after that. Sign-ups are read with the 007 `psql` command; the
  invite date is not stored anywhere.
- **FR-012**: The exclusion workflow: before the dry run, the founder adds
  their own emails and the three dry-run testers' emails with `api exclude
  add <email> --note dry-run`. Every helper is asked to sign in before their
  first session (FR-010) and is added the day the invite goes out, not after.
  `api exclude list` is run on day −1 and day +27 and its output saved into
  `calendar.md`.
- **FR-013**: A helper who never signs in and whose install id the founder
  cannot obtain stays in the cohort; the founder records the name and date
  in `calendar.md` under "known contamination" so the checkpoint ADR can
  state it.
- **FR-014**: The 007 site gains one page, `/beta/install`, under
  `apps/site/src/pages/beta/install.astro`: the two store links, the three
  install steps per platform (open the link, install TestFlight / join the
  test, install the app), the disclosure line with the `/privacy` link, and
  the support address. It is linked only from invites, carries `noindex`,
  and is styled by 007's layout and tokens (007 FR-004). It links back to
  `/beta` for anyone who arrives without a sign-up. Once 012 ships, it gains
  a "use it in your browser" link to the web client; nothing else changes.

**Launch, checkpoint and calendar**

- **FR-015**: Beta launch means, operationally: the first learner who is
  not on the exclusion list has a daily session done on a beta client, as
  evidenced by the earliest server row for that learner (`install_day_done`
  or `daily_session` with `done_at`, 005 FR-006) whose `received_at` is on
  or after the go-live moment (the first invite sent). The beta launch date
  is that row's `local_day`. Web learners count the same way once 012 ships
  (ADR-0011).
- **FR-016**: The founder records the beta launch date in
  `specs/1-mvp/009-beta-launch/calendar.md` and in `stage.md` (one line
  under Timebox) on the launch day, and passes it as `--launch` to every
  `api report` run. If the date must be corrected, the correction is made in
  place with the reason; no second launch date exists.
- **FR-017**: `calendar.md` holds, for the recorded launch date L: L − 21
  (production API and Supabase Pro live, dry-run builds uploaded), L − 14
  (external TestFlight submitted, closed track submitted, dry run done),
  L − 7 (readiness gate closed, invites drafted, waiting list at target),
  L (go live), L + 7, L + 14, L + 21 (weekly funnel reviews), L + 24 (last
  sign-up that can still reach day 0 in time), L + 26 (day-0 deadline),
  L + 27 (cohort count recorded), L + 45 (fresh build deadline), L + 56
  (checkpoint; `api report` run), L + 63 (decision ADR due if missed,
  ADR-0002 rule 3). It is generated from L by a script (plan.md "Calendar
  generator") so the arithmetic is never done by hand, and each entry names
  its owner and its evidence.
- **FR-018**: A calendar reminder exists outside the repo (the founder's
  calendar) for L + 56 and L + 63, created on the launch day; `calendar.md`
  records that it was created.
- **FR-019**: Launch readiness is a checklist of testable gates in
  `plan.md`, walked on day −7 and recorded in `calendar.md`; every gate is
  "pass" before the first invite goes out. The gates: every never-cut
  feature's `tasks.md` final check is done (001 T037, 002 T025, 003 T043,
  004's final task once it exists, 005 T029, 006 T024, 011 T043) with no
  pending-user item that touches the daily loop, streak, push, payer
  signals or instrumentation; 003 live checks T023, T031–T033 and 005 live
  check T027 pass on production accounts; the production API answers
  `/healthz` over HTTPS with `MIN_APP_VERSION=1.0.0`, `SITE_URL`, the
  Supabase production values and the beta PostHog values set; Supabase is on
  Pro (ADR-0006); 007 T021 is live and T003's legal review has closed (no
  draft line on `/privacy` or `/terms`); the store listings carry the
  privacy, support and delete-account URLs; the dry run (SC-004) passed on
  both platforms; the exclusion list holds the founder and the dry-run
  testers; the channel is chosen and its first post or send is scheduled;
  the invite copy is signed off by the owner.
- **FR-020**: The recruitment plan is a funnel with numbers (below,
  "Funnel") and a weekly target per ISO week of the window, written into
  `calendar.md` for the chosen channel. Each week's entry names the backstop
  if the week misses its target by more than 25%: post in the next community
  on the list, send the second wave to the waiting list, or trigger the paid
  backstop within the owner's cap.
- **FR-021**: On L + 27 the founder runs `api report --launch L --as-of
  L+27` and records the candidate count with day 0 ≤ L + 26 in
  `calendar.md`. If it is under 50, the founder starts the decision ADR
  draft now rather than at L + 56, because the verdict on cohort size is
  already known (ADR-0008 rule 3).

### Funnel

Target: at least **50** beta cohort learners (day 0 ≤ L + 26). Planning
target: **65**, a 30% margin, because 50 exactly leaves no room for the
known contaminations (helpers who never sign in, reinstalls of unsigned
installs) and for the disagreement flags 005 raises.

| Step | Rate | Basis |
| --- | --- | --- |
| Sign-up → install (opens the invite, installs one client) | 50% | Assumed. Hand-sent plain-text invites to people who typed their email in the last 3 weeks; TestFlight and Play each add one extra step (install TestFlight; join the test) |
| Install → day 0 (finishes the first daily session) | 70% | Assumed. Onboarding is account-free and under 60 s (002 SC-001) and the first session is at most 12 cards; the loss is people who open once and leave |
| Sign-up → day 0 | 35% | product of the two |
| Sign-ups needed for 65 day-0 learners | **186 → 190** | 65 ÷ 0.35 |
| Window in which a sign-up can still reach day 0 by L + 26 | L − 14 … L + 24 | 2 days from sign-up to first session |
| Weeks in the window | 5.5 | 38 days ÷ 7 |
| Average sign-ups per week | 35 | 190 ÷ 5.5 |

Weekly targets are front-loaded, because sign-ups before launch are a
waiting list that installs on day 0 and every pre-launch day 0 is
impossible (candidates need day 0 ≥ L):

| Week | Days | Target sign-ups | Cumulative | Note |
| --- | --- | --- | --- | --- |
| W1 | L − 14 … L − 8 | 40 | 40 | first channel push; waiting list |
| W2 | L − 7 … L − 1 | 40 | 80 | second push; invites drafted |
| W3 | L … L + 6 | 50 | 130 | launch week; waiting list invited on L |
| W4 | L + 7 … L + 13 | 25 | 155 | |
| W5 | L + 14 … L + 20 | 20 | 175 | |
| W6 | L + 21 … L + 24 | 15 | 190 | last invites that can count |

Sensitivity, so the owner can see what the assumptions cost:

| Sign-up → day 0 | Sign-ups needed for 65 | Sign-ups needed for 50 |
| --- | --- | --- |
| 25% | 260 | 200 |
| 35% (plan) | 186 | 143 |
| 50% | 130 | 100 |

Both rates are measured, not assumed, from W3 on: install rate from the
Play tester list and TestFlight's tester count against sign-ups invited;
day-0 rate from `api report` candidates against installs. If the measured
sign-up → day 0 rate at L + 13 is under 25%, the W5–W6 targets are raised to
what that rate needs, and the backstop channel is triggered (FR-020).

### Channel options (the owner's decision)

The channel is not chosen here (`stage.md` Early decisions: "Owner: the
user"). Numbers are the author's estimates and are labelled assumed; none
has been measured for this product.

| Option | Cost | Expected sign-ups | Reason to believe | Risk |
| --- | --- | --- | --- | --- |
| **A. Developer communities**: r/kubernetes, r/devops, r/golang, r/ExperiencedDevs, Hacker News (Show HN), dev.to, Lobsters, CNCF Slack, one post each, spread over W1–W3 | 0, about 2 h per post | 20–60 per subreddit post that stays up; 100–400 from an HN post that reaches the front page, under 20 if it does not | README:70-72 names exactly these as reachable from Egypt at zero cost; the landing card is a real question, which is what these audiences share | Self-promotion rules: some subreddits remove posts; HN is a lottery; timing is not controllable to the day |
| **B. Founder's network**: direct messages and a LinkedIn / X post to former colleagues and engineering contacts, plus asking 5 people to repost | 0, about 4 h | 30–60 | Warm audiences convert best; the founder is a senior engineer with a relevant network | The line between a recruited learner and a favour joiner blurs: someone asked personally is excluded (CONTEXT.md); only people who sign up from a public post count |
| **C. Newsletter placement**: one paid slot in a DevOps or backend newsletter (TLDR DevOps, Console, Pointer or similar) in W1 or W3 | $300–2,500 per slot (assumed; prices are not public for every title) | 30–150 per slot | Audience match; a fixed date, which A lacks | 2–6 weeks lead time to book (assumed); above a small test budget |
| **D. Paid ads**: Reddit or X ads targeted at DevOps/backend interests | $500 test | 10–30 | Controllable spend and timing | Lowest yield per dollar; the audience uses ad blockers; needs creative |
| **E. Launch listing**: Product Hunt or a similar launch-day listing on L | 0, about 3 h | 50–200 on the day | Early adopters who install betas; a TestFlight link is accepted | One day of traffic; needs a polished listing; may bring learners outside the target audience |

**Recommendation**: A + B as the base (zero cost, the README's own claim
about reachability, and enough posts that one good one carries the
target), E on launch day, and C as the backstop booked in advance for W4
only if the waiting list is under 60 on L − 7. D is not recommended. Whatever
is chosen, SC-001 and SC-002 measure it the same way: sign-ups per week per
`source`, and candidates by L + 27. Every channel link is `/beta?src=<slug>`
with one slug per post (`hn`, `r-kubernetes`, `linkedin`, `ph`, `nl-<name>`),
which 007 stores in `beta_signup.source` when JavaScript is on (007 FR-010).

The **paid budget cap** is the owner's call; the plan proposes $500 as the
test cap and nothing above it without a new decision.

### Key Entities

- **Beta build**: one EAS `production` build of `apps/mobile` at an
  `expo.version`, uploaded to TestFlight and Play; the artefact every
  cohort learner runs.
- **Track**: a store test channel: TestFlight internal group, TestFlight
  external group (public link), Play internal testing, Play closed testing.
- **Invite**: the plain-text email to one sign-up, learner or helper
  variant.
- **Install page**: `/beta/install` on the 007 site.
- **Launch date (L)**: the beta launch date, recorded once, input to
  `api report`.
- **Calendar**: `calendar.md`, generated from L, with owners and evidence
  per entry.
- **Readiness gate**: one testable item in the plan's checklist, walked on
  L − 7.
- **Channel**: the recruitment source chosen by the owner, identified by
  `source` slugs.

## Success Criteria *(mandatory)*

- **SC-001**: For every ISO week from L − 14 to L + 24, the funnel query
  gives sign-ups that week per `source`, and `calendar.md` records the
  number against that week's target within 2 days of the week's end.
  Checked by the founder, weekly.
- **SC-002**: `api report --launch L --as-of L+27` shows at least 50
  candidates with day 0 on or before L + 26. Checked once, on L + 27.
- **SC-003**: The measured sign-up → day 0 rate over W1–W3 sign-ups, taken
  at L + 13, is recorded in `calendar.md` and in this spec's Funnel table in
  place of the assumed 35%. Checked once.
- **SC-004**: Dry run: three people who are App Store Connect users or Play
  internal testers, none the founder, each install the `production` build
  from TestFlight (internal group) and from Play internal testing, complete
  onboarding and one daily session, and within 60 s the server holds their
  `install_day_done` row and the beta PostHog project holds their
  `daily_session_done` event; `api report --launch <dry-run date>` shows all
  three excluded and "sources agree". One of them then receives an OTA
  update on the next app open and sees the changed copy; one is refused with
  `MIN_APP_VERSION` raised on a throwaway API instance and sees the update
  notice while the loop keeps working. Checked on devices, before L − 7.
- **SC-005**: The build submitted to the external group and to Play was
  made from the `production` profile with the production environment:
  `eas build:list` shows the profile, and the build's inlined
  `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_POSTHOG_KEY` (read from the JS
  bundle in the artefact) equal the production API origin and the beta
  PostHog token's public prefix. Checked once per build.
- **SC-006**: Beta App Review passes the first external build on or before
  L − 3, and Play internal testing shows the build as available on or before
  L − 14. Checked in App Store Connect and Play Console; dates recorded in
  `calendar.md`.
- **SC-007**: On the launch day, `calendar.md` and `stage.md` carry L, and
  `calendar.md` carries L + 26, L + 56, L + 63 equal to the generator's
  output for L; `api report --launch L` prints the same checkpoint. Checked
  once.
- **SC-008**: Every readiness gate in FR-019 reads "pass" with its evidence
  in `calendar.md` before the first invite is sent. Checked on L − 7 and
  again on L − 1.

## Non-goals

- Public release on either store, store screenshots beyond what the test
  tracks require, App Store / Play review for production, pre-registration.
- Paid acquisition beyond the owner's test cap (proposed $500); agencies;
  influencer deals.
- Press, blog posts, a launch video, a changelog.
- Any change to the daily loop, onboarding, streak, push, payer signals or
  instrumentation; 009 ships configuration and one site page.
- An in-app "what's new", forced-update dialog beyond 003's notice, or an
  in-app feedback form (TestFlight's own feedback and the support address are
  enough).
- Choosing the push provider or the API host (004 plan.md "Decisions needing
  an ADR"; 003 T005). 009 names what each needs from it: an EAS project id
  (created here, needed by Expo push tokens), the APNs key and FCM
  credentials uploaded with `eas credentials` (needed by every provider
  option), and `MIN_APP_VERSION`, `SITE_URL`, the Supabase and PostHog
  variables set on whichever host is chosen.
- Web client distribution mechanics (012 specifies deploy and URL); 009
  only links to it from `/beta/install` once it ships.
- Enterprise or ad-hoc iOS distribution outside TestFlight.

## Assumptions

- **The funnel rates** (50% install, 70% day 0) are assumed; the sensitivity
  table bounds the cost of being wrong, and SC-003 replaces them with
  measurements at L + 13.
- **Channel yields and costs** are assumed from general experience with
  developer communities, not measured for this product.
- **Beta App Review turnaround** is not published by Apple. Apple states
  that 90% of App Review submissions are reviewed in under 24 hours; the
  plan assumes Beta App Review is similar and budgets 3 days per pass and
  one rejection (FR-007).
- **Play closed-testing releases are reviewed** (only internal testing is
  documented as not subject to standard review), and review can take up to
  7 days or longer for some accounts; the plan submits the closed track on
  L − 14 and does not need it before L + 7.
- **`expo-updates` works with Expo SDK 57 and the current native dependency
  set** without further config; checked at the first `production` build.
- **A 90-day TestFlight expiry counted from upload** applies per build; the
  L + 45 refresh keeps every learner's day 30 inside a live build.
- **The owner enrols as an individual on both stores** (see Decisions
  needing an ADR); the timelines below assume it. An organisation account
  adds D-U-N-S and legal-entity verification of unverified length.
- **Apple Developer Program enrolment completes within days**: Apple says to
  contact them if confirmation has not arrived within 24 hours of purchase,
  and identity verification can add time; the plan gives it 14 days of lead.
- **Play developer account verification takes up to 5 days** (Google's own
  figure) plus the Android-device check for new personal accounts.

## Decisions needing an ADR (flagged, not taken)

1. **Store account type: individual or organisation.** Individual: fastest
   (no D-U-N-S, no legal entity), $99/year Apple and $25 once Google, but
   Apple lists the founder's personal legal name as the seller, and a
   personal Play account created after 2023-11-13 must run a 12-tester,
   14-day closed test before production (irrelevant for the beta, relevant
   for stage 2). Organisation: a legal entity and a D-U-N-S number on both
   stores, seller name is the company, no personal-account testing rule on
   Play. Switching later: Apple can convert an individual membership to an
   organisation (assumed); Play cannot convert a personal account and the
   app would be transferred to a new organisation account (assumed).
   Recommendation: individual now, because the beta needs no production
   release and the timebox is 82 days from today; revisit at the stage-2
   grill.
2. **OTA updates in the beta build (`expo-updates`) on or off.** On: bug
   fixes reach every install at the next open without a store round-trip,
   at the cost of one dependency, a runtime that checks for updates at
   launch, and the discipline in FR-009. Off: every fix is a new build plus
   Beta App Review for anything "significant" (Apple guideline 2.2). Hard to
   reverse once installs exist, because a build without `expo-updates`
   cannot be reached OTA. Recommendation: on, with FR-009 as the policy.

Not an ADR but the owner's call, recorded in `tasks.md` as user-owned:
the recruitment channel, the paid budget cap, the invite copy sign-off, the
launch date confirmation.

## Conflicts with stale docs

- `README.md:18-35` still gates product code behind the Enki post-mortem and
  a demand probe; dropped by ADR-0001. This feature is the launch, not the
  probe.
- `README.md:107-121` describes a one-track, four-format MVP with a widget;
  the stage ships all tracks, eight formats, and the widget is first to cut
  (`stage.md`, ADR-0003, ADR-0004).
- `README.md:123-131` measures "D7 ≥ 25%" at month 1–3 and
  `README.md:137-144` kills on "D30 < 10% after three months live"; the
  stage measures D30 active and week-1 completion over a 50-learner cohort
  at L + 56 (ADR-0002, ADR-0008). This spec follows the ADRs.
- `docs/idea.md:110-111` says "no Expo web target"; ADR-0011 adds a web
  client after launch. `/beta/install` links to it once 012 ships.
- `stage.md:76-81` lists the cut order as widget, web client, motion polish,
  tracks; ADR-0004 lists widget, motion polish, tracks. ADR-0011 inserted
  the web client; ADR-0004 was not amended. Not 009's to fix; noted.
- `stage.md:93` says "day 0 on a beta install"; `CONTEXT.md` "Beta cohort"
  says "on any beta client" since ADR-0011. This spec uses the CONTEXT.md
  wording.

## Claims

| Claim | Status |
| --- | --- |
| TestFlight: internal testers are up to 100 App Store Connect users; external testers up to 10,000; "When you add the first build of your app to a group, the build gets sent to App Review … A review is required only for the first build. Subsequent builds may not require a full review"; "You can test a build for up to 90 days" | Verified: developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview, fetched 2026-09-29 |
| TestFlight: "Designate up to 100 members of your development team who hold the Account Holder, Admin, App Manager, Developer, or Marketing role as beta testers"; "invite up to 10,000 external testers"; "Your builds are automatically sent for review once they're added to a group"; public links exist; up to 100 builds | Verified: developer.apple.com/testflight/, fetched 2026-09-29 |
| Internal TestFlight testers need no Beta App Review | Verified: the internal-testers help page names no review and the overview ties review to inviting external testers; developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers, fetched 2026-09-29 |
| Apple guideline 2.2: TestFlight betas must comply with the guidelines, cannot be distributed for compensation, and "Significant updates to your beta build should be submitted to TestFlight App Review before being distributed to your testers" | Verified: developer.apple.com/app-store/review/guidelines/ (2.2), fetched 2026-09-29 |
| Apple guideline 2.5.2: apps "may not download, install, or execute code which introduces or changes features or functionality of the app" | Verified: same page, fetched 2026-09-29. That JavaScript bug-fix updates through `expo-updates` are accepted practice is Assumed (Expo's documented product; not stated by Apple), and FR-009 limits OTA to fixes for that reason |
| App Review: "On average, 90% of submissions are reviewed in less than 24 hours" | Verified: developer.apple.com/distribute/app-review/, fetched 2026-09-29. Applies to App Review; Beta App Review turnaround is Assumed similar |
| Apple Developer Program: $99/year; individuals' "personal legal name will be listed as the seller"; organisations need a legal entity, a D-U-N-S number, and a work email on the organisation's domain; "If you haven't received a membership confirmation within 24 hours of your purchase, contact us" | Verified: developer.apple.com/support/enrollment/, fetched 2026-09-29 |
| Google Play: internal testing "up to 100 testers", "available to testers within minutes", "might not be subject to standard Play policy or security reviews"; closed testing lists up to 2,000 users each; opt-in link only once the app status is Published; open testing is public | Verified: support.google.com/googleplay/android-developer/answer/9845334, fetched 2026-09-29 |
| Google Play: personal accounts created after 2023-11-13 "must run a closed test before applying to publish your app to production"; "At least 12 testers must be opted in … for the preceding 14 days"; internal testing does not count; production-access review "usually takes seven days or less" | Verified: support.google.com/googleplay/android-developer/answer/14151465, fetched 2026-09-29 |
| Google Play: $25 one-time registration fee; Personal or Organization account type; new personal accounts must verify access to an Android device | Verified: support.google.com/googleplay/android-developer/answer/6112435, fetched 2026-09-29 |
| Google Play: identity "Verification can take up to 5 days"; organisations need a D-U-N-S number | Verified: support.google.com/googleplay/android-developer/answer/13628312, fetched 2026-09-29 |
| Google Play: "For certain developer accounts, we'll take more time to thoroughly review your app … review times of up to seven days or longer in exceptional cases" | Verified: support.google.com/googleplay/android-developer/answer/9859751, fetched 2026-09-29. Whether closed-testing releases are always reviewed is Assumed yes (only internal is documented as exempt) |
| Google Play policy: an app "may not download executable code … from a source other than Google Play", but "This restriction does not apply to code that runs in a virtual machine or an interpreter … (such as JavaScript…)" | Verified: support.google.com/googleplay/android-developer/answer/9888379, fetched 2026-09-29 |
| EAS Free plan: 15 Android and 15 iOS builds per month, low-priority queue, EAS Update to 1,000 MAU, EAS Submit included; Starter is $19/month plus usage | Verified: expo.dev/pricing, fetched 2026-09-29 |
| `eas.json` build profiles take `distribution` (`internal`/`store`), `channel`, `env`, `extends`, `autoIncrement`; `cli.appVersionSource: remote`; submit profiles take Android `track` (default `internal`) and iOS `ascAppId`; `eas build:submit` supports `--groups` for TestFlight internal groups and `--what-to-test` | Verified: `npx ctx7@latest docs /expo/eas-cli` (README, `eas-json` types, `projectFiles.ts`), 2026-09-29 |
| `EXPO_PUBLIC_` variables are inlined into the JS bundle at build time from EAS environment variables or the profile `env` | Verified: `npx ctx7@latest docs /expo/expo` (`guides/environment-variables.mdx`, `build/eas-json.mdx`), 2026-09-29 |
| `expo-updates`: `npx expo install expo-updates && eas update:configure` sets `updates.url` and `runtimeVersion: { policy: "appVersion" }`; native changes need a new build; `eas update --channel <c>` publishes; updates apply at the next launch | Verified: same command (`eas-update/introduction.mdx`, `runtime-versions.mdx`, `debug.mdx`, `build/updates.mdx`), 2026-09-29. `--republish` as the rollback command is Assumed from the same docs' vocabulary; plan.md verifies |
| EAS Submit to Google Play needs a Google Service Account key; the first `eas submit` creates the first release on the internal testing track and the app "stays in draft status in Play Console until you complete the store listing and setup tasks" | Verified: same command (`submit/android.mdx`), 2026-09-29 |
| Internal-distribution build URLs are public to anyone with the link unless the project setting is changed | Verified: same command (`build/internal-distribution.mdx`), 2026-09-29; `preview` builds are therefore never sent to learners |
| The app's `X-App-Version` is `app.expo.version`; 426 sets `update_required` and the notice text is "update the app to keep your progress backed up" | Verified: `apps/mobile/src/sync.ts:31`, `:75`, `:104`; `apps/mobile/App.tsx:107`, `:288`, 2026-09-29 |
| The API's version gate is `MIN_APP_VERSION` from the environment, checked in `versionOK` | Verified: `api/main.go:44`, `api/auth.go:42-47`, 2026-09-29 |
| `app.json` has `android.package: com.skillstreak.mobile`, `version: 1.0.0`, `ios.usesAppleSignIn`, no `ios.bundleIdentifier`, no `extra.eas.projectId`, no `updates` block; `apps/mobile/eas.json` does not exist | Verified: `apps/mobile/app.json:1-39`; `ls apps/mobile/eas.json` fails, 2026-09-29 |
| Expo SDK is `~57.0.25`, React Native 0.86.3; `posthog-react-native`, `expo-apple-authentication`, `@react-native-google-signin/google-signin` are installed; `expo-updates` is not | Verified: `apps/mobile/package.json:9-22`, 2026-09-29 |
| `.gitignore` ignores `*.jks`, `*.p8`, `*.p12`, `*.mobileprovision`, `.env*.local` under `apps/mobile` | Verified: `apps/mobile/.gitignore`, 2026-09-29 |
| This Mac has no Xcode or iOS simulator; iOS builds must be cloud builds | Verified: memory `project_dev_machine_no_simulator.md`, 2026-09-27 |
| 005 provides `api exclude add|remove|list` and `api report --launch --as-of`, and the beta PostHog token is to be set by "the beta build's environment, which 009 defines; the repo has no `eas.json` yet" | Verified: `specs/1-mvp/005-instrumentation/plan.md:143-166`, `:231-238`; tasks.md T001–T003, T014, T029 done, 2026-09-29 |
| 007 supplies `/beta` with `?src=` attribution stored in `beta_signup.source` (JavaScript on), `/beta/done`, `/privacy`, `/terms`, `/support`, `/delete-account`; the `psql` read of the list; the support mailbox is 007 T004 | Verified: `specs/1-mvp/007-static-site/spec.md` FR-010–FR-012; `plan.md` "Founder-run commands"; `tasks.md` T004, T022, 2026-09-29 |
| The launch deadline is 2026-12-20 with one slip to 2027-01-17; a learner counts only if day 0 ≤ launch + 26 (day 30 ≤ launch + 56) | Verified: `docs/adr/0004`, `docs/adr/0008` "Consequences", 2026-09-29 |
| Dates for L = 2026-12-20: L − 21 = 2026-11-29, L − 14 = 2026-12-06, L − 7 = 2026-12-13, L + 24 = 2027-01-13, L + 26 = 2027-01-15, L + 27 = 2027-01-16, L + 45 = 2027-02-03, L + 56 = 2027-02-14, L + 63 = 2027-02-21; for L = 2027-01-17: L + 26 = 2027-02-12, L + 56 = 2027-03-14, L + 63 = 2027-03-21; today to 2026-12-20 is 82 days | Verified: Python `datetime` arithmetic, 2026-09-29 (L + 45 and L + 24 computed the same way) |
| Supabase must be on Pro before the first beta tester installs | Verified: `docs/adr/0006-supabase-postgres-and-auth.md:16`, 2026-09-29 |
| 004's push provider and the API host are undecided | Verified: `specs/1-mvp/004-streak-push/plan.md:166-202` ("Decisions needing an ADR"), `003-api-sync/tasks.md` T005 open, 2026-09-29 |
| The final-check task ids: 001 T037, 002 T025, 003 T043, 005 T029 (done), 006 T024, 011 T043; the outside-tester tasks 001 T036 and 002 T024 are open | Verified: each `tasks.md`, 2026-09-29 |
| Funnel rates, channel yields, newsletter prices and lead times | Assumed, see Assumptions; measured by SC-001–SC-003 |

## Edits to make in `stage.md` after this spec is approved

Not made here (nothing outside this folder). Replace these two Claims rows in
place:

```
| External TestFlight testers need Beta App Review before install | Assumed; verify when `009` is specced, since it affects the launch date |
```

with

```
| External TestFlight testers need Beta App Review of the first build; internal testers (up to 100 App Store Connect users) and Play internal testing (up to 100 testers, live within minutes) do not; Play closed testing is reviewed | Verified: 009 spec.md Claims (Apple and Google help pages fetched 2026-09-29). Launch math: first external build submitted at L − 14 |
```

and

```
| 50 recruited learners reach day 0 within 26 days of launch | Assumed. Highest-cost assumption; `009` must turn it into a plan |
```

with

```
| 50 recruited learners reach day 0 within 26 days of launch | Assumed; planned in 009 spec.md "Funnel": 190 sign-ups by L + 24 at an assumed 35% sign-up → day 0 rate give 65; measured weekly (009 SC-001) and once at L + 27 (009 SC-002) |
```

And under Early decisions, once the owner picks the channel, replace
"Deferred on 2026-09-28: 003 proceeds without a named channel and the
channel is settled in 009" with "Decided <date> in 009 spec.md Decisions:
<channel>".
