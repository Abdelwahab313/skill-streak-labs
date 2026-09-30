# Implementation Plan: Home-Screen Widget

**Branch**: `main` (no feature branches) | **Date**: 2026-09-30 | **Spec**: [spec.md](./spec.md)

**Status**: Approved 2026-09-30 (pre-approved chain, 2026-09-29). No
decision below needs an ADR (see "Decisions needing an ADR").

**Input**: Feature specification from `specs/1-mvp/008-widget/spec.md`;
findings in [research.md](./research.md); the record, functions and stores in
[data-model.md](./data-model.md).

## Summary

The app computes one small JSON record (state, counts, rendered strings, font
name, next local midnight) with a pure function in `packages/app`, and a
mobile hook writes it through a local Expo module, `skillstreak-widget`, at
every daily-session state change. The module writes the record to
`SharedPreferences` and asks Android to re-render. One native renderer reads
it and nothing else: a Jetpack Glance widget inside the same local module.
Before the 2026-12-20 launch the widget is Android only (owner, 2026-09-30);
on iOS the module is absent and the bridge is a no-op. The SwiftUI widget is
in "Post-launch: iOS widget" below. A tap opens `skillstreak://today`,
which `App.tsx` maps to the day screen. Copy comes from the two copy maps,
colours from `tokens.json`, both enforced by tests over the native files. No
route, no table, no event, no network, no timer. The streak line is reserved
and stays absent until 004 is built.

## Technical Context

**Mobile**: Expo SDK `~57.0.25`, React Native 0.86.3, Kotlin 2.0.21 (Expo's
default unless the version catalog pins newer; research.md 4), compileSdk 35.
No new JS dependency. New Gradle dependency inside the local module only:
`androidx.glance:glance-appwidget:1.2.0` and `androidx.glance:glance:1.2.0`
with the Kotlin Compose compiler plugin applied to that module (the
`expo-modules-core` pattern). No new JS runtime dependency: `Linking` is React
Native's. Versions checked with `npm view` and the Glance release page on
2026-09-30 (spec Claims, research.md 1, 3).

**Native change**: Android only (a module and a receiver), so the AVD dev
build is rebuilt once (`expo run:android`) and the change ships only in a
store build (009 FR-006). `ios/` and `android/` stay generated and ignored;
everything native that 008 owns is committed under
`apps/mobile/modules/skillstreak-widget/`.

**Testing**: Vitest in `packages/app` for the record function (SC-001);
jest in `apps/mobile` for the hook's write count with the module mocked
(SC-009), the token and placeholder equality over the native files (SC-006),
the no-network text scan (SC-007) and the URL handler; Maestro on the AVD for
SC-002, SC-003, SC-004 and the `kill-mid-session` guard; `adb logcat` for
SC-005; jest plus an iOS prebuild inspection for SC-008 (no widget, no-op
bridge).

**Scale/Scope**: 1 pure module + test in `packages/app`; 1 mobile hook + 1
module (2 Kotlin classes for the bridge and the widget, 1 receiver, 1
provider XML, 1 strings file, 1 manifest, 1 Gradle file); 8 copy keys in 2
files; 1 `app.json` field (`scheme`); `App.tsx` gains a URL effect and
the hook; `Session.tsx` gains an `onProgress` prop; 2 Maestro flows; 1 table in
`docs/design/states.md`.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. Native code renders strings and a number it is given. Due counts come from the playable session and its reviews in `packages/app`; the streak comes from 004's `computeStreak` on the device. Nothing is scheduled or counted natively. |
| II. Thin Go API | N/A. No server change; the widget never talks to the API. |
| III. Content is versioned data | Pass. Untouched. |
| IV. Minimal diffs | Pass. One local module instead of a published package; the Android receiver rides the module's own manifest (no config plugin); the record is rendered strings so the readers hold no copy and no skin logic; `Linking` from React Native, no router; no new analytics, table, route or timer. `expo-widgets` was rejected for adding a JavaScript runtime to the extension and covering one platform (research.md 5). |
| V. Verified or assumed | Pass. Claims below; research.md tags every finding. |

