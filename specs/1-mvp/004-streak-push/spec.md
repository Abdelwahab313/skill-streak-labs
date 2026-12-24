# Feature Specification: Streak and Push

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-29

**Status**: Approved 2026-09-30. The owner kept the device-local reminder with a
server-sent silent cancel when deciding ADR-0014 and ADR-0015; the other
decisions below stand under the 2026-09-29 blanket approval.

**Input**: `specs/1-mvp/stage.md` candidate feature 004: "authoritative streak,
timezone handling, and push reminder", within the stage scope items "Streak,
push reminder" and "Go API on Postgres for … the authoritative streak and
timezone, and push scheduling". The stage lists the streak and the push
reminder among the things that are never cut. `README.md` and `docs/idea.md`
name the habit surface as "streak, freeze, daily goal, push at a user-chosen
time"; the daily goal is the daily session itself (001), so 004 is streak,
freeze and reminder.

Terms (learner, install, client, daily session, daily session done, day 0)
follow [`CONTEXT.md`](../../../CONTEXT.md). Design vocabulary follows the
Terminal skin (CONTEXT.md "Skin"): the streak is shown as **uptime**, a freeze
as a **maintenance window**, and a missed day as a **restart**. The Plain skin
says streak, freeze and missed day. A skin changes words, never what a screen
does or when (CONTEXT.md).

What 001–003 and 005 already provide, and 004 builds on rather than repeats:

- 001 builds one daily session per local calendar day and sets `done_at` on
  the device `session` row when the last card is answered before local
  midnight (`apps/mobile/src/db.ts:268-277`). "Daily session done" is the only
  fact the streak counts. 001 left one question to 004: a day with nothing
  due is "neither done nor missed for the loop. How streaks treat it is
  decided in 004" (`specs/1-mvp/001-daily-loop/spec.md:145-147`).
- 003 syncs `daily_session` rows with `done_at` and `time_zone` per learner,
  records the learner's zone changes (`timezone_change`), and stores nothing
  else about streaks ("003 stores the facts they need but does not compute
  streaks, schedule pushes", `003 spec.md:18-21`, Non-goals).
- 005 gives the server one done-day source per learner across every install,
  signed in or not: `install_day_done` for every install plus `daily_session`,
  joined through the install's link (`api/db/queries/report.sql`
  `ServerDoneRows`). The authoritative streak reads that same source, so the
  streak and the kill-limit metrics can never disagree about which days were
  done.
- The app already records the current IANA zone on every foreground
  (`apps/mobile/src/sync.ts` `noteTimeZone`, `kv.tz`) and sends it to the
  server when signed in.

## Decisions

1. **The streak counts daily sessions done, on the device's local days.** It
   is the number of consecutive local days, ending today or yesterday, on
   which the learner had a daily session done. Opening the app does not count
   (CONTEXT.md "Daily session done").
2. **A day with nothing due neither extends nor breaks the streak.** The day is
   skipped: the streak carries over it unchanged. Rationale: the learner did
   what the loop asked; punishing them for an empty queue would push learners
   to add tracks they do not want, and rewarding it would make a streak
   cheaper than a session.
3. **Freezes are automatic and earned.** A learner holds at most 2 freezes. A
   missed day consumes one freeze, if any, and the streak carries over it. A
   new install starts with 1 freeze; one more is earned for every 7 daily
   sessions done since the last freeze was earned or used, up to the cap.
   Freezes are never bought and never applied by hand. Rationale: no purchase
   flow exists in stage 1 (stage.md Out), and a manual "use a freeze" button
   is a decision the learner has to make on the day they are already absent.
4. **The reminder is one local notification per day at a learner-chosen local
   time**, default 19:00, sent only if that day's daily session is not done by
   then. It is scheduled on the device, so learners who never sign in and
   learners with no network get it. The server is authoritative for the
   reminder time and the zone it is in, and for whether the reminder for a
   day should still fire (see 5).
