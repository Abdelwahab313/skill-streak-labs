# Feature Specification: Home-Screen Widget

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-30

**Status**: Approved 2026-09-30 (the owner pre-approved the spec → plan →
tasks → code chain in writing on 2026-09-29 for every stage-1 feature; the
owner's constraints for 008 were given on 2026-09-30 and are restated below)

**Input**: `specs/1-mvp/stage.md` candidate feature 008: "native home-screen
widget, which is also the first thing cut" (`stage.md:143`), within the scope
item "Streak, push reminder, and home-screen widget. The widget is native:
SwiftUI with App Intents on iOS, Glance on Android" (`stage.md:30-31`). The
widget is first in the cut order (`stage.md:78`,
[ADR-0004](../../../docs/adr/0004-mvp-build-timebox.md)) and last in the build
order (`stage.md:156-157`), so its scope is the smallest thing that is still a
widget.

Terms (learner, install, client, daily session, daily session done, day 0,
skin) follow [`CONTEXT.md`](../../../CONTEXT.md). Design vocabulary follows the
Terminal skin by default and the Plain skin when the learner picked it; a skin
changes words, glyphs and colours, never what a surface does or when
(CONTEXT.md "Skin").

Owner's constraints (2026-09-30), restated as the frame of this spec:

- The widget is native: SwiftUI on iOS, Jetpack Glance on Android. It shows
  today's session state (due count, done, nothing due), the streak once 004
  lands, and one tap opens the app to today's screen. Nothing else.
- Data reaches the widget through a shared store the app writes after each
  daily session state change. The widget never computes session state.
- No new analytics event, no network from the widget, no new ADR.
- This Mac has no Xcode and no iOS simulator (memory
  `project_dev_machine_no_simulator.md`). Android is verified on the AVD
  `skillstreak` with Maestro and adb. iOS is specified and coded here, type-
  checked locally against the macOS SDK (research.md 6), built in the cloud by
  EAS through 009, and checked on a device only by the owner: every iOS
  on-device verification is **pending-device** (user-owned).

What earlier features already provide, and 008 builds on rather than repeats:

- 001 holds one `session` row per local day with `card_ids` and `done_at`
  (`apps/mobile/src/db.ts:34-39`, `:285-295`); progress is the `review` rows of
  that day (001 data-model.md "session"). "Cards left today" is
  `card_ids.length` minus the reviews of that day whose `card_id` is in
  `card_ids`, the same count the verdict dots show.
- 011's `packages/app` owns which day screen is due (`pickDayScreen`,
  `packages/app/src/screens.ts:8-13`): onboarding, session, done, nothing due.
  The widget's five states map onto those four screens plus "after midnight,
  app not yet opened". `useAppView` already reacts to app open and to a
  foreground day or zone change (`packages/app/src/flows/appView.ts:66-88`);
  those are the moments the widget record is rewritten.
- 011's design data (`docs/design/tokens.json`, `docs/design/copy/*.json`) is
  the only source of the widget's colours and words (011 FR-012, FR-015).
- 004 (draft, no `tasks.md`, no code on 2026-09-30) proposes the streak as a
  pure function over done days (`computeStreak`) and hands 008 one rule: "008
  reads the streak through `computeStreak` on the device's rows; it must not
  keep its own counter" (004 plan.md "Handoff notes"). None of 004's proposed
  decisions is approved. Everything this spec says about the streak is
  **Assumed pending 004's approval**, and every task that renders the streak
  depends on 004's final task by name (tasks.md).
- 009 builds both store binaries with EAS from `apps/mobile/eas.json` and
  `app.json` (009 plan.md "Build profiles", "`app.json` changes"). 008 adds an
  iOS app extension target and an Android broadcast receiver to that build,
  through a config plugin and a local Expo module, and changes nothing in
  009's profiles.
- 005 allows exactly two analytics events (005 FR-017; the mock in
  `apps/mobile/src/analytics.ts` throws on any other). 008 adds none.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See today's state without opening the app (Priority: P1)

A learner puts the SkillStreak widget on the home screen. In the morning it
says the session is ready; after five cards it says seven are left; after the
last card it says done for today; on a day with nothing due it says so. The
words follow the skin the learner chose in Profile.

**Why this priority**: this is the whole widget. `README.md:83-84` calls the
widget "the cheapest visible differentiator; almost nothing in dev-learning has
one", and a widget that is ever wrong about today is worse than none.

**Independent Test**: on the AVD with the dev build and the widget placed on
the home screen: fresh install → the widget reads the not-started line; finish
onboarding → it reads the due line with the session's card count; answer five
cards and press Home → it reads the due line with the remaining count; finish
the session → it reads the done line; switch the skin to Plain in Profile and
press Home → the same state in Plain words. Every check is a Maestro
`assertVisible` on the launcher after `pressKey: Home`.

**Acceptance Scenarios**:

1. **Given** the widget is placed and the app has never been opened, **When**
   the home screen renders, **Then** the widget shows the title and the
   not-started line in Terminal words, and nothing else (FR-001, FR-009).
2. **Given** onboarding is done and today's session has N cards and no answer,
   **When** the app has been opened today, **Then** the widget shows the due
   line with N (FR-001, FR-002).
3. **Given** today's session has 12 cards and 5 reviews, **When** the learner
   leaves the app, **Then** the widget shows the due line with 7 (FR-001,
   FR-002).
4. **Given** today's daily session is done, **When** the learner leaves the
   app, **Then** the widget shows the done line in the accent colour, and no
   count (FR-001, FR-007).
5. **Given** today's session is empty (nothing due), **When** the app has been
   opened today, **Then** the widget shows the nothing-due line (FR-001).
6. **Given** the learner switches the skin, **When** they leave Profile,
   **Then** the widget shows the same state in the other skin's words and label
   font, with no other change (FR-006).

---

### User Story 2 - A new day shows as ready before the app is opened (Priority: P1)

At local midnight the widget stops saying yesterday was done and says today's
session is ready, even though the app has not run. When the learner opens the
app, the widget shows the real count.

**Why this priority**: the widget is a habit surface. A widget that still
says "done for today" at 9 a.m. tells the learner there is nothing to do, which
is the one lie that costs a day (and, once 004 lands, the streak).

**Independent Test**: on the AVD, finish today's session, press Home, confirm
the done line, move the emulator clock past local midnight without opening the
app (`adb shell date`, or the `-change-clock` method 001 T-tests used), wait,
and confirm the widget reads the ready line within 30 minutes (Android floor,
FR-005); open the app and confirm the widget reads the new day's due line. iOS:
pending-device (the ready entry is a timeline entry dated at midnight).

**Acceptance Scenarios**:

1. **Given** a record written today, **When** local midnight passes and the
   app is not opened, **Then** the widget shows the ready line: on iOS at
   midnight, on Android within 30 minutes of it (FR-005).
2. **Given** the ready line is showing, **When** the app is opened, **Then**
   the widget shows the new day's due line (or nothing due) within 2 seconds
   of the app reaching today's screen (FR-002, FR-005).
3. **Given** the app is open on the Done screen when midnight passes, **When**
   the app next comes to the foreground, **Then** the record is rewritten for
   the new day and the widget follows (FR-002; 001 US4 AS2 foreground rule).

---

### User Story 3 - One tap opens today's screen (Priority: P1)

The learner taps anywhere on the widget. The app opens on today's screen: the
session if cards are left, the Done screen if the day is done, the nothing-due
screen, or onboarding if no track is active. If the app was left on Profile,
it still lands on today's screen.

**Why this priority**: the widget's only action. Without it the widget is a
sticker.

**Independent Test**: on the AVD: from a cold start, tap the widget (Maestro
`tapOn` the widget text on the launcher) and assert the session's first card
(or `seal` / `nothing-due`) is visible; open the app, go to Profile, press
Home, tap the widget, and assert today's screen again. iOS: pending-device.

**Acceptance Scenarios**:

1. **Given** the app is not running, **When** the learner taps the widget,
   **Then** the app opens on the day screen `pickDayScreen` returns (FR-004).
2. **Given** the app is backgrounded on Profile, Tracks or Account, **When**
   the learner taps the widget, **Then** the app comes to the foreground on
   the day screen (FR-004).
3. **Given** onboarding is not done, **When** the learner taps the widget,
   **Then** onboarding opens, as it does from the app icon (FR-004).

---

### User Story 4 - The streak appears once 004 ships (Priority: P2, Assumed pending 004)

After 004 lands, the widget shows a third line with the streak, in the skin's
words (uptime in Terminal, streak in Plain). Until then the line is absent, not
zero.

**Why this priority**: `docs/idea.md:97-99` names "streak + one tap-to-answer
question" as the widget's content, and the streak is never cut (ADR-0004). But
004's decisions (streak counts sessions done, nothing-due days skipped, two
automatic freezes) are proposed, not approved, so this story cannot be built or
verified before 004's final task.

**Independent Test** (after 004): with a scripted 3-day history on the AVD,
the widget's third line reads the same number the Done screen's uptime line
shows; with `streak` absent from the record, the widget shows two lines.

**Acceptance Scenarios**:

1. **Given** 004 is built and the record carries a streak, **When** the widget
   renders, **Then** the third line shows that number in the skin's words
   (FR-011; Assumed pending 004).
2. **Given** the record carries no streak (004 not built, or a fresh record),
   **When** the widget renders, **Then** there is no third line (FR-011).
3. **Given** the streak the Done screen shows changes, **When** the learner
   leaves the app, **Then** the widget shows the same number (FR-002, FR-011;
   the widget never keeps its own counter, 004 plan.md Handoff).