## Design

### Data flow

```
db.ts (session, review)  ─┐
useAppView (today, doneDay)├─▶ useWidgetSync (apps/mobile/src/widget.ts)
Session onProgress(n)     │      │ widgetRecord() from packages/app/src/widget.ts (copy map, labelFont)
useSkin (skin)            ┘      │ JSON differs from the last write?
004 streak (later)               ▼
                       setWidgetState(json)   ← modules/skillstreak-widget (AsyncFunction, never awaited)
                 (iOS: module absent → no-op)
                                 ▼
                 Android: SharedPreferences("skillstreak_widget")
                      SkillstreakWidget().updateAll(context)
                                 │
                      SkillstreakWidget.provideGlance
                      read → pending if now ≥ next_day_at → render
                                 │
                      Glance Column, actionStartActivity(VIEW skillstreak://today)
                                 │
                     App.tsx: Linking url → setScreen('today') → pickDayScreen
```

### `packages/app/src/widget.ts` (set A)

`widgetState`, `widgetRecord`, `WidgetInput`, `WidgetRecord`, `WidgetState`
as data-model.md; exported from `src/index.ts`. Imports `fill` and `CopyMap`
from `./copy`, `nextLocalMidnight` and `localDay` from `core`/`done.ts`.
Lives outside `flows/` (the boundary test forbids `Skin` there; this file
takes a `CopyMap` and a font name, not a skin). `test/widget.test.ts` covers
SC-001's fixture and the day-mismatch throw.

### `apps/mobile/src/widget.ts` (set A)

```ts
export function useWidgetSync(args: {
  view: AppView; session: Session | null; remaining: number | null;   // null → count from db reviews
  skin: Skin; streak?: number | null;
}): void
```

The effect keys on `view.today !== null` (hasTracks, as `pickDayScreen`
reads it), the session's day, ids and `doneAt`, `remaining`, `view.doneDay`,
the skin and the streak. It skips when `session.localDay !== localDay(now,
zone)`, reads the day's reviews from `db.getReviews` for `answeredIds`
(`remaining` is only the trigger), calls `widgetRecord` with
`copyFor(skin)` and `labelFontFor(skin)`, compares `JSON.stringify(record)`
minus `written_at` with a ref of the last write, and calls
`setWidgetState(json)` when different, catching and `console.warn`-ing a
rejection. `clear()` leaves `view.today` null, so the next write is a `none`
record; `clearWidgetState` exists for tests and symmetry only.

`App.tsx`: mount the hook once beside `useAppView`; hold `remaining` in state
set by `Session`'s new `onProgress` prop (called from a `useEffect` on the
count of cards without a verdict in `Session.tsx`, so it runs after the
answer is stored and rendered, off the verdict path); `remaining` is null
when the stored progress belongs to another day. URL handling:

```ts
useEffect(() => {
  const open = (url: string | null) => { if (url?.startsWith('skillstreak://today') && screenRef.current !== 'keepwhich') setScreen('today'); };
  Linking.getInitialURL().then(open, () => {});
  const sub = Linking.addEventListener('url', (e) => open(e.url));
  return () => sub.remove();
}, []);
```

`keepwhich` is never interrupted (003 FR-012 pauses sync while the learner
chooses). `today` then shows whatever `pickDayScreen` returns (spec FR-004).

### `apps/mobile/modules/skillstreak-widget/` (sets A, B; layout)