5. **The server sends a remote push only where the device cannot know**: a day
   done on another install of the same learner cancels that day's reminder on
   this install. Everything else the device knows first. Rationale: the stage
   requires the API to own "push scheduling", and this is the one case where
   the device's own schedule is wrong; a server that re-sends every daily
   reminder would add an always-on process and a provider dependency to a
   message the device can already deliver offline.
6. **Streak, freezes and the reminder time are per learner, not per install.**
   Two installs signed in to one account share one streak and one setting.
   An install that never signs in is its own learner (CONTEXT.md "Install")
   and has its own.
7. **No reminder is ever shown for a day that is already done**, on any
   install, and the reminder carries no streak count and no card content.
   Rationale: the learner should never see a reminder that is already wrong,
   and the widget (008) is the surface for a question.
8. **The streak is shown on the Done screen and on the Profile screen, never
   on a card** (design direction: the streak chip is banned from the quiz
   screen). The Done screen plays the uptime tick only when the streak has
   just been extended.
9. **The device computes the streak it shows; the server computes the streak
   of record.** They are the same function over the same days. The device
   shows its own value at once and replaces it with the server's when a sync
   answers, so a restore, a second install, or a lost row never leaves a
   stale number on screen for longer than one sync.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A daily session done extends the streak, at once and offline (Priority: P1)

A learner finishes today's daily session. The Done screen shows the streak one
higher than yesterday, with the uptime tick, whether or not the phone has
network or an account.

**Why this priority**: the streak is the product's habit hook (README "The
loop") and is never cut (stage.md). A streak that only updates after a sync
would feel broken on a train.

**Independent Test**: on a fresh install with no network and no account,
finish daily sessions on 3 scripted local days (emulator clock). Confirm the
Done screen shows uptime 1d, 2d, 3d in turn, the tick plays only on the
extending Done, the Profile screen shows 3d, and the device holds no server
value. Turn the network on, sign in, and confirm the server's streak is 3 and
the screen still shows 3d.

**Acceptance Scenarios**:

1. **Given** a streak of N ending yesterday, **When** today's daily session is
   done, **Then** the Done screen shows N + 1 and plays the uptime tick once
   (FR-001, FR-010).
2. **Given** today's daily session is already done, **When** the learner
   reopens the app or the Done screen, **Then** the streak shows the same
   value and the tick does not play again (FR-010).
3. **Given** no network, **When** the learner finishes a session, **Then**
   the streak updates exactly as with network and nothing waits on the
   network (FR-011).
4. **Given** a streak of N ending the day before yesterday and no freeze,
   **When** the learner finishes today's session, **Then** the streak shows 1
   and the Done screen says the streak restarted (FR-001, FR-003).

---

### User Story 2 - A missed day is covered by a freeze (Priority: P1)

A learner with a 12-day streak and one freeze skips a day. The next day they
finish their session and see 13d, with the missed day shown as a maintenance
window and 0 freezes left.

**Why this priority**: a single missed day ending a two-week streak is the most
common reason learners quit streak apps; a freeze is the cheapest mitigation
and README lists it in the loop.

**Independent Test**: scripted history of 12 done days, 1 missed, 1 done with
1 freeze held. Confirm the streak is 13, freezes 0, and the week row shows the
missed day as a freeze. Repeat with 0 freezes held: streak 1, week row shows
the missed day as missed.

**Acceptance Scenarios**:

1. **Given** at least one freeze, **When** one local day passes with no daily
   session done, **Then** the next done day continues the streak, the freeze
   count drops by one, and the week row marks the day as a freeze (FR-003).
2. **Given** at least one freeze, **When** two consecutive local days pass
   with no session done and only one freeze is held, **Then** the first day
   uses the freeze and the second breaks the streak (FR-003).
3. **Given** 7 daily sessions done since the last freeze was earned or used
   and fewer than 2 held, **When** the 7th is done, **Then** the freeze count
   rises by one and the Done screen says so (FR-004).
4. **Given** 2 freezes held, **When** more sessions are done, **Then** the
   count stays 2 (FR-004).

---