---

### Edge Cases

- **Fresh install, widget placed before the first open.** No record exists.
  The widget shows the native placeholder: the Terminal title and not-started
  line, canvas background, mono font. The placeholder is the only copy the
  native code holds, and a test asserts it equals `widget.title` and
  `widget.none` in `docs/design/copy/terminal.json` (FR-009, SC-006).
- **App never opened after install day.** The record keeps yesterday's day;
  the ready line shows from midnight on (US2) and stays until the app runs. The
  widget never guesses a due count for a day the app has not built (FR-002:
  FSRS and session building live in `core`, never in native code).
- **Account deletion.** `wipeLocal` empties the phone (003 FR-006); the app
  then writes a `none` record so the widget shows not-started, not yesterday's
  count (FR-009). The record carries no personal data anyway (FR-010).
- **Skin switch.** `setSkin` rewrites the record with the other copy map's
  strings and label font; flow state is untouched (011 FR-014). The native code
  never reads `kv.skin`; it renders whatever strings and font name it is given
  (FR-006).
- **Zone change or local day repeated.** The record carries the local day and
  the epoch of the next local midnight computed by the app in the current zone
  (`nextLocalMidnight`, 001). A foreground with a different day or zone
  rewrites it (appView.ts:75-88). A learner whose local date repeats after
  flying west sees the ready line for the repeated date until the app opens,
  then the existing session for that day (001 edge "timezone change").
- **Midnight while the app is in the foreground.** No foreground event fires;
  the widget shows the ready line (its midnight entry) until the learner leaves
  or re-enters the app, which triggers the foreground rewrite. Accepted: the
  learner is in the app.
- **Twelve writes per session.** Each answer rewrites the record (the count
  changes). iOS reloads requested while the containing app is in the foreground
  do not count against the widget's daily budget (research.md 2), and Android's
  `updateAll` is a local RemoteViews update; neither is on the answer path
  (FR-012). No write happens without a state change; there is no timer.
- **iOS refresh budget exhausted.** WidgetKit may defer a reload when the app is
  not in the foreground (40–70 refreshes a day, research.md 2). Every write
  this spec makes happens while the app is in the foreground, so in practice
  the widget lags only if the system defers; the next app open rewrites and
  reloads again. Accepted.
- **Android staleness after midnight.** `updatePeriodMillis` cannot be under
  30 minutes (research.md 3), so the ready line can appear up to 30 minutes
  late on Android when the app is not opened. Accepted and stated in US2 AS1;
  the alternative (an exact alarm) needs a special-access permission on
  Android 12+ that 004 already declined for the reminder.
- **Widget removed and re-added.** Reads the current record; no app involvement.
- **Several instances of the widget.** All render the same record; `updateAll`
  and `reloadAllTimelines` cover every instance.
- **Extension killed or store unreadable on iOS.** The provider returns the
  placeholder entry; the next app write repairs it. The App Group entitlement
  is on both targets (plan.md); if it were missing, `UserDefaults(suiteName:)`
  returns a suite the app never wrote, which renders as the placeholder, never
  as a crash.
- **Write fails (native call throws).** Logged through `ports.log`; the learner
  sees nothing; the loop is unaffected (FR-012).
- **Accessibility text sizes.** System fonts scale with Dynamic Type and
  Android font scale; each line is one line with tail truncation and a minimum
  scale of 0.8 on iOS so the count is never cut. No wrapping.
- **Reduced motion.** The widget has no animation and no transition of its own
  (FR-008); system-driven entry changes are the OS's. Nothing to reduce.
- **Light mode.** The widget is always canvas-dark. A skin is not a light/dark
  switch (CONTEXT.md "Skin"); 011 ships one palette for both skins.
- **Session ids missing from the bundle, retired tracks.** The count uses the
  playable session and the effective tracks exactly as the screens do
  (`useAppView.playable`, `effectiveTracks`), so the widget and the dots agree.
- **App killed mid-session.** The record already holds the count as of the last
  answer (001 FR-008 persists every answer; the write follows the answer).
- **Launcher without widget support (Android).** The app is unaffected; the
  receiver simply never runs.
- **iOS home screen widget gallery.** The gallery shows the placeholder entry;
  its description string is native metadata, not learner copy.

## Requirements *(mandatory)*

### Functional Requirements

**What the widget shows**