```text
modules/skillstreak-widget/
├── expo-module.config.json     platforms ["android"]; android.modules [com.skillstreak.widget.SkillstreakWidgetModule]
├── index.ts                    export { setWidgetState, clearWidgetState } from './src/SkillstreakWidgetModule'
├── src/SkillstreakWidgetModule.ts   requireOptionalNativeModule (from 'expo')<{ setWidgetState(json: string): Promise<void>; clearWidgetState(): Promise<void> }>('SkillstreakWidget'); null (iOS) → both functions resolve as no-ops
├── android/build.gradle        expo-module-gradle-plugin; buildscript classpath + apply 'org.jetbrains.kotlin.plugin.compose' (expo-modules-core:14-27 pattern); buildFeatures.compose; deps glance-appwidget:1.2.0, glance:1.2.0
├── android/src/main/AndroidManifest.xml     <receiver android:name=".SkillstreakWidgetReceiver" android:exported="false"> APPWIDGET_UPDATE + meta-data @xml/skillstreak_widget_info
├── android/src/main/java/com/skillstreak/widget/
│   ├── SkillstreakWidgetModule.kt   Name("SkillstreakWidget"); AsyncFunction("setWidgetState") Coroutine { json -> prefs.edit().putString("state_v1", json).commit(); SkillstreakWidget().updateAll(context) }; AsyncFunction("clearWidgetState")
│   ├── WidgetRecord.kt              parse(json): WidgetRecord? (org.json; null on any failure); placeholder(); isPending(now)
│   ├── Colors.kt                    CANVAS 0xFF040506, TEXT 0xFFE6E7EB, TEXT_MUTED 0xFF8A8F98, ACCENT 0xFF3DD68C
│   ├── SkillstreakWidget.kt         GlanceAppWidget: provideGlance reads prefs → provideContent { Column(background canvas, padding 12.dp, clickable actionStartActivity(Intent(ACTION_VIEW, Uri.parse("skillstreak://today")).setPackage(context.packageName))) { Text(title, textMuted, family) ; Text(line or pending_line, colour by state, family) ; streak_line? } }
│   └── SkillstreakWidgetReceiver.kt GlanceAppWidgetReceiver { glanceAppWidget = SkillstreakWidget() }
└── android/src/main/res/
    ├── xml/skillstreak_widget_info.xml   initialLayout @layout/glance_default_loading_layout; minWidth 110dp; minHeight 40dp; targetCellWidth 2; targetCellHeight 1; updatePeriodMillis 1800000; resizeMode horizontal; widgetCategory home_screen; description @string/skillstreak_widget_description
    └── values/strings.xml               skillstreak_widget_description "Today's session at a glance"
```

Font family: Glance `FontFamily.Monospace` for `mono`, the default for
`sans`; sizes 14 sp title, 18 sp line, 14 sp streak; `maxLines = 1`.

### `app.json` (set A)

```json
"scheme": "skillstreak"
```

The scheme serves the Android tap. It does not depend on 009 T010; the iOS
entitlement and plugin entry are post-launch.

### Copy and design data (set A)

Eight `widget.*` keys in both copy maps (data-model.md). `docs/design/states.md`
gains a "Widget" table (states `none`, `due`, `done`, `nothing`, `pending`,
and the placeholder) after the update-notice table; the 9 × 7 screen count
011 SC-009 checks is unchanged because the widget is not a screen.

### Tokens → native colours

The four hex values appear once, in `Colors.kt`.
`apps/mobile/test/widget-native.test.ts` reads it as text, extracts the
`0xFFRRGGBB` literals next to the names `canvas`, `text`, `textMuted`,
`accent`, and asserts equality with `tokens.color.*`; it also asserts the
placeholder strings in `WidgetRecord.kt` equal `terminal.json`'s
`widget.title` and `widget.none`, and that the module contains no networking
symbol (spec SC-006, SC-007).

### EAS, prebuild and 009

- **Profiles unchanged.** `production` and `preview` build the module on
  Android because prebuild runs in the cloud; the iOS build autolinks nothing
  for it.
- **Ordering.** If 008 lands before 009 T013's first production build, it
  rides that build; if after the launch build, 009 FR-006 applies: a minor
  bump (`1.1.0`) and a new build on both tracks, which the L + 45 refresh
  (009 T027) already schedules. No OTA can carry it.