### User Story 3 - A reminder at the learner's time, only when it is still needed (Priority: P1)

A learner sets the reminder to 21:00. On a day they have not finished their
session by 21:00 they get one notification; tapping it opens today's session.
On a day they finished at 18:00 nothing arrives.

**Why this priority**: the push reminder is in the stage scope and never cut;
the reminder is the only thing that reaches a learner who forgot the app.

**Independent Test**: on the AVD with the dev build, set the reminder to two
minutes from now, do not finish the session, and confirm one notification
arrives within a minute of that time and opens the session. Finish the next
day's session (emulator clock) before the time and confirm nothing arrives.
Deny the permission and confirm the settings row says reminders are off and
how to turn them on, and nothing else changes.

**Acceptance Scenarios**:

1. **Given** the permission is granted and a reminder time is set, **When**
   that local time passes on a day whose session is not done, **Then** exactly
   one notification is shown that day (FR-005, FR-006).
2. **Given** the session is done before the reminder time, **When** the time
   passes, **Then** no notification is shown (FR-006).
3. **Given** a notification, **When** the learner taps it, **Then** the app
   opens on today's session (or the Done screen if it was finished meanwhile)
   (FR-007).
4. **Given** the permission is denied or not yet asked, **When** the learner
   opens the reminder setting, **Then** the row shows the state and offers
   the system prompt or the system settings, and no notification is scheduled
   (FR-008).
5. **Given** the app has never been opened on a day, **When** the reminder
   time passes, **Then** the notification still fires (it was scheduled on an
   earlier day) (FR-005).

---

### User Story 4 - Two installs, one streak, no stale reminder (Priority: P2)

A learner signed in on a phone and a tablet finishes today's session on the
tablet. The phone shows the same streak at its next sync and does not remind
them that evening.

**Why this priority**: multi-device learners are few in a beta, but a reminder
for a day already done reads as a bug, and two streak values for one account
undermine the number.

**Independent Test**: two emulator installs signed in to one account. Finish
today's session on install B. On install A, before its reminder time, trigger
a sync and confirm its streak matches B's and its reminder for today is
cancelled. With A offline, confirm the server records a pending cancel push
for A, and that A's next sync clears it.

**Acceptance Scenarios**:

1. **Given** two installs linked to one learner, **When** either finishes a
   day, **Then** the server's streak counts that day once and both installs
   show the same streak after their next sync (FR-002, FR-009).
2. **Given** install B finished today, **When** install A syncs before its
   reminder time, **Then** A cancels today's reminder (FR-006, FR-009).
3. **Given** install B finished today and install A has not synced, **When**
   the server learns B's day, **Then** it asks A's push provider to deliver a
   silent cancel to A; if that fails, A's next sync cancels the reminder
   (FR-009).

---

### User Story 5 - The learner chooses the reminder time from the profile (Priority: P2)

A learner opens Profile, sets the reminder to 07:30, and from the next day the
reminder comes at 07:30 local time wherever they are.

**Why this priority**: a fixed time suits nobody; README names "push at a
user-chosen time".

**Independent Test**: set 07:30 on the device; confirm the scheduled
notification is at 07:30 in the device's zone; change the device zone; confirm
after the next foreground the notification is at 07:30 in the new zone; sign
in on a second install and confirm it shows 07:30 after its first sync.

**Acceptance Scenarios**:

1. **Given** a time picked in the profile, **When** saved, **Then** the local
   schedule moves to that time and the server stores it for the learner
   (FR-005, FR-012).
2. **Given** a zone change, **When** the app next comes to the foreground,
   **Then** the schedule is at the same wall-clock time in the new zone
   (FR-013).
3. **Given** reminders switched off in the profile, **When** the time passes,
   **Then** nothing is shown, and the server holds "off" (FR-008).

---

### Edge Cases