- **FR-001**: The widget shows a title line and one state line, and a streak
  line only under FR-011. The state is exactly one of:

  | State | When | Terminal | Plain | Colour |
  | --- | --- | --- | --- | --- |
  | `due` | today's session exists with `n ≥ 1` cards not yet answered | `{n} due` (`1 due`) | `{n} cards due` (`1 card due`) | `text` |
  | `done` | today's daily session is done (`done_at` set) | `✔ exit 0` | `Done for today` | `accent` |
  | `nothing` | today's session exists and is empty | `nothing due` | `Nothing due today` | `textMuted` |
  | `pending` | the record's local day is over (FR-005) | `session ready` | `Today's session is ready` | `text` |
  | `none` | no active track, no record, or after account deletion | `not started` | `Open to start` | `textMuted` |

  The title is `skillstreak` (Terminal) or `SkillStreak` (Plain). The words are
  the copy keys `widget.title`, `widget.due`, `widget.dueOne`, `widget.done`,
  `widget.nothing`, `widget.pending`, `widget.none` (and `widget.streak`),
  added to both `docs/design/copy/*.json` with identical key sets (011 US4 AS4).
  Plain wordings are the author's (Assumed; the owner may re-word as in 011
  T001).
- **FR-002**: The app writes the widget record (Key Entities) to the shared
  store, then asks the platform to re-render, at these moments and no others:
  today's session loaded on app open; a foreground day or zone change; after
  every answer; after a daily session done; after onboarding, a track change,
  `reloadToday`, restore or keep-which; after `wipeLocal` (a `none` record);
  after a skin change; and, once 004 lands, whenever the streak value shown on
  the Done or Profile screen changes. The record is computed by a pure function
  in `packages/app` from the same inputs the screens use (`pickDayScreen`,
  the playable session, the day's reviews, the copy map). Native code reads the
  record and renders it; it never opens the learner database, never runs FSRS
  or `buildSession`, and never derives a count (constitution I; ADR-0012).
- **FR-003**: The shared store is, on iOS, the App Group
  `group.com.skillstreak.mobile` `UserDefaults` suite, key `widget_state_v1`;
  on Android, `SharedPreferences` file `skillstreak_widget`, key `state_v1`.
  The value is one JSON string in the shape of data-model.md, versioned by the
  key name; a reader that finds a missing key or a version it does not know
  renders the placeholder (`none`). The store holds the rendered strings and
  the label font name, not the skin name, so a skin exists in native code only
  as "which font family".
- **FR-004**: A tap anywhere on the widget opens the app with the URL
  `skillstreak://today` (app.json `scheme: "skillstreak"`; iOS `widgetURL`,
  Android `actionStartActivity` with a `VIEW` intent for that URL). The app
  handles the URL by setting its view to `today`, so the day screen
  `pickDayScreen` returns is shown (session, done, nothing due, or onboarding);
  a cold start reads it from `Linking.getInitialURL`, a warm start from the
  `url` event. No other URL is handled; no route or router is added.
- **FR-005**: The record carries `local_day` and `next_day_at` (epoch ms of the
  next local midnight in the zone the record was written in). From
  `next_day_at` on, the widget shows `pending` until a new record arrives. On
  iOS the timeline holds two entries, now and `next_day_at`, with reload policy
  `.never`. On Android the widget compares the clock with `next_day_at` at
  render and is re-rendered at least every 30 minutes (`updatePeriodMillis`
  1,800,000, the platform floor) and on every app write.
- **FR-006**: The widget follows the skin: the app resolves the strings from
  the active copy map and writes `label_font` (`mono` or `sans`, from
  `tokens.skins.<skin>.labelFont`); the widget renders mono lines in the
  system monospaced font and sans lines in the system default font. No copy
  string and no skin name lives in native code except the FR-009 placeholder.
- **FR-007**: Colours come from `docs/design/tokens.json`: background
  `color.canvas`, title `color.textMuted`, state line per the FR-001 table,
  streak line `color.textMuted`. The native files hold these hex values as
  constants, and a test asserts each constant equals the token (as
  `apps/mobile/test/theme.test.ts` does for the theme). Fonts are the system
  monospaced and system default families, not JetBrains Mono and Inter
  (Assumed acceptable: bundling fonts in an extension is Xcode-side work this
  Mac cannot check; the mono/sans distinction is kept).
- **FR-008**: The widget has no animation, transition, spring or type-on of
  its own; state changes are hard cuts (`docs/design/motion.md` rule 5 applied
  to a surface with no answer path). Reduced motion needs no handling.
- **FR-009**: With no record, an unreadable record or a `none` record, the
  widget shows the placeholder: Terminal `widget.title` and `widget.none`,
  canvas background, mono font. A test asserts the two native placeholder
  strings equal `docs/design/copy/terminal.json`.
- **FR-010**: The widget adds no analytics event, no network call, no
  permission, no background task and no personal data: the record holds only
  the strings of FR-001, a count, two dates, a font name and, later, a streak
  number. `targets/` and `modules/` contain no networking symbol (SC-007).
- **FR-011**: The record's `streak` field is absent until 004 is built. When
  present and ≥ 1, the widget shows `widget.streak` with the number
  (`uptime {n}d` / `{n}-day streak`) in `textMuted` as a third line; when
  absent, null or 0, no third line. The value is `computeStreak(...).days` from
  004 on the device's rows; the widget keeps no counter. **Assumed pending
  004's approval**: the number's meaning (sessions done, nothing-due days
  skipped, freezes) is 004's; this spec only reserves the field and the line.
- **FR-012**: The write is asynchronous and off the answer path: the native
  function is called after the answer is stored and the verdict shown, it
  returns a promise the app does not await, and a failure is logged through
  `ports.log` and never shown. 001 SC-003's verdict latency is unchanged
  (SC-005).

**Build and platforms**

- **FR-013**: iOS: one WidgetKit extension target generated at prebuild by the
  `@bacons/apple-targets` config plugin from `apps/mobile/targets/widget/`
  (Swift source committed; `ios/` stays generated and ignored), bundle id
  `com.skillstreak.mobile.widget`, deployment target 17.0 (001 plan.md:44
  targets iOS 17+), `supportedFamilies` `systemSmall` only, App Group
  entitlement on the app and the extension. Android: one `GlanceAppWidget`
  and its receiver inside the local Expo module
  `apps/mobile/modules/skillstreak-widget/`, declared in the module's own
  manifest (merged at build), 2×1 cells minimum, horizontally resizable, one
  widget kind. The same module exposes the two JS functions the app calls
  (`setWidgetState`, `clearWidgetState`) on both platforms; on iOS it writes
  the App Group suite and calls `WidgetCenter.shared.reloadAllTimelines()`, on
  Android it writes `SharedPreferences` and calls `updateAll`.
- **FR-014**: The change is native, so it ships in a store build (009 FR-006:
  minor bump if it lands after the launch build) and in the AVD dev build; no
  OTA update can carry it. 009's `eas.json` profiles are unchanged; the
  plugin writes the extension's bundle id and entitlements into
  `extra.eas.build.experimental.ios.appExtensions` so EAS provisions the
  extension on the first cloud build (research.md 1). Every iOS on-device
  check is pending-device: the owner's iPhone with an EAS `preview`-style iOS
  build is not possible (internal iOS distribution needs registered UDIDs and
  a Mac cannot install it; 009 plan.md "Build profiles"), so iOS checks run on
  the `production` build through TestFlight's internal group (009 T020) or
  later.

### Key Entities

- **Widget record**: the one JSON document the app writes and the widget
  renders: version, `local_day`, `next_day_at`, `state`, `remaining`, `total`,
  `title`, `line`, `pending_line`, `label_font`, optional `streak`,
  `streak_line`, `written_at`. Shape in data-model.md.
- **Widget state**: `due`, `done`, `nothing`, `pending`, `none` (FR-001).
- **Shared store**: the App Group `UserDefaults` suite (iOS) or the
  `SharedPreferences` file (Android) that holds the record (FR-003).
- **Widget bridge**: the local Expo module `skillstreak-widget` with
  `setWidgetState(json)` and `clearWidgetState()` (FR-013).
- **Widget extension** (iOS) / **widget receiver** (Android): the native
  renderer; reads the store, never the database.

## Success Criteria *(mandatory)*

- **SC-001**: For a fixture of app states (no tracks; a 12-card session with
  0, 5 and 12 reviews; a 3-card session with 3 reviews and `done_at` set; an
  empty session; each under both skins; with `streak` absent, 0 and 7), the
  pure record function returns the expected `state`, `remaining`, `total`,
  the strings from the matching copy map, `label_font`, `next_day_at` equal
  to `nextLocalMidnight` for the day and zone, and a `streak_line` only when
  `streak ≥ 1`. Checked automatically in `packages/app`.
- **SC-002**: On the AVD, after each of: a fresh install with the widget
  placed, onboarding, 5 answers then Home, the 12th answer then Home, and a
  skin switch then Home, the launcher shows the widget text equal to the
  record's `line` (and `title`) within 2 seconds (Maestro `assertVisible`
  with a 2,000 ms timeout after `pressKey: Home`). Checked on device.
- **SC-003**: On the AVD with today done, moving the clock past local midnight
  without opening the app makes the widget read the ready line within 30
  minutes, and opening the app makes it read the new day's line within 2
  seconds. Checked on device. iOS: pending-device (the midnight entry).
- **SC-004**: On the AVD, tapping the widget from a cold start and from the
  app backgrounded on Profile lands on today's screen (`card`, `seal` or
  `nothing-due` visible, or onboarding when no track is active) within 3
  seconds. Checked on device. iOS: pending-device.
- **SC-005**: `verdict_ms` median over 20 answers on the AVD dev build with the
  widget write enabled is within 20 ms of 011 T037's after-value on the same
  build type (35.5 ms, `specs/1-mvp/011-shared-layer/tasks.md` T037), and the
  Maestro flow `kill-mid-session.yaml` still passes 20 of 20 (001 SC-004
  regression guard). Checked on device.
- **SC-006**: Every hex constant in `targets/widget/*.swift` and
  `modules/skillstreak-widget/android/**/*.kt` equals the named token in
  `docs/design/tokens.json`; the two native placeholder strings equal
  `widget.title` and `widget.none` in `docs/design/copy/terminal.json`; the
  two copy maps have identical key sets including the eight `widget.*` keys.
  Checked automatically (a test that reads the native files as text).
- **SC-007**: No new analytics event and no network: the 005 analytics mock
  throws on any event other than its two and every mobile suite passes; a text
  search of `targets/` and `modules/` for `URLSession`, `URLRequest`,
  `NSURLConnection`, `OkHttp`, `HttpURLConnection`, `Socket`, `fetch(` and
  `XMLHttpRequest` finds nothing; the widget adds no `<uses-permission>` and
  no `NS…UsageDescription`. Checked automatically.
- **SC-008**: Without Xcode: `swiftc -typecheck -target arm64-apple-macos14.0`
  over the widget's Swift files exits 0 (the macOS SDK ships WidgetKit and
  SwiftUI; research.md 6), and `npx expo prebuild --platform ios --no-install`
  produces an `ios/*.xcodeproj/project.pbxproj` that names the widget target
  and an entitlements file listing the App Group for both targets. Checked
  locally. The EAS iOS build of the same tree succeeding is checked once per
  build (user-owned through 009 T013 or later) and the widget rendering on an
  iPhone is pending-device.
- **SC-009**: The app requests at most one re-render per record write and
  writes only at FR-002's moments: a jest test with the bridge mocked counts
  exactly one `setWidgetState` call per event in a scripted sequence (open,
  answer ×3, done, skin change) and zero calls from a timer or from a render
  with no state change. Checked automatically.

## Non-goals

- A question in the widget, tap-to-answer, any App Intent or interactive
  control (`README.md:84`, `docs/idea.md:97-99`; see "Conflicts with stale
  docs"). The minimal widget opens the app; that is a `widgetURL`, not an
  intent. An App Intent can be added later without changing the store.
- Lock-screen accessory families, `systemMedium` and `systemLarge`, StandBy,
  Live Activities, Android lock-screen or resizable-to-4×2 layouts, a widget
  configuration screen, multiple widget kinds.
- A widget on the web client (012) or any web push of the record.
- Bundling JetBrains Mono and Inter into the extension (FR-007).
- Computing anything in native code: due counts, the streak, FSRS, the day
  screen. The record is the only input.
- A background task, silent push or alarm to refresh the widget when the app is
  closed beyond FR-005's midnight entry and the 30-minute Android period.
- Syncing the record between installs; each install's widget shows that
  install's state (CONTEXT.md "Install").
- Any change to 004's design; 008 consumes a number 004 will expose.
- Screenshots, store-listing assets or a marketing line for the widget (009).

## Assumptions

- **System monospaced and default fonts are an acceptable stand-in for
  JetBrains Mono and Inter on a 2-line widget.** Assumed (FR-007); the owner
  may bundle the fonts later as an Xcode-side task.
- **iOS 17.0 as the extension's deployment target loses no beta learner.**
  Assumed from 001 plan.md:44 ("iOS 17+") and TestFlight's audience; the app's
  own minimum stays Expo's default.
- **Up to 30 minutes of staleness after midnight on Android is acceptable.**
  Assumed; the alternative needs an exact-alarm permission (edge case).
- **`@bacons/apple-targets` 5.0.0 works with Expo SDK 57 and EAS Build.**
  Verified for the peer range (`expo >=52`) and the EAS `appExtensions` path
  (research.md 1); that the generated target compiles in EAS with these Swift
  files is Assumed until the first cloud build (SC-008, user-owned).
- **A local Expo module can apply the Compose compiler plugin and depend on
  Glance 1.2.0 inside Expo SDK 57's Gradle setup.** Assumed from the pattern
  `expo-modules-core` itself uses (research.md 4); verified by the first AVD
  dev build (tasks.md).
- **`swiftc -typecheck` against the macOS SDK catches the errors that matter.**
  Verified that WidgetKit, SwiftUI, `TimelineProvider`, `widgetURL`,
  `containerBackground(_:for:)` and `UserDefaults(suiteName:)` type-check on
  this Mac (research.md 6); iOS-only APIs would slip through, so the widget
  avoids them.
- **The owner can check iOS on a device through 009's TestFlight internal
  group or their own iPhone.** Assumed; every iOS device check is
  pending-device and named in tasks.md.
- **The streak's meaning is 004's proposed one.** Assumed pending 004; FR-011
  reserves the field only.
- **Plain wordings** in FR-001 are the author's. Assumed; re-wordable without
  code change.

## Conflicts with stale docs

Final values are the ones in this spec; nothing outside
`specs/1-mvp/008-widget/` is rewritten here.

1. **`README.md:83-84` and `docs/idea.md:97-99`** describe the widget as
   "tap-to-answer" / "one tap-to-answer question". Final: the widget shows
   today's state and opens the app; no question, no answer (owner's 2026-09-30
   constraint, ADR-0004 cut order). Non-goal above.
2. **`stage.md:30-31` and `docs/idea.md:108`** say "SwiftUI with App Intents".
   The minimal widget uses SwiftUI and no App Intent: opening the app is a
   `widgetURL`; App Intents serve interactive widgets, which are out of scope.
   The stack line stands for the interactive widget it was written for; this
   spec does not need it and does not amend it.
3. **`README.md:110-116` MVP scope** lists "home-screen widget" beside a
   one-track, four-format MVP; the stage ships 12 tracks and 8 formats
   (ADR-0003, `stage.md`). Already flagged by 009; unchanged.
4. **`stage.md:76-81` vs ADR-0004 cut order**: the stage inserted the web
   client at position 2 (ADR-0011) without amending ADR-0004. Both put the
   widget first; no effect on 008. Flagged by 009; not 008's to fix.
5. **004 plan.md "Handoff notes"** says 008 reads the streak "through
   `computeStreak` on the device's rows". Consistent with FR-011; 004 has no
   code, so the call site is 004's to provide (tasks.md dependency).
6. **`docs/design/states.md`** covers the nine shared screens; the widget is a
   client surface, not a shared screen. 008 adds a "Widget" table there so a
   reader finds its states in one place (tasks.md), without changing 011's
   9 × 7 count (SC-009 of 011 counts screens).

## Claims

| Claim | Status |
| --- | --- |
| The stage puts the widget first in the cut order and last in the build order; "native: SwiftUI with App Intents on iOS, Glance on Android" | Verified: `specs/1-mvp/stage.md:30-31`, `:78`, `:143`, `:156-157`; `docs/adr/0004-mvp-build-timebox.md:12`, 2026-09-30 |
| One `session` row per local day; `done_at` set when the last card is answered before local midnight | Verified: `apps/mobile/src/db.ts:34-39`, `:285-295`, 2026-09-30 |
| `pickDayScreen` decides onboarding / nothing due / done / session from `hasTracks`, the session and `doneDay` | Verified: `packages/app/src/screens.ts:8-13`, 2026-09-30 |
| `useAppView` loads today on mount and rebuilds on a foreground day or zone change; `markDone`, `reloadToday`, `clear` are the state changes | Verified: `packages/app/src/flows/appView.ts:39-112`, 2026-09-30 |
| The app has no router; `App.tsx` swaps screens by state (`screen`, `dayScreen`) and the initial view is `today` | Verified: `apps/mobile/App.tsx:30-47`, `:113-149`, 2026-09-30 |
| `Done` uses `useReducedMotion` and the payoff from `tokens.motion`; the widget has no such surface | Verified: `apps/mobile/src/screens/Done.tsx:100-107`, 2026-09-30 |
| `wipeLocal` empties every table but keeps `install_id` | Verified: `apps/mobile/src/db.ts:505-511`, 2026-09-30 |
| Tokens: `canvas #040506`, `text #E6E7EB`, `textMuted #8A8F98`, `accent #3DD68C`; `skins.terminal.labelFont mono`, `skins.plain.labelFont sans` | Verified: `docs/design/tokens.json:5-19`, `:64-67`, 2026-09-30 |
| The two copy maps must have identical key sets, enforced by a test and a `Record<keyof typeof terminal, string>` type | Verified: 011 spec US4 AS4, `specs/1-mvp/011-shared-layer/tasks.md` T007 (done), 2026-09-30 |
| `no-ai-look.md` bans emoji in labels, flame icons, filled buttons, warning colours on healthy states; `motion.md` rule 5: navigation hard-cuts, rule 6: reduced motion skips the payoff | Verified: `docs/design/no-ai-look.md:8-31`, `docs/design/motion.md:15-24`, 2026-09-30 |
| 005 allows exactly two analytics events; the mock throws on others | Verified: `specs/1-mvp/005-instrumentation/spec.md` FR-017; 011 tasks.md T042 coverage row "skin and analytics", 2026-09-30 |
| 004 has spec, plan, research, data model and contracts, no `tasks.md`, no code; its decisions are proposed, not approved; plan stopped at two ADRs | Verified: `ls specs/1-mvp/004-streak-push/` (5 entries, no tasks.md); `004/spec.md:7-9`, `:49-97`; `004/plan.md:5-9`, `:166-202`, 2026-09-30 |
| 004 hands 008 the rule "reads the streak through `computeStreak`; must not keep its own counter" | Verified: `specs/1-mvp/004-streak-push/plan.md:224-225`, 2026-09-30 |
| 009 builds with EAS `production` (store) and `preview` (Android APK) profiles; `app.json` gains `ios.bundleIdentifier com.skillstreak.mobile` in 009 T010; a native change needs a new build and a minor bump | Verified: `specs/1-mvp/009-beta-launch/plan.md:82-126`, `:161-193`, `:195-205`; `009/tasks.md` T010, 2026-09-30 |
| `app.json` today: no `scheme`, no `ios.bundleIdentifier`, no `ios.entitlements`, plugins `expo-sqlite`, `expo-font`, `expo-secure-store`, google-signin, `expo-apple-authentication`; `ios/` and `android/` are gitignored | Verified: `apps/mobile/app.json:1-39`; `apps/mobile/.gitignore:40-41`, 2026-09-30 |
| No widget, Glance, WidgetKit or App Group code exists in the repo | Verified: `apps/mobile/package.json` has no widget package; `apps/mobile/src/` has no `widget*` file; no `targets/` or `modules/` directory under `apps/mobile/`, 2026-09-30 |
| This Mac has no Xcode and no iOS simulator; `xcode-select` points at CommandLineTools; no CocoaPods | Verified: memory `project_dev_machine_no_simulator.md`; `xcode-select -p` = `/Library/Developer/CommandLineTools`; `which pod` empty, 2026-09-30 |
| The Command Line Tools ship `swiftc` (Swift 6.4) and a macOS SDK with `WidgetKit.framework`, `SwiftUI.framework` and `AppIntents.framework`; a probe using `TimelineProvider`, `widgetURL`, `containerBackground(_:for:)`, `.system(design: .monospaced)` and `UserDefaults(suiteName:)` type-checks with `swiftc -typecheck -target arm64-apple-macos14.0` (exit 0) | Verified: research.md 6, 2026-09-30 |
| `expo-widgets` (Expo's own package, `~57.0.21` in SDK 57's bundled modules) is iOS-only and runs the widget component in an isolated JavaScript runtime inside the extension | Verified: research.md 5 (docs.expo.dev v57 widgets page, fetched 2026-09-30) |
| `@bacons/apple-targets` 5.0.0 (published 2026-07-17) generates the extension target at prebuild from `targets/*/expo-target.config.js`, syncs App Groups, and writes `extra.eas.build.experimental.ios.appExtensions` so EAS provisions the extension | Verified: research.md 1, 2026-09-30 |
| WidgetKit budgets 40–70 refreshes a day for a frequently viewed widget; reloads while the containing app is in the foreground do not count | Verified: research.md 2 (Apple "Keeping a widget up to date", fetched 2026-09-30) |
| Glance: `GlanceAppWidget.updateAll(context)` re-renders every instance; the receiver is declared in the manifest with `APPWIDGET_UPDATE` and `appwidget-provider` metadata; `initialLayout` may be `glance_default_loading_layout`; `actionStartActivity` on click; latest stable `androidx.glance:glance-appwidget:1.2.0` (2026-08-26), min API 23 | Verified: research.md 3, 2026-09-30 |
| `updatePeriodMillis`: "Updates requested with `updatePeriodMillis` will not be delivered more than once every 30 minutes"; Glance has `actionStartActivity(Intent, ActionParameters = …)` | Verified: AOSP `AppWidgetProviderInfo.java` javadoc and `glance-appwidget/api/current.txt` (research.md 3), 2026-09-30 |
| A library module's manifest is merged into the app manifest, so a receiver declared in the local module's manifest reaches the app | Verified: research.md 4 (developer.android.com "Merge multiple manifest files"), 2026-09-30 |
| Expo SDK 57's Gradle plugin defaults Kotlin to 2.0.21 and compileSdk to 35 unless the version catalog says otherwise; `expo-modules-core` applies `org.jetbrains.kotlin.plugin.compose` at `${kotlinVersion}` when a module asks for the `compose` core feature | Verified: `node_modules/expo-modules-autolinking/.../ExpoRootProjectPlugin.kt:54-59`; `node_modules/expo-modules-core/android/build.gradle:5-27`, 2026-09-30 |
| A local Expo module lives under `modules/`, is autolinked, and declares its native classes in `expo-module.config.json`; it needs a development build | Verified: research.md 4, 2026-09-30 |
| `scheme` in app.json adds the URL scheme at prebuild; the app reads incoming URLs with `Linking` | Verified: research.md 4 (Expo linking docs), 2026-09-30; `react-native`'s `Linking` is enough (no new dependency) is Assumed until the AVD check (SC-004) |
| 011 T037 after-value for `verdict_ms`: 35.5 ms median, AVD dev build, 2026-09-30 | Verified: `specs/1-mvp/011-shared-layer/tasks.md` T037, 2026-09-30 |
| System fonts are acceptable in the widget; iOS 17.0 deployment target; 30-minute Android staleness | Assumed (see Assumptions) |
| The streak's meaning and its Terminal word "uptime" | Assumed pending 004's approval (004 spec.md Decisions 1–3, `:22-25`) |
