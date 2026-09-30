# Tasks: Home-Screen Widget

**Input**: `specs/1-mvp/008-widget/` — [spec.md](./spec.md),
[plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md)

**Status**: Approved 2026-09-30 (the owner pre-approved the spec → plan →
tasks → code chain in writing on 2026-09-29; the 008 constraints were given
on 2026-09-30). Nothing is ticked.

**Tests**: written before the code they cover wherever a test file is named:
the test task precedes the code task and is expected to fail first. SC-001,
SC-006, SC-007 and SC-009 are automated; SC-008's local half is a command;
SC-002, SC-003, SC-004 and SC-005 run on the Android AVD `skillstreak`; the
iOS halves of SC-003, SC-004 and SC-008 are **pending-device** (user-owned).
Every task names its **Verify** step (CLAUDE.md).

**Rules**: work on `main`, one commit per finished task, staged by explicit
pathspec. Tick a task only after its **Verify** step passes. If a task has to
diverge from the spec, update `spec.md` in place first (final values only).
When a task turns an Assumed row in plan.md or spec.md Claims into a
measurement, update that row in place. Never `cd`; use `pnpm --filter <pkg>`,
`git -C`, absolute paths. `pnpm install` runs once, in T005, on a clean tree
and coordinated with any other lane touching `pnpm-lock.yaml`. Never commit
`apps/mobile/ios/` or `apps/mobile/android/` (gitignored; generated).