- **`app.json` ownership.** 009 T010 rewrites `app.json` (name, slug, owner,
  bundle id, updates); 008 adds only `scheme`, in its own commit, on a clean
  `app.json`.
- **Dev loop.** `expo run:android` rebuilds the AVD dev build with the module;
  the `preview` APK includes the widget for a sideload smoke test.
- **Credentials.** None.

### Reduced motion and accessibility

No animation exists in the widget (spec FR-008). Text scales with the system;
one line each, tail-truncated.

## Verification

| SC / FR | How | Kind |
| --- | --- | --- |
| SC-001, FR-001, FR-005, FR-006, FR-011 | `packages/app/test/widget.test.ts`: the fixture in spec SC-001 under both copy maps; `next_day_at === nextLocalMidnight`; `streak_line` only for `streak ≥ 1`; throw on day mismatch | pure |
| SC-002, FR-002, FR-003, FR-013 (Android) | Maestro `apps/mobile/e2e/widget-state.yaml` on the AVD with the widget placed: fresh install → `assertVisible: "not started"` on the launcher; onboarding → `"12 due"` (or the session's count); 5 answers, Home → `"7 due"`; finish, Home → `"✔ exit 0"`; Profile → Plain, Home → `"Done for today"`; each with `timeout: 2000` | device |
| SC-003, FR-005 (Android) | AVD: done today, `adb shell` clock past midnight (the 001/004 emulator-clock method), poll `uiautomator dump` every minute up to 30 minutes for `"session ready"`; open the app; assert the new line within 2 s | device |
| SC-004, FR-004 (Android) | Maestro `widget-tap.yaml`: `stopApp`, tap the widget text on the launcher, assert `card` / `seal` / `nothing-due`; open Profile, Home, tap, assert again; fresh install (no tracks) → onboarding | device |
| SC-005, FR-012 | 20 answers on the AVD dev build with the hook mounted; `verdict_ms` median from `adb logcat -s ReactNativeJS` within 20 ms of 35.5 ms; `maestro test kill-mid-session.yaml` 20/20 | device |
| SC-006, FR-007, FR-009 | `apps/mobile/test/widget-native.test.ts` (text over the native files vs `tokens.json` and `terminal.json`); 011's `copy.test.ts` for the identical key sets | jest / vitest |
| SC-007, FR-010 | same test's networking-symbol scan; `pnpm --filter mobile test` with the 005 analytics mock unchanged; `grep -rn "uses-permission\|UsageDescription" apps/mobile/modules apps/mobile/targets` empty | jest / command |
| SC-008, FR-013, FR-014 | `apps/mobile/test/widget.test.tsx` with `requireOptionalNativeModule` mocked to null: both functions resolve, no warning; `npx expo prebuild --platform ios --no-install` then `grep -c SkillstreakWidget ios/*.xcodeproj/project.pbxproj` is 0; then remove the `ios/` output | jest / local |
| SC-009, FR-002 | `apps/mobile/test/widget.test.tsx`: `useWidgetSync` with the module mocked: mount → 1 call; `remaining` 12 → 11 → 10 → 3 calls; `markDone` → 1; skin → 1; re-render with no change → 0; fake timers advance 1 h → 0 | jest |
| US2 AS3 | covered by the foreground effect in `appView.ts:75-88` (existing 011 test) plus the SC-009 test's day-change case | jest |
| Widget states table | `docs/design/states.md` has the table; walked in the final check | walk |

## Ownership (sketch for tasks.md)

| Set | Files | Depends on |
| --- | --- | --- |
| **A. Record, hook, bridge JS, config, copy** | `packages/app/src/widget.ts`, `packages/app/src/index.ts`, `packages/app/test/widget.test.ts`, `docs/design/copy/*.json`, `docs/design/states.md`, `apps/mobile/src/widget.ts`, `apps/mobile/App.tsx`, `apps/mobile/src/screens/Session.tsx`, `apps/mobile/modules/skillstreak-widget/{expo-module.config.json,index.ts,src/**}`, `apps/mobile/app.json`, `apps/mobile/test/widget*.test.*` | none |
| **B. Android Glance** | `apps/mobile/modules/skillstreak-widget/android/**` | A's module scaffold (config and JS names) |
| **D. AVD e2e and final check** | `apps/mobile/e2e/widget-*.yaml`, measurement rows, tasks.md Final check | A, B |

## Project Structure

```text
specs/1-mvp/008-widget/
├── spec.md
├── research.md
├── data-model.md
├── plan.md
└── tasks.md

packages/app/src/widget.ts, test/widget.test.ts
apps/mobile/src/widget.ts
apps/mobile/App.tsx, src/screens/Session.tsx           # URL effect, hook, onProgress
apps/mobile/modules/skillstreak-widget/**                # bridge + Android widget (committed)
apps/mobile/app.json
apps/mobile/test/{widget,widget-native}.test.*
apps/mobile/e2e/{widget-state,widget-tap}.yaml
docs/design/copy/{terminal,plain}.json, docs/design/states.md
```

## Post-launch: iOS widget

Not built before the 2026-12-20 launch (spec "Post-launch: iOS widget").
When it is: `pnpm --filter mobile add -D @bacons/apple-targets@5.0.0`;
`apps/mobile/targets/widget/` with `expo-target.config.js` (`type: 'widget'`,
`bundleIdentifier: 'com.skillstreak.mobile.widget'`, `deploymentTarget:
'17.0'`, frameworks WidgetKit and SwiftUI), `WidgetRecord.swift` (Codable,
placeholder), `Tokens.swift` (the four hex literals), `Provider.swift` (App
Group suite, two entries, `.never`), `EntryView.swift` (three `Text`s,
`lineLimit(1)`, `minimumScaleFactor(0.8)`, `containerBackground`,
`widgetURL`), `SkillstreakWidget.swift` (kind `skillstreak.today`,
`systemSmall`); the module gains `apple` in its platforms plus
`ios/SkillstreakWidget.podspec` and `ios/SkillstreakWidgetModule.swift`
(writes `widget_state_v1` in the suite, then `reloadAllTimelines()`);
`app.json` gains `ios.entitlements["com.apple.security.application-groups"]
= ["group.com.skillstreak.mobile"]` and the `@bacons/apple-targets` plugin
entry; `widget-native.test.ts` extends to the Swift files. Verified by
`swiftc -typecheck -target arm64-apple-macos14.0`, an iOS prebuild
inspection, the next EAS iOS build and the owner's iPhone.

## Conflicts found

1. **`app.json` is owned by 009 T010 until it lands** (name, slug, owner,
   bundle id, updates). 008's fields are added after it; the App Group name
   depends on its bundle id.
2. **`Session.tsx` and `App.tsx` are 011's until T043 closes** (011 tasks.md
   ownership set C). 008's edits wait for 011 T043; 009 T014 (`Profile.tsx`)
   touches a different file.