- **Timezone change.** Local days are the device's `local_day` as 001 defines
  them, in whichever zone the device is in when the session is built. A
  learner who flies east may have a local date that never occurs; that date
  is a missed day for the streak (a freeze covers it if held). A learner who
  flies west may have a local date twice; the device has one `session` row
  per `local_day` (`db.ts:34-39`), so it counts once. The reminder follows
  the wall-clock time in the current zone (FR-013).
- **Travel across the day turn mid-session.** 001 sets `done_at` only when
  the last card is answered before the learner day turns (04:00 local) in the
  session's zone. A session finished after that counts for nothing (001 US4
  AS2); the
  streak treats that day as missed. The streak never reinterprets a day.
- **Device clock skew.** The streak on the device uses the device clock, as
  the daily session does. The server's streak uses the same `local_day`
  values, so a wrong clock moves the day in both and they still agree
  (005 edge case "Clock skew"). The server flags a `done_at` more than 5
  minutes after `received_at` (005 FR-015) but does not change the streak.
- **Missed day while offline.** The device knows a day was missed as soon as
  the next day's session is built; it applies a freeze or a restart then, and
  the server does the same from the same days at the next sync.
- **Missed day never observed.** A learner who stops opening the app has no
  session rows for those days. The streak is computed from done days on each
  read, so a learner returning after 30 days sees a restart (or a freeze plus
  a restart) without any row having been written for the gap.
- **Notification permission denied.** No reminder is scheduled and the
  setting row says so with a way to the system settings. The streak is
  unaffected. On Android 13+ the runtime prompt is shown once, from the
  profile row, never at first launch (002 SC-001: onboarding under 60 s and
  account-free; a permission prompt on first open would be a tell).
- **Multiple installs per learner.** One streak and one reminder time per
  learner (Decision 6). Days done on any linked install count once. A reminder
  is scheduled on every install; a day done on one install cancels it on the
  others through a sync or a silent push (FR-009). Two installs never signed
  in are two learners with two streaks, as CONTEXT.md defines them.
- **Sign-in after unsigned days.** The device's streak already counts the
  unsigned days; the server counts them through 005's install-only records,
  so after sign-in the two agree (005 FR-004, FR-006).
- **Restore on a new phone.** After a 003 restore, the device streak is
  computed from the restored sessions and the server value arrives with the
  restore response, so the new phone shows the account's streak at once.
- **Account switch on one install.** The install's link moves to the learner
  who signed in last (003). The streak shown is that learner's; the previous
  learner's days are not on this device unless restored.
- **Account deletion.** 003 deletes the learner's rows and 005 erases the
  installs; the reminder time and push token rows go with them (FR-014). The
  local schedule is cancelled with `wipeLocal`.
- **App killed or phone restarted.** Scheduled local notifications survive
  both on Android (`RECEIVE_BOOT_COMPLETED` is added by the library) and iOS;
  the app re-asserts the schedule on every foreground anyway (FR-005).
- **Reminder time in the past today.** Setting 07:30 at 09:00 schedules
  tomorrow; nothing fires today.
- **Nothing due today.** No reminder is shown (there is nothing to do), and
  the day neither extends nor breaks the streak (Decision 2). The Done and
  Profile screens show the streak unchanged.
- **Freeze arithmetic across a restart.** A restart resets the streak to the
  new run; freezes held are kept, and the 7-session counter continues from
  the sessions done in the new run.

## Requirements *(mandatory)*

### Functional Requirements

**Streak and freezes**

- **FR-001**: The streak is a pure function of the learner's done days and
  freezes: walking back from today (if done) or yesterday, it counts
  consecutive local days that are done, skipping days with nothing due
  (Decision 2), and consuming one held freeze per missed day until freezes
  run out; the first uncovered missed day ends the count. The function lives
  in the shared TypeScript `core` package for the device and is mirrored in
  Go for the server, and both are tested against one fixture of scripted
  histories with hand-computed results.
- **FR-002**: The server computes the streak of record for each learner over
  the same done days 005 uses (`ServerDoneRows`: every linked install's
  install-only records plus `daily_session` rows), counting each local day
  once. The app receives it in every sync response and in the `PUT /v1/me`
  response and shows the server's value once it has one; until then it shows
  its own. When the two differ, the server's value is shown and the
  difference is logged on the device for the founder's diagnostics (no UI).