**Device**: the dev Mac has no Xcode and no iOS simulator. Android steps run
on the AVD `skillstreak` with the dev build (memory
`project_dev_machine_no_simulator.md`):

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$HOME/.maestro/maestro/bin:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1
emulator -avd skillstreak -no-window -no-audio -no-boot-anim -no-snapshot-load -memory 3072 &   # T017 needs a window once: drop -no-window
adb reverse tcp:8081 tcp:8081
(cd /Users/abdelwahab/projects/playground/skill-streak/apps/mobile && npx expo run:android --device skillstreak)   # dev build + Metro; rebuilds native after T005/T010/T011
maestro test apps/mobile/e2e/<flow>.yaml
adb shell dumpsys appwidget | grep -A3 skillstreak          # provider and placed instances
adb shell run-as com.skillstreak.mobile cat shared_prefs/skillstreak_widget.xml   # the record (debug build)
adb shell uiautomator dump /sdcard/ui.xml && adb shell cat /sdcard/ui.xml | grep -o 'text="[^"]*"'   # launcher text
```

iOS steps use `swiftc -typecheck -target arm64-apple-macos14.0` (research.md 6)
and `npx expo prebuild --platform ios --no-install`; compilation happens on
EAS through 009 (T013 or T027); rendering is checked by the owner on an
iPhone.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an
  unfinished task)
- **[Story]**: the spec user story (US1–US4) the task serves
- **User-owned**: needs a decision, account or device only the owner has; the
  tasks it blocks are named
- **pending-device**: an iOS check that cannot run on this Mac; user-owned

## Dependencies on other features (named)

| Needed by | From | State on 2026-09-30 |
| --- | --- | --- |
| T006 (`App.tsx`, `Session.tsx` edits) | 011 T043 final check (011 owns those files until then) | open |
| T007 (`app.json`) | 009 T010 (`ios.bundleIdentifier`, slug, owner, `eas.json`) | open |
| T015 (cloud compile of the Swift) | 009 T013 (first `production` builds) or 009 T027 (L + 45 build) | open |
| T016 (iPhone check) | 009 T020 (TestFlight internal group) or the owner's own device path (T002) | open |
| T023, T024 (streak line) | 004's final task: the final-check task of `specs/1-mvp/004-streak-push/tasks.md` (that file does not exist on 2026-09-30; replace this cell with its id when it does) | 004 has no tasks.md and no code |

## File ownership (for parallel agents)

Disjoint sets; an agent edits only its set.

| Owner | Files | Tasks |
| --- | --- | --- |
| **A. Record, hook, bridge JS, config, copy** | `packages/app/src/widget.ts`, `packages/app/src/index.ts`, `packages/app/test/widget.test.ts`, `docs/design/copy/{terminal,plain}.json`, `docs/design/states.md`, `apps/mobile/src/widget.ts`, `apps/mobile/App.tsx`, `apps/mobile/src/screens/Session.tsx`, `apps/mobile/modules/skillstreak-widget/{expo-module.config.json,index.ts,src/**}`, `apps/mobile/__mocks__/**` (one file), `apps/mobile/app.json`, `apps/mobile/package.json`, `pnpm-lock.yaml`, `apps/mobile/test/widget.test.tsx`, `apps/mobile/test/widget-native.test.ts` | T003–T009, T023 |
| **B. Android Glance** | `apps/mobile/modules/skillstreak-widget/android/**` | T010–T012 |
| **C. iOS SwiftUI** | `apps/mobile/targets/widget/**`, `apps/mobile/modules/skillstreak-widget/ios/**` | T013–T016 |
| **D. AVD e2e and final check** | `apps/mobile/e2e/widget-*.yaml`, measurement rows in this file and plan.md Claims | T017–T022, T024 |
| **Final** | this file | T025 |

B and C start from A's T005 scaffold (the module name `SkillstreakWidget`,
the two function names, the store keys in data-model.md); they never edit
A's files.

---

## Phase 0: User-owned inputs (start now; defaults apply)

- [ ] T001 **User-owned decision** (defaults apply if unanswered within the day). Confirm or re-word: (a) the Plain wordings and the Terminal `uptime` word of the eight `widget.*` keys (data-model.md "Copy keys"); (b) system monospaced / default fonts in the widget instead of JetBrains Mono / Inter (spec FR-007); (c) iOS 17.0 as the extension's deployment target. Record the answer as one line under spec.md Assumptions. **Blocks**: T003 wording only; nothing else. **Verify**: the line exists; `docs/design/copy/*.json` match it after T003.
- [ ] T002 **User-owned.** Name the iOS device path for the pending-device checks: the owner's iPhone on the TestFlight internal group `dry-run` (009 T004, T020) or another device the owner can install a 009 `production` build on. **Blocks**: T016, T024 (iOS half). **Verify**: the device and the 009 task it depends on are written into T016.

---

## Phase 1: Record, copy and the bridge's JavaScript side (owner: A)

**Purpose**: the pure record function, the copy keys, the module's JS surface
and the mobile hook, all tested without a device.

- [ ] T003 [P] [US1] Add the eight `widget.*` keys of data-model.md "Copy keys" to `docs/design/copy/terminal.json` and `docs/design/copy/plain.json` (identical key sets; T001 wordings or the defaults). **Verify**: `pnpm --filter app test -- copy` passes (identical keys, placeholders balanced); `pnpm --filter app typecheck` exits 0.
- [ ] T004 [US1] [US2] [US4] Create `packages/app/test/widget.test.ts` first (fails on missing exports): the spec SC-001 fixture — no tracks → `none`; 12-card session with 0 / 5 / 12 reviews → `due 12` / `due 7` / (12 reviews with `done_at` set) `done`; a 3-card session with 3 reviews and `done_at` → `done`; empty session → `nothing`; `doneDay === localDay` with `done_at` null → `done`; each under both copy maps asserting `title`, `line`, `pending_line`, `label_font`; `next_day_at === nextLocalMidnight(now, zone).getTime()` for `Europe/Berlin` and `America/Los_Angeles`; `streak` undefined / null / 0 → no `streak_line`, 7 → `uptime 7d` / `7-day streak`; `widgetState` throws when `session.localDay !== localDay(now, zone)`; `remaining === 1` uses `widget.dueOne`. Then create `packages/app/src/widget.ts` per data-model.md (`WidgetState`, `WidgetInput`, `WidgetRecord`, `widgetState`, `widgetRecord`) and export from `src/index.ts`. **Verify**: `pnpm --filter app test -- widget` passes; `pnpm --filter app lint` and `typecheck` exit 0; `test/boundary.test.ts` still passes (no `Skin` under `flows/`; `widget.ts` is outside `flows/`).
- [ ] T005 [US1] Scaffold the local module and the plugin dependency: `apps/mobile/modules/skillstreak-widget/expo-module.config.json` (`platforms: ["apple","android"]`, `apple.modules: ["SkillstreakWidgetModule"]`, `android.modules: ["com.skillstreak.widget.SkillstreakWidgetModule"]`), `index.ts`, `src/SkillstreakWidgetModule.ts` (`requireNativeModule('SkillstreakWidget')` typed `{ setWidgetState(json: string): Promise<void>; clearWidgetState(): Promise<void> }`), empty `android/` and `ios/` folders with a `.gitkeep` each (B and C fill them); a jest manual mock `apps/mobile/__mocks__/skillstreak-widget.ts` (or the `moduleNameMapper` entry `jest-expo` needs) so mobile suites never load the native module; `pnpm --filter mobile add -D @bacons/apple-targets@5.0.0` (do **not** add it to `app.json` yet: T007). Run `pnpm install` once on a clean tree, coordinated with any lane holding `pnpm-lock.yaml`. **Verify**: `pnpm --filter mobile exec tsc --noEmit` exits 0; `pnpm --filter mobile test` passes unchanged; `git status --porcelain` shows only the module folder, `apps/mobile/package.json`, `pnpm-lock.yaml` and the mock; `npm view @bacons/apple-targets version` still prints `5.0.0` (else pin what it prints and update plan.md Technical Context).
- [ ] T006 [US1] [US2] [US3] After 011 T043. Create `apps/mobile/test/widget.test.tsx` first, with the module mocked (SC-009): render `useWidgetSync` through a tiny harness with fake ports and a 12-card session — mount → exactly one `setWidgetState` call whose JSON has `state: "due"`, `remaining: 12`; `remaining` prop 11 → 10 → 9 → three calls; `view.markDone(day)` → one call with `state: "done"`; skin `plain` → one call with `label_font: "sans"` and Plain strings; a re-render with identical inputs → zero calls; `jest.advanceTimersByTime(3_600_000)` → zero calls; `view.clear()` → one call with `state: "none"`; a session whose `localDay` is not today → zero calls; a rejected native promise → no throw, one `console.warn`. Add to `apps/mobile/test/app.test.tsx`: with `Linking.getInitialURL` resolving `skillstreak://today` and the app on Profile, the day screen shows; a `url` event while on `keepwhich` changes nothing. Then: `apps/mobile/src/widget.ts` (`useWidgetSync` per plan.md), `Session.tsx` gains `onProgress?: (remaining: number) => void` called from a `useEffect` on the flow's answered count after `checked` (never inside `check()`), `App.tsx` mounts the hook beside `useAppView`, keeps `remaining` state reset on day change, and adds the `Linking` effect from plan.md. **Verify**: `pnpm --filter mobile test -- widget app session` passes; `pnpm --filter mobile exec tsc --noEmit` exits 0; `grep -n "setWidgetState" apps/mobile/src/widget.ts` shows one call site.
- [ ] T007 [US3] After 009 T010 and T005. In `apps/mobile/app.json` add `"scheme": "skillstreak"`, `ios.entitlements["com.apple.security.application-groups"] = ["group.com.skillstreak.mobile"]`, and `"@bacons/apple-targets"` at the end of `plugins`. **Verify**: `pnpm --filter mobile exec expo config --type introspect` prints the scheme, the entitlement and the plugin; `git diff --stat` touches only `apps/mobile/app.json`; `pnpm --filter mobile test` passes.
- [ ] T008 [P] [US1] [US2] Add a "Widget" table to `docs/design/states.md` after the update-notice table: rows placeholder (no record), `none`, `due`, `done`, `nothing`, `pending`, with columns Shows / Can / Source, citing spec FR-001, FR-005, FR-009; state the two fonts and the four colours. **Verify**: the table exists with no empty cell; the screen tables 011 SC-009 counts are unchanged (`grep -c '^## ' docs/design/states.md` rose by exactly 1).
- [ ] T009 [US1] After T011 and T013 exist (their files are the input). Create `apps/mobile/test/widget-native.test.ts` (SC-006, SC-007): read `apps/mobile/targets/widget/Tokens.swift` and `apps/mobile/modules/skillstreak-widget/android/src/main/java/com/skillstreak/widget/Colors.kt` as text, extract the literal beside each of `canvas`, `text`, `textMuted`, `accent` (`0xRRGGBB` / `0xFFRRGGBB`), assert equality with `tokens.color.*` from `docs/design/tokens.json`; read `WidgetRecord.swift` and `WidgetRecord.kt`, assert the placeholder title and line equal `terminal.json`'s `widget.title` and `widget.none`; walk every file under `apps/mobile/targets/` and `apps/mobile/modules/skillstreak-widget/` and assert none contains `URLSession`, `URLRequest`, `NSURLConnection`, `OkHttp`, `HttpURLConnection`, `Socket`, `fetch(`, `XMLHttpRequest`, `uses-permission`, `UsageDescription`. **Verify**: `pnpm --filter mobile test -- widget-native` passes; changing one hex in `Colors.kt` makes it fail (then restore).

**Checkpoint**: the record is computed and written (to a mock) at exactly the
spec's moments; nothing native exists yet.

---

## Phase 2: Android Glance (owner: B; after T005)

- [ ] T010 [US1] Create the module's Android side without the widget yet: `android/build.gradle` (`apply plugin: 'com.android.library'`, `'expo-module-gradle-plugin'`; a `buildscript` block adding `classpath("org.jetbrains.kotlin.plugin.compose:org.jetbrains.kotlin.plugin.compose.gradle.plugin:${kotlinVersion}")` and `apply plugin: 'org.jetbrains.kotlin.plugin.compose'`, copied from `node_modules/expo-modules-core/android/build.gradle:14-27`; `android.buildFeatures.compose = true`; `implementation "androidx.glance:glance-appwidget:1.2.0"`, `"androidx.glance:glance:1.2.0"`), `android/src/main/AndroidManifest.xml` (empty `<manifest>` for now), `SkillstreakWidgetModule.kt` (`Name("SkillstreakWidget")`; `AsyncFunction("setWidgetState") Coroutine { json: String -> prefs.edit().putString("state_v1", json).commit() }` and `clearWidgetState`; the `updateAll` call is added in T011; if `Coroutine` is unavailable in this SDK, use a plain `AsyncFunction` and note it in plan.md Claims), `WidgetRecord.kt` (parse with `org.json`, `placeholder()`, `isPending(nowMs)` per data-model.md), `Colors.kt`. Rebuild the dev build. **Verify**: `npx expo run:android --device skillstreak` succeeds (this closes plan.md Claims row "The module's `build.gradle` compiles Glance…" → Verified with the date, or records what had to change); after opening the app to today's screen, `adb shell run-as com.skillstreak.mobile cat shared_prefs/skillstreak_widget.xml` contains `state_v1` with `"state":"due"` (or `nothing`) and today's `local_day`.
- [ ] T011 [US1] Create `SkillstreakWidget.kt` (`GlanceAppWidget`: `provideGlance` reads the pref, `provideContent { Column(GlanceModifier.fillMaxSize().background(canvas).padding(12.dp)) { Text(title, textMuted, family) ; Text(line, colour by state, family, maxLines 1) ; streak line when present } }`; `FontFamily.Monospace` for `mono`), `SkillstreakWidgetReceiver.kt`, the `<receiver>` in the module manifest (`android:exported="false"`, `APPWIDGET_UPDATE`, `meta-data @xml/skillstreak_widget_info`), `res/xml/skillstreak_widget_info.xml` (`initialLayout @layout/glance_default_loading_layout`, `minWidth 110dp`, `minHeight 40dp`, `targetCellWidth 2`, `targetCellHeight 1`, `updatePeriodMillis 1800000`, `resizeMode horizontal`, `widgetCategory home_screen`, `description @string/skillstreak_widget_description`), `res/values/strings.xml`; add `SkillstreakWidget().updateAll(context)` after the write in the module. Rebuild. **Verify**: `adb shell dumpsys appwidget` lists provider `com.skillstreak.mobile/com.skillstreak.widget.SkillstreakWidgetReceiver`; after T017 places it, `uiautomator dump` on the launcher shows the record's `title` and `line`.
- [ ] T012 [US2] [US3] In `SkillstreakWidget.kt`: the whole `Column` gets `GlanceModifier.clickable(actionStartActivity(Intent(Intent.ACTION_VIEW, Uri.parse("skillstreak://today")).setPackage(context.packageName)))`; `pending` rendering (`pending_line` in `text` colour when `isPending(now)` and `state != none`); the placeholder when the pref is missing or unparsable. **Verify**: with the app stopped (`adb shell am force-stop com.skillstreak.mobile`), `adb shell input tap` on the widget's centre (coordinates from `uiautomator dump`) launches the app on the day screen (`adb shell dumpsys activity activities | grep -c MainActivity` is 1 and Metro logs `first_card_ms`, or the `seal`/`nothing-due` is visible in a screenshot); with the pref deleted (`run-as … rm shared_prefs/skillstreak_widget.xml`, then `am broadcast -a android.appwidget.action.APPWIDGET_UPDATE` or re-add the widget) the launcher shows `not started`.

**Checkpoint**: the Android widget renders the record, rolls to pending, and
opens today.

---

## Phase 3: iOS SwiftUI (owner: C; after T005; no device on this Mac)

- [ ] T013 [US1] [US2] [US3] Create `apps/mobile/targets/widget/` per plan.md: `expo-target.config.js`, `WidgetRecord.swift` (Codable, optional `streak`/`streak_line`, `placeholder`), `Tokens.swift` (four constants as `0xRRGGBB` literals beside the token names), `Provider.swift` (`UserDefaults(suiteName: "group.com.skillstreak.mobile")`, `JSONDecoder`, two entries, `.never`; `pending` false for `none`), `EntryView.swift` (three `Text`s, `.font(.system(_, design:))`, `.lineLimit(1)`, `.minimumScaleFactor(0.8)` on the state line, `.containerBackground(Tokens.canvas, for: .widget)`, `.widgetURL(URL(string: "skillstreak://today"))`), `SkillstreakWidget.swift` (`@main`, kind `skillstreak.today`, `.supportedFamilies([.systemSmall])`, display name `SkillStreak`, description `Today's session at a glance`). Imports: `SwiftUI`, `WidgetKit`, `Foundation` only. Also `apps/mobile/modules/skillstreak-widget/ios/SkillstreakWidget.podspec` and `ios/SkillstreakWidgetModule.swift` (`ExpoModulesCore`; `Name("SkillstreakWidget")`; `AsyncFunction("setWidgetState")` writing the suite key `widget_state_v1` then `WidgetCenter.shared.reloadAllTimelines()`; `clearWidgetState`). **Verify**: `swiftc -typecheck -target arm64-apple-macos14.0 apps/mobile/targets/widget/*.swift` exits 0 (the module file imports `ExpoModulesCore`, which the macOS SDK lacks, so it is reviewed by eye against `expo-modules-core`'s Swift API and compiled by T015); `pnpm --filter mobile test -- widget-native` passes once T009 exists.
- [ ] T014 [US1] After T007. Run `npx expo prebuild --platform ios --no-install` from `apps/mobile` (absolute path in a subshell), then inspect: `grep -c "SkillstreakWidget" apps/mobile/ios/*.xcodeproj/project.pbxproj` ≥ 1; both generated `.entitlements` files list `group.com.skillstreak.mobile`; `apps/mobile/app.json`'s introspected config carries `extra.eas.build.experimental.ios.appExtensions[0].bundleIdentifier === "com.skillstreak.mobile.widget"` (`expo config --type introspect`); then `rm -rf apps/mobile/ios` (generated, ignored). **Verify**: the three observations recorded here with the date; plan.md Claims row "`expo prebuild --platform ios --no-install` completes…" → Verified, or what failed and the workaround (for example installing CocoaPods is **not** the workaround; `--no-install` must suffice, else the row stays Assumed and the check moves to T015).
- [ ] T015 **User-owned / pending-device** (cloud). The next EAS iOS `production` build after T013 and T014 (009 T013, or 009 T027 if 008 lands after launch) compiles the extension. **Blocks**: T016. **Verify**: `eas build:list --platform ios --profile production` shows the build finished; its id and date recorded here and in plan.md Claims (row "The generated target compiles in EAS…" → Verified); if it fails on the widget, the log lines are pasted here and T013 is reopened.
- [ ] T016 **User-owned / pending-device** (T002's device, a T015 build). On the iPhone: add the SkillStreak widget (small); before opening the app it reads the Terminal placeholder; open the app and finish onboarding → the due line with the count; answer 5 cards, go Home → the count minus 5; finish → `✔ exit 0` in accent; Profile → Plain, Home → `Done for today`; leave the phone past local midnight without opening the app → `Today's session is ready` (or the Terminal line) at midnight; tap the widget from a cold start and from Profile → today's screen. **Blocks**: nothing in the build; the spec's iOS rows of SC-003, SC-004, SC-008. **Verify**: each observation recorded here with the date and iOS version; failures become new tasks.

**Checkpoint**: the iOS widget is written, type-checked and wired into the
build; its device behaviour is the owner's to confirm.

---

## Phase 4: AVD e2e, latency and suites (owner: D; after Phases 1–2)

- [ ] T017 [US1] Place the widget on the AVD home screen once. First try Maestro on the launcher (`pressKey: Home`, `longPressOn` the wallpaper, `tapOn: "Widgets"`, `scrollUntilVisible: "SkillStreak"`, `longPressOn` the preview then `swipe` to the home area); if the launcher does not cooperate, start the emulator **with a window** (drop `-no-window`) and place it by hand, then return to headless. Placement lives in the launcher's database on userdata and survives `-no-snapshot-load` cold boots. **Verify**: `adb shell dumpsys appwidget` shows one instance of the provider; record which method worked and the launcher package (plan.md Claims row "The AVD's launcher supports widgets…" → Verified).
- [ ] T018 [US1] Create `apps/mobile/e2e/widget-state.yaml` (SC-002): `launchApp` with `clearState: true` (the widget stays placed), `pressKey: Home`, `assertVisible: "not started"` (`timeout: 2000`); `launchApp`, onboarding `go`/`refresh` (reuse `onboarding.yaml` steps), `pressKey: Home`, `assertVisible` the due line with the session's count (read the count from the first card's dots or accept the regex `\d+ due`); `launchApp`, answer 5 cards through `answer-card.yaml`'s branches, `pressKey: Home`, `assertVisible: "7 due"` when the session has 12 cards (else `total − 5`); finish the remaining cards, `pressKey: Home`, `assertVisible: "✔ exit 0"`; `launchApp`, `tapOn: avatar`, `tapOn: skin-plain`, `tapOn: profile-back`, `pressKey: Home`, `assertVisible: "Done for today"`. **Verify**: `maestro test apps/mobile/e2e/widget-state.yaml` passes; run id recorded here.
- [ ] T019 [US3] Create `apps/mobile/e2e/widget-tap.yaml` (SC-004): `stopApp`, `pressKey: Home`, `tapOn` the widget's title text, `assertVisible` one of `card` / `seal` / `nothing-due` (`timeout: 3000`); `tapOn: avatar` (Profile), `pressKey: Home`, `tapOn` the widget, `assertVisible` the day screen id again and `assertNotVisible: profile-back`; `clearState`, `pressKey: Home`, tap → `assertVisible: track-go` (onboarding). **Verify**: `maestro test apps/mobile/e2e/widget-tap.yaml` passes; run id recorded here.
- [ ] T020 [US2] SC-003 on the AVD: with today done and the widget reading the done line, stop the app, move the emulator clock past local midnight with the method 001/004 used (`adb shell date` under `adb root`, or the emulator console), then poll `uiautomator dump` once a minute and record the minute at which the launcher shows `session ready`; open the app; within 2 s the launcher (after Home) shows the new day's line. **Verify**: the ready line appeared within 30 minutes (minute recorded here); the new day's line followed the app open; if the AVD never re-rendered before 30 minutes, record it and add `ACTION_DATE_CHANGED` handling as a new B task rather than shortening the period.
- [ ] T021 [US1] SC-005: 20 answers on the AVD dev build with the hook mounted (`answer-session.yaml`), `verdict_ms` median from `adb logcat -s ReactNativeJS`; then `maestro test apps/mobile/e2e/kill-mid-session.yaml` counting per-iteration results from `~/.maestro/tests/<run>/kill-mid-session/commands.json`. **Verify**: median within 20 ms of 35.5 ms (011 T037) — both numbers recorded here; 20 of 20 kills resume; run ids recorded.
- [ ] T022 [US1] Whole-workspace gate: `pnpm -r test`, `pnpm --filter app lint`, `pnpm --filter app typecheck`, `pnpm --filter mobile exec tsc --noEmit`, `pnpm --filter mobile test -- widget-native` (SC-006, SC-007), `git grep -n "posthog\|capture(" apps/mobile/modules apps/mobile/targets apps/mobile/src/widget.ts` empty (no analytics from the widget path). **Verify**: all exit 0; suite counts recorded here.

**Checkpoint**: the Android widget is proven end to end; iOS is type-checked
and awaits the cloud build and the owner's device.

---

## Phase 5: The streak line (after 004's final task; Assumed pending 004)

- [ ] T023 [US4] After 004's final task (the final-check task of `specs/1-mvp/004-streak-push/tasks.md`; id to be filled in when that file exists). Pass 004's device streak value into `useWidgetSync` (`streak: computeStreak(dayRecords(), today).days`, or whatever accessor 004 exposes on the shared layer) at the same place the Done and Profile screens read it; extend `apps/mobile/test/widget.test.tsx` with "streak 6 → 7 → one write whose JSON has `streak: 7` and the `streak_line`" and "streak unchanged → zero writes". Turn the spec.md and plan.md "Assumed pending 004" rows into Verified with 004's final values (or record any difference in wording, for example if 004 does not call it uptime). **Verify**: `pnpm --filter mobile test -- widget` and `pnpm --filter app test -- widget` pass; `tsc --noEmit` exits 0.
- [ ] T024 [US4] After T023. On the AVD with a scripted 3-day history (004's emulator-clock method): the widget's third line reads the same number as the Done screen's uptime line, in both skins; with a fresh install (no done day) the widget shows two lines. iOS: **pending-device**, added to T016's list. **Verify**: observations recorded here with the date; `widget-state.yaml` gains an `assertVisible` on the streak line and passes.

---

## Phase 6: Final check

- [ ] T025 Final check: walk every FR-001…FR-014, SC-001…SC-009, each user story's acceptance scenarios and each edge case in spec.md against the build and the task verifications above, using the coverage table below; write a "Final check" table in this file with one row per item (pass with the evidence, pending-device with the blocking task, pending-004 for US4/FR-011, or gap); include the T018/T019/T021 run ids, the T020 minute, the T021 medians and the T015 build id if known. Confirm plan.md Claims has no Assumed row a task was meant to close (prebuild, Gradle compile, launcher, `Linking`). **Verify**: every item traced to a passing task or marked pending with its blocking task; any gap becomes a new task here before 008 is called done. 008 counts as **built** for the stage when everything except pending-device and pending-004 rows passes; it counts as **verified on iOS** only after T016.

---

## Dependencies & execution order

### Phases

- **Phase 0 (T001, T002)**: now; defaults apply to T001.
- **Phase 1 (T003–T009)**: T003 and T008 any time (T003 after T001 or its default); T004 after T003; T005 after T004; T006 after T005 and 011 T043; T007 after T005 and 009 T010; T009 after T011 and T013.
- **Phase 2 (T010–T012)**: T010 after T005 and T006 (its Verify reads a record the hook wrote); T011 after T010; T012 after T011.
- **Phase 3 (T013–T016)**: T013 after T005; T014 after T007 and T013; T015 after T014 and 009 T013 or T027 (user-owned); T016 after T015 and T002 (pending-device).
- **Phase 4 (T017–T022)**: T017 after T011; T018 after T012 and T017; T019 after T012 and T017; T020 after T012 and T017; T021 after T006 and T011; T022 after T009, T012, T013 and T021.
- **Phase 5 (T023, T024)**: after 004's final task and T022; T024 after T023 and T017.
- **Phase 6 (T025)**: last.

### Blocked by user-owned or external tasks

| Task | Blocks |
| --- | --- |
| T001 wordings, fonts, iOS 17.0 (defaults apply) | T003 wording only |
| T002 iOS device path | T016, T024 (iOS half) |
| 011 T043 (releases `App.tsx`, `Session.tsx`) | T006 and everything after it |
| 009 T010 (`app.json`) | T007, T014 |
| 009 T013 or T027 (EAS iOS build) | T015 → T016 |
| 009 T020 (TestFlight internal group), if that is T002's path | T016 |
| 004's final task | T023, T024 |
| T015 cloud compile | T016 |

The Android build, the AVD flows and every automated test run with no account
and no device other than the AVD.

## Parallel examples

```text
# Start (owner + 1 agent):
owner: T001, T002        A: T003 → T004 → T005, T008
# After T005 (three agents):
A: T006 (after 011 T043), T007 (after 009 T010)     B: T010 → T011 → T012     C: T013 → T014 (after T007)
# After T011 and T013:
A: T009        D: T017 → T018, T019, T020, T021 → T022
# Owner, when 009 builds iOS:
T015 → T016
# After 004's final task:
A: T023 → D: T024 → T025
```

## Implementation strategy

1. Record and copy first (T003–T004): the contract both renderers depend on
   is tested before any native file exists.
2. Scaffold the module (T005) so B and C can start on disjoint folders the
   same hour.
3. Android to a proven widget on the AVD (T010–T012, T017–T020) before
   spending anything on iOS beyond the local type-check, since the widget is
   the first thing cut (ADR-0004) and iOS cannot be seen here.
4. **Stop and validate** at T022; then hand the iOS build to 009's next cloud
   build and the device check to the owner.
5. The streak line waits for 004; nothing in 008 blocks on it.

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T003, T004, T011, T013, T018 |
| FR-002 | T004 (day guard), T006, T010, T021 |
| FR-003 | T005, T010, T013 |
| FR-004 | T006, T007, T012, T013, T019 |
| FR-005 | T004 (`next_day_at`), T012, T013, T020 |
| FR-006 | T003, T004, T006 (skin write), T011, T013, T018 |
| FR-007 | T009, T011, T013 |
| FR-008 | T011, T013 (no animation by construction); T025 walk |
| FR-009 | T009, T012, T013, T018 (placeholder) |
| FR-010 | T009, T022 |
| FR-011 | T004 (field reserved), T023, T024 |
| FR-012 | T006 (`onProgress` off the verdict path), T021 |
| FR-013 | T005, T007, T010–T014 |
| FR-014 | T007, T014, T015 |
| SC-001 | T004 |
| SC-002 | T018 |
| SC-003 | T020; iOS T016 |
| SC-004 | T019; iOS T016 |
| SC-005 | T021 |
| SC-006 | T003 (copy test), T009 |
| SC-007 | T009, T022 |
| SC-008 | T013, T014; cloud T015 |
| SC-009 | T006 |
| US1 AS1–AS6 | T004 (AS1–AS5 as fixture rows), T012 (AS1 placeholder), T018 (AS1–AS4, AS6), T016 (iOS) |
| US2 AS1–AS3 | T004 (`next_day_at`), T012, T020 (AS1, AS2), T006 day-change case (AS3), T016 (iOS) |
| US3 AS1–AS3 | T006 (URL effect), T012, T019, T016 (iOS) |
| US4 AS1–AS3 | T023, T024 (pending 004) |
| Edge: fresh install, widget placed first | T012, T018 first step |
| Edge: app never opened after install day | T020 |
| Edge: account deletion | T006 (`clear` → `none` write) |
| Edge: skin switch | T006, T018 last step |
| Edge: zone change or repeated local day | T004 (`next_day_at` per zone), T006 (day-mismatch skip) |
| Edge: midnight while the app is in the foreground | T006 day-change case (existing foreground effect) |
| Edge: twelve writes per session | T006 (one call per answer), T021 |
| Edge: iOS refresh budget | design (writes only in the foreground); T016 observation |
| Edge: Android staleness after midnight | T020 |
| Edge: widget removed and re-added; several instances | T017 (re-add), T011 (`updateAll`) |
| Edge: extension killed or store unreadable | T013 (placeholder path), T016 |
| Edge: write fails | T006 (rejected promise case) |
| Edge: accessibility text sizes | T011 (`maxLines`), T013 (`lineLimit`, `minimumScaleFactor`) |
| Edge: reduced motion; light mode | T025 walk (nothing to build) |
| Edge: session ids missing, retired tracks | T006 (uses `view.playable`, `effectiveTracks`) |
| Edge: app killed mid-session | T021 (`kill-mid-session` 20/20) |
| Edge: launcher without widgets | T017 note |
| Edge: iOS gallery description | T013 |
| Conflicts: no App Intent; `app.json` after 009 T010; `App.tsx` after 011 T043; states.md table | T013 (no intent), T007, T006, T008 |