3. **`docs/design/copy/*.json` are edited by 006** (door and work keys, 006
   T012 done). 008 appends its eight keys; no overlap.
4. **stage.md "SwiftUI with App Intents"**: no intent is used (spec Conflicts
   2). Recorded, not amended.
5. **004 has no tasks.md**, so "004's final task" cannot be numbered today.
   tasks.md names it as the final-check task of
   `specs/1-mvp/004-streak-push/tasks.md`, to be replaced by its id when that
   file exists.

## Decisions needing an ADR

None. Two choices had viable alternatives and were weighed:

- **Hand-written SwiftUI through `@bacons/apple-targets` rather than
  `expo-widgets`** (research.md 5). Reversible: the store contract is
  platform-neutral and the iOS renderer is one folder; the owner's constraint
  and `stage.md:30-31` already name SwiftUI. Not an ADR.
- **A local Expo module with Glance rather than `@bittingz/expo-widgets`**.
  Reversible for the same reason; fewer dependencies. Not an ADR.

Nothing here is hard to reverse once installs exist: the record key is
versioned, and a renderer swap is a new build with no data migration.

## Claims

| Claim | Status |
| --- | --- |
| `@bacons/apple-targets` 5.0.0, peer `expo >=52`, published 2026-07-17; target folder, App Group sync, `appExtensions` for EAS | Verified: research.md 1, 2026-09-30 |
| WidgetKit budget 40–70/day; foreground reloads exempt; `TimelineProvider`, `.never`, `widgetURL`, `containerBackground`, `UserDefaults(suiteName:)` | Verified: research.md 2, 2026-09-30 |
| Glance 1.2.0 (2026-08-26), min API 23; `updateAll`; receiver + provider XML; `actionStartActivity(Intent)`; 30-minute floor on `updatePeriodMillis` | Verified: research.md 3, 2026-09-30 |
| Local module layout, autolinking, Kotlin `Module` API; Kotlin 2.0.21 default, compileSdk 35; Compose plugin pattern in `expo-modules-core`; library manifest merge; `scheme` and `Linking` | Verified: research.md 4, 2026-09-30 |
| `MainActivity` is `android:launchMode="singleTask"` and exported, so a `VIEW` intent from the widget reaches the running instance as a `url` event rather than a second activity | Verified: `apps/mobile/android/app/src/main/AndroidManifest.xml:19` (generated 2026-09-28), 2026-09-30 |
| `expo-widgets` is iOS-only and runs a JavaScript bundle in the extension | Verified: research.md 5, 2026-09-30 |
| `swiftc -typecheck` against the macOS SDK type-checks the WidgetKit/SwiftUI API this plan uses | Verified: research.md 6, 2026-09-30 |
| `expo prebuild --platform ios --no-install` completes on this Mac without Xcode or CocoaPods | Verified: 2026-09-30, no widget target in the output (tasks.md T026) |
| `requireOptionalNativeModule` exists in the installed `expo-modules-core` (57.0.19) and returns null when the module is absent | Verified: `node_modules/expo-modules-core/src/requireNativeModule.ts:32`, 2026-09-30 |
| The module's `build.gradle` compiles Glance with the Compose plugin inside Expo SDK 57 | Verified: AVD debug dev build, 2026-09-30 (tasks.md T010) |
| `AsyncFunction("…") Coroutine { }` is available in SDK 57's Kotlin module API for the suspending `updateAll` | Verified: `node_modules/expo-modules-core/android/src/main/java/expo/modules/kotlin/functions/AsyncFunctionBuilder.kt:260-262`, compiled in T010, 2026-09-30 |
| React Native's `Linking` receives the scheme on Android without `expo-linking` | Verified: AVD, cold and warm widget taps land on today (tasks.md T012, T019), 2026-09-30 |
| System fonts; 30-minute Android staleness | Assumed (spec Assumptions) |
| The streak value and its meaning | Verified: 004 approved 2026-09-30; the widget passes `readStreak(db, day).days` from `App.tsx` (tasks.md T023) |
| 011 T037 after-value 35.5 ms is the SC-005 baseline | Verified: `specs/1-mvp/011-shared-layer/tasks.md` T037, 2026-09-30 |
| Maestro can assert and tap text on the launcher after `pressKey: Home` (it drives any foreground app) | Verified: `widget-state.yaml` and `widget-tap.yaml` assert and tap the widget's text on the launcher, 2026-09-30 (tasks.md T018, T019) |
| The AVD's launcher supports widgets and placement survives a cold boot (`-no-snapshot-load` keeps userdata) | Verified for widget support: Pixel launcher, placed by adb input without a window, 2026-09-30 (tasks.md T017); survival across a cold boot Assumed until the next cold boot |