- **FR-003**: A missed local day is one with no daily session done and at
  least one card due or new that day. The device knows a day was missed when
  a later day's session is built. A missed day consumes one freeze if held;
  otherwise it ends the streak.
- **FR-004**: Freezes are held per learner, at most 2, starting at 1 on a new
  install. One is earned when 7 daily sessions have been done since the last
  earn or use. The server computes the freeze count from the same done days,
  so it needs no separate ledger; the device does the same and the two agree
  by construction.

**Reminder**

- **FR-005**: The app keeps the learner's coming reminders scheduled as
  one-shot local notifications, one per local day for the next 14 days, at the
  learner's reminder time (default 19:00, minute resolution) in the device's
  current zone. The set is re-asserted on every foreground, after every daily
  session done and after every sync; today's reminder is left out as soon as
  that day's session is done. A learner who does not open the app for more
  than 14 days stops getting reminders until the next open. Reminders are
  scheduled only while the permission is granted and the setting is on.
- **FR-006**: A reminder is shown only on a day whose daily session is not
  done on any of the learner's installs and that has at least one card. Once
  today's session is done on this install, today's reminder is cancelled at
  once; once it is done on another install, it is cancelled at this install's
  next sync or by a silent push (FR-009).
- **FR-007**: Tapping the reminder opens the app on today's session, or on the
  Done screen if it was finished meanwhile. The notification body carries no
  streak count, no card, no name and no personal data.
- **FR-008**: The reminder setting lives on the profile screen: on/off and the
  time. Turning it on requests the notification permission if not yet asked.
  If the permission is denied, the row shows that reminders are off and links
  to the system settings; nothing is scheduled. The permission is never
  requested during onboarding or at first launch.

**Server: authoritative time zone and push scheduling**

- **FR-009**: When a sync records a daily session done for a learner on one
  install, the server marks that day done for the learner and, for each other
  install of that learner with a registered push token, whose day (in that
  install's last known zone) is the same local day, and whose reminder time
  has not yet passed, sends a silent push that cancels today's reminder. A
  failed or unregistered push is retried at most once and then left to the
  install's next sync, which cancels the reminder itself (FR-006).
- **FR-010**: The Done screen shows the streak as uptime ("14d") with the
  freezes held and the longest streak; the uptime tick plays once, only when
  this session extended the streak, per the motion grammar (instant verdicts,
  120–180 ms transitions, no springs). The Profile screen shows the same plus
  the current week's row (done, freeze, missed, today, future). No streak
  appears on a card.
- **FR-011**: Streak and freeze computation and the local schedule change
  never block or delay showing or answering a card or the Done screen; the
  device value is computed from local rows without the network.
- **FR-012**: The server stores per learner: reminder on/off and time (minute
  of day), and the learner's current IANA zone (from 003 `timezone_change`).
  Per install it stores the push token, the platform, the install's last known
  zone, and when the token was last seen. The app sends the token, platform
  and zone with the install id, whether or not the learner is signed in, at
  the same moments as 005 install records (`POST /v1/install/sync`, extended),
  and the reminder setting with the learner batch when signed in.
- **FR-013**: A zone change on the device moves the local schedule to the same
  wall-clock time in the new zone at the next foreground, and reaches the
  server through 003's `time_zone` (signed in) and the install record (always).
- **FR-014**: Account deletion (003 `DELETE /v1/me`) deletes the learner's
  reminder setting and the push tokens of every install being erased (005
  FR-025); `wipeLocal` cancels the local schedule and clears the setting on
  the device.

### Key Entities

- **Streak**: consecutive done local days ending today or yesterday, with
  freezes covering missed days. Computed, never stored as a counter. Shown
  as uptime.
- **Freeze**: a held allowance that covers one missed day; at most 2; earned
  every 7 done sessions; shown as a maintenance window. Computed from done
  days.
- **Reminder setting**: per learner: on/off, minute of day. Default on, 19:00,
  once the permission is granted.
- **Push registration**: per install: push token, platform, last known zone,
  last seen. Used only for the silent cancel (FR-009).
- **Silent cancel push**: a data-only push telling an install that today is
  done for its learner.

## Success Criteria *(mandatory)*

- **SC-001**: For a fixture of scripted histories (at least: plain runs,
  missed day with and without a freeze, two missed days with one freeze,
  nothing-due days inside a run, an earn on the 7th session, the cap at 2,
  a restart followed by an earn, a skipped local date after a zone change, a
  repeated local date), the core and Go streak functions return the same
  streak, freezes and longest streak as the hand-computed values. Checked
  automatically, both languages, one fixture.
- **SC-002**: On the AVD, the median time from submit to verdict and from
  last answer to the Done screen over 20 answers is within 50 ms of 003
  SC-003's method with streak computation and reminder scheduling enabled.
  Checked on device.
- **SC-003**: With the reminder set to a time 2 minutes ahead and the session
  not done, one notification arrives within 60 s of that time; with the
  session done 1 minute before, none arrives within 5 minutes. Checked on
  device.
- **SC-004**: Two installs signed in to one learner show the same streak after
  each has synced, for a history where each install did different days.
  Checked automatically against the API (server value) and by the core
  function on the union of days (device value).
- **SC-005**: For a learner with two installs where B finished today, a sync
  from B causes exactly one silent cancel request to the push provider for
  A's token, none for B's, and none when A has already finished today.
  Checked automatically against a fake provider.
- **SC-006**: With the permission denied on the AVD, the profile row states it,
  no notification is scheduled (`getAllScheduledNotificationsAsync` returns
  none), and the streak still updates. Checked on device.
- **SC-007**: After `DELETE /v1/me`, the learner's reminder setting and every
  erased install's push token are gone. Checked automatically.

## Out of scope

- Buying, gifting or manually applying freezes; streak repair.
- Any reminder beyond one per day: streak-at-risk nudges, re-engagement
  campaigns, marketing pushes, buddies (README "no social features until
  there is a population").
- The home-screen widget (008) and showing a question in a notification.
- Server-side FSRS, server-built sessions, and any server-side notion of
  "cards due" beyond what the device reports.
- A streak on the web client (012) beyond what the shared layer (011) exposes:
  the streak function moves to the shared layer with 011; this feature puts it
  in `core`.
- Leaderboards, longest-streak sharing and badges. Seals for days in a row are
  019's (019 User Story 6).

## Assumptions

- **A day with nothing due is rare and short-lived.** Assumed: with 12 tracks
  and FSRS, an active learner has due cards most days; if empty days turn out
  common, Decision 2 makes them invisible to the streak either way.
- **Local notifications are reliable enough for the reminder on both
  platforms.** Assumed, with the plan to verify on the AVD; iOS cannot be
  checked on this Mac (memory: no simulator).
- **The device knows "cards due today" without the network.** Verified: 001
  builds the session from local `card_state` (`App.tsx:63-68`).
- **A silent data-only push reaches a backgrounded app on both platforms
  often enough to matter.** Assumed; the sync fallback makes it best-effort.
- **Learners with two active installs are under 10% of the beta cohort.**
  Assumed; it sizes FR-009 as best-effort rather than critical.
- **The founder will host an always-on API before beta.** Assumed; 003 T005
  is still open. FR-009 needs it only for the silent cancel; the reminder
  itself does not.

## Claims

| Claim | Status |
| --- | --- |
| 001 sets `session.done_at` only when the last card is answered before the learner day turns (04:00 local) in the session's zone | Verified: `packages/store/src/db.ts:285-291` with `packages/core/src/day.ts` `localDay`, 2026-10-29 |
| One device `session` row per `local_day` | Verified: `apps/mobile/src/db.ts:34-39` (`local_day TEXT PRIMARY KEY`), 2026-09-29 |
| 001 defers how streaks treat a nothing-due day to 004 | Verified: `specs/1-mvp/001-daily-loop/spec.md:145-147`, 2026-09-29 |
| 003 stores done days and zone changes but no streak or push | Verified: `specs/1-mvp/003-api-sync/spec.md:18-21`, Non-goals `:332`, 2026-09-29 |
| The server's done-day source across installs exists (`ServerDoneRows`) | Verified: `api/db/queries/report.sql:1-10`, 2026-09-29 |
| The app records the zone on every foreground (`noteTimeZone`, `kv.tz`) | Verified: `apps/mobile/src/sync.ts` `noteTimeZone`, `App.tsx` foreground effect, 2026-09-29 |
| The stage requires the API to own the authoritative streak, timezone and push scheduling, and never cuts streak or push | Verified: `specs/1-mvp/stage.md:32-33`, `:83-84`, 2026-09-29 |
| Design: streak shown as uptime with restarts and longest; freezes as maintenance windows; week row; no streak chip on the quiz screen; uptime tick on Done only when the streak extends | Verified: `16fc8d5:mockups/home.html` uptime line and week row; memory `project_design_direction.md` (2026-09-21 grill, 2026-09-25 motion pass), 2026-09-29 |
| No streak or notification code exists yet in `core`, `apps/mobile/src` or `api` | Verified: grep for `streak` matches only a SignIn heading; no `expo-notifications` in `apps/mobile/package.json`, 2026-09-29 |
| `expo-notifications` schedules DAILY triggers by hour and minute on both platforms and cancels by identifier | Verified: ctx7 `/websites/expo_dev_versions_sdk_notifications` (`DailyTriggerInput`, `cancelScheduledNotificationAsync`), 2026-09-29 |
| A DAILY trigger cannot skip a single day, so the reminder uses one-shot DATE triggers re-planned on every foreground | Verified: `DailyTriggerInput` has only `hour`/`minute`/`channelId` (research.md 1); plan.md "Device reminder", 2026-09-30 |
| Android 13+ needs a runtime opt-in and at least one channel before tokens; the library adds `RECEIVE_BOOT_COMPLETED`; Android 12+ exact timing needs `SCHEDULE_EXACT_ALARM` | Verified: same ctx7 source ("Permissions > Android"), 2026-09-29 |
| iOS permission state is in `ios.status` (`NOT_DETERMINED`, `AUTHORIZED`, `DENIED`, `PROVISIONAL`, `EPHEMERAL`) | Verified: same source ("Interpret the iOS permissions response"), 2026-09-29 |
| Remote push on Android is unavailable in Expo Go since SDK 53; a development build is needed; local notifications work without it | Verified: same source ("Limitations"), 2026-09-29 |
| Expo push tokens need `getExpoPushTokenAsync({projectId})`, i.e. an EAS project id | Verified: ctx7 `/expo/expo` `push-notifications-setup.mdx`, 2026-09-29 |
| Expo Push Service: `POST https://exp.host/--/api/v2/push/send`, tickets then receipts at `/getReceipts`; receipt errors `DeviceNotRegistered`, `MessageTooBig` (4096 bytes), `MessageRateExceeded`, `InvalidCredentials`, `MismatchSenderId` | Verified: ctx7 `/expo/expo` `sending-notifications.mdx`, `faq.mdx`, 2026-09-29 |
| Sending through Expo's service needs FCM V1 service-account credentials (Android) and an APNs key (iOS) uploaded with `eas credentials`, even without EAS Build | Verified: ctx7 `/expo/expo` `push-notifications-setup.mdx`, `fcm-credentials.mdx`, `app-credentials.mdx`, 2026-09-29 |
| A silent, data-only push wakes a backgrounded Expo app to run JS | Assumed; verify in `plan.md` (background tasks and `enableBackgroundRemoteNotifications`) |
| Direct FCM/APNs from Go would need a Firebase project and an Apple Developer account, the same accounts Expo's service needs | Assumed; verify in `plan.md` |
