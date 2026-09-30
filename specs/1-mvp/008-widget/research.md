# Research: Home-Screen Widget

Questions the spec and plan depend on, answered from primary sources on
2026-09-30. **V** = verified (source given), **A** = assumed. Docs were read
with `npx ctx7@latest library <name> "<question>"` then
`npx ctx7@latest docs <id> "<question>"` (at most 3 commands per library),
package facts with `npm view <pkg> …`, Apple and Android pages with a fetch of
the page or its source; ids and URLs are given per row.

## 1. iOS extension target from an Expo project: `@bacons/apple-targets`

| Finding | Status |
| --- | --- |
| `@bacons/apple-targets` 5.0.0 is the current release (published 2026-07-17); peer `expo >=52`; depends on `@bacons/xcode 1.0.0-alpha.32`, `@expo/prebuild-config ~55.0.6` (a nested copy; the app's own prebuild-config is SDK 57's) | V: `npm view @bacons/apple-targets version peerDependencies dependencies time`, 2026-09-30 |
| A target is a folder `targets/<name>/` with `expo-target.config.js` (`type: "widget"`, `name`, optional `bundleIdentifier`, `deploymentTarget`, `frameworks`, `entitlements`) and Swift files beside it; `npx expo prebuild --clean` "links each extension from `targets/*/` as a separate Xcode target", "generates `.entitlements` files with App Groups synced", and "updates `extra.eas.build.experimental.ios.appExtensions` for EAS Build" | V: ctx7 `/evanbacon/expo-apple-targets` (`skills/apple-targets/entitlements/app-groups.md`), 2026-09-30 |
| App Groups: the main app declares `ios.entitlements["com.apple.security.application-groups"]` in app.json; "if entitlements are omitted, App Groups auto-sync from main app for widget/share/clip/bg-download" | V: same |
| EAS: "the plugin automatically exports each extension's bundle identifier and entitlements to the `extra.eas.build.experimental.ios.appExtensions` array … EAS reads this metadata and provisions the necessary certificates, provisioning profiles, and App Group identifiers without manual configuration" | V: same |
| Control widgets and App Intents shared between targets go in `targets/<name>/_shared/*.swift`; the README example is an iOS 18 `ControlWidget` with `OpenURLIntent` | V: same (`packages/apple-targets/README.md`). Not used: 008 has no intent (spec Non-goals) |
| Prebuild's iOS step needs no Xcode; with `--no-install` it skips CocoaPods, so the generated `project.pbxproj` and entitlements can be inspected on this Mac | A: `expo prebuild --platform ios --no-install` is a documented flag; that it completes here with no Xcode and no `pod` is checked by the first C-lane task (spec SC-008) |
| The generated target compiles in EAS with the Swift files written here | A: until the first cloud build (user-owned through 009 T013); mitigated by the local type-check in section 6 |

## 2. WidgetKit: refresh budget and the app-side API

Apple, "Keeping a widget up to date"
(`developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date`,
read through its documentation JSON because the HTML page renders client-side).

| Finding | Status |
| --- | --- |
| "For a widget the user frequently views, a daily budget typically includes from 40 to 70 refreshes. This rate roughly translates to widget reloads every 15 to 60 minutes, but it's common for these intervals to vary due to the many factors involved." | V: fetched 2026-09-30 |
| Reloads do not count against the budget when, among others, "The widget's containing app is in the foreground." and "The widget performs an app intent, such as when the user taps a button or toggles a switch." | V: same. Every 008 write happens while the app is in the foreground (spec FR-002) |
| Whether `WidgetCenter.reloadAllTimelines()` requests are themselves budgeted is not stated on that page | V (absence): same. The plan treats app reloads as subject to the budget when the app is backgrounded and relies on the foreground exemption |
| `TimelineProvider` has `placeholder(in:)`, `getSnapshot(in:completion:)`, `getTimeline(in:completion:)`; `Timeline(entries:policy:)` with `.never`; `widgetURL(_:)` applies to the whole widget (one per widget) and works on every family, `Link` gives a sub-area; `containerBackground(_:for: .widget)` on the entry view; reading the App Group through `UserDefaults(suiteName:)` inside `getTimeline` | V: ctx7 `/pawello2222/widgetexamples` (`AnalogClockWidget`, `InteractiveWidget`, `DeepLinkWidget`, `shared-extensions.md`), 2026-09-30 |
| A `.never` policy plus a second entry dated at the next local midnight gives the FR-005 rollover with no periodic reload | Design decision from the two rows above |

## 3. Android: Glance and the app-widget contract

| Finding | Status |
| --- | --- |
| Latest stable `androidx.glance:glance-appwidget:1.2.0` (2026-08-26); `1.3.0-alpha02` (2026-07-01); minimum API 23 since 1.2.0-beta01; compileSdk 35; Compose must be enabled on the module (`buildFeatures.compose = true`) | V: `developer.android.com/jetpack/androidx/releases/glance`, fetched 2026-09-30 |
| `GlanceAppWidget.provideGlance(context, id)` loads data ("use `withContext` for long-running operations") and calls `provideContent { … }`; `MyAppWidget().updateAll(context)` "updates all placed instances"; `update(context, glanceId)` one instance; the receiver is `class X : GlanceAppWidgetReceiver() { override val glanceAppWidget = MyAppWidget() }` | V: ctx7 `/websites/developer_android_develop_ui_compose_glance` (`glance-app-widget`, `create-app-widget`, `configuration`), 2026-09-30 |
| Manifest: `<receiver android:name=… android:exported="false">` with the `APPWIDGET_UPDATE` intent filter and `<meta-data android:name="android.appwidget.provider" android:resource="@xml/…"/>`; the provider XML takes `initialLayout="@layout/glance_default_loading_layout"`, `minWidth`, `minHeight`, `targetCellWidth`, `targetCellHeight`, `updatePeriodMillis`, `resizeMode`, `widgetCategory`, `description`, `previewLayout` | V: same (`create-app-widget`), 2026-09-30 |
| `actionStartActivity(intent: Intent, parameters: ActionParameters = …)` exists beside the `ComponentName`, `Class` and reified overloads | V: ctx7 `/git_android_googlesource_com/platform_frameworks_support` (`glance-appwidget/api/current.txt`), 2026-09-30 |
| "Updates requested with `updatePeriodMillis` will not be delivered more than once every 30 minutes." `initialLayout` "should be displayed until the RemoteViews for the AppWidget is available." | V: AOSP `core/java/android/appwidget/AppWidgetProviderInfo.java` javadoc (aosp-mirror on GitHub, `main`), fetched 2026-09-30 |
| Glance's own docs example enables Compose with `composeOptions.kotlinCompilerExtensionVersion` (Kotlin 1.x style); with Kotlin 2.x the Compose compiler is the Gradle plugin `org.jetbrains.kotlin.plugin.compose` | V for the 1.x example: same ctx7 source (`setup`); the 2.x plugin route is what `expo-modules-core` itself does (section 4) |
| Reading `SharedPreferences` in `provideGlance` (rather than `PreferencesGlanceStateDefinition`) keeps one store for the app's write and the widget's read | Design decision; `provideGlance` may load arbitrary data (row 2) |

## 4. Expo SDK 57: local module, Gradle, manifest merge, deep link

| Finding | Status |
| --- | --- |
| A local module is scaffolded with `pnpm create expo-module --local` into `modules/<name>/` (`android/`, `ios/`, `src/`, `expo-module.config.json`); native classes are listed under `ios.modules` and `android.modules`; it is autolinked; it needs a development build (`expo run:android` or EAS) | V: ctx7 `/websites/expo_dev` (`modules/get-started`, `more/create-expo-module`, `modules/existing-library`, `modules/module-api`), 2026-09-30 |
| Kotlin module shape: `class M : Module() { override fun definition() = ModuleDefinition { Name("…"); Function("…") { … } } }` | V: same (`modules/module-api`) |
| Expo SDK 57's root Gradle plugin sets `kotlinVersion` from the version catalog with default `2.0.21`, `compileSdkVersion` default 35, `targetSdkVersion` default 35 | V: `node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-autolinking-plugin/src/main/kotlin/expo/modules/plugin/ExpoRootProjectPlugin.kt:54-59`, 2026-09-30 |
| `expo-modules-core`'s own `build.gradle` adds `classpath("org.jetbrains.kotlin.plugin.compose:org.jetbrains.kotlin.plugin.compose.gradle.plugin:${kotlinVersion}")` and `apply plugin: 'org.jetbrains.kotlin.plugin.compose'` when a linked module's `expo-module.config.json` lists `coreFeatures: ["compose"]` | V: `node_modules/expo-modules-core/android/build.gradle:5-27`; `node_modules/expo-modules-autolinking/src/types.ts:58-61`, `src/ExpoModuleConfig.ts:195-196`, 2026-09-30. The widget module copies the same two lines into its own `build.gradle` |
| The generated `apps/mobile/android/` (gitignored) applies `expo-root-project`, `expo-autolinking-settings`, `useExpoModules()` and `useExpoVersionCatalog()`; `MainActivity.kt` lives at `android/app/src/main/java/com/skillstreak/mobile/` | V: `apps/mobile/android/{build,settings}.gradle`, `ls android/app/src/main/java/com/skillstreak/mobile/`, 2026-09-30 |
| Manifest merge: "There are three basic types of manifest files that may be merged into each other … 1. Manifest file for your build variant 2. Main manifest file for the app module 3. Manifest file from an included library"; "a library manifest is merged into the main manifest" | V: `developer.android.com/build/manage-manifests`, fetched 2026-09-30. So the receiver declared in the module's manifest reaches the app without a config plugin |
| `scheme` in app.json declares the URL scheme; the app receives URLs with `Linking.addEventListener('url', …)` (and `getInitialURL` for a cold start) | V: ctx7 `/websites/expo_dev` (`router/installation` for `scheme`; `brownfield/lifecycle-listeners` for the listener), 2026-09-30. The example imports `expo-linking`; React Native's `Linking` has the same two calls and is already available, so no dependency is added (A until SC-004 on the AVD) |
| `ios.entitlements` in app.json carries `com.apple.security.application-groups` | V: section 1 (`app-groups.md` example) |
| SDK 57 bundled versions: `expo-widgets ~57.0.21`, `@expo/ui ~57.0.20`, `expo-modules-core ~57.0.19`, `expo-linking ~57.0.11` | V: `unpkg.com/expo@57.0.25/bundledNativeModules.json`, fetched 2026-09-30 |

## 5. Alternative considered: Expo's own `expo-widgets`

| Finding | Status |
| --- | --- |
| `expo-widgets` is a first-party package ("Widgets.", repo `expo/expo`, homepage `docs.expo.dev/versions/latest/sdk/widgets/`); SDK 57 line `57.0.20`–`57.0.22`; depends on `@expo/ui ~57.0.21` | V: `npm view expo-widgets description homepage repository.url dependencies`, `npm view expo-widgets@57 version`, 2026-09-30 |
| Platform badge: **iOS** only | V: `docs.expo.dev/versions/v57.0.0/sdk/widgets/`, fetched 2026-09-30 |
| "Code inside a `'widget'`-marked component runs in an isolated runtime and can only use `@expo/ui/swift-ui` components, with no React hooks, app state, or asynchronous work." The bundler emits a separate JavaScript bundle that executes inside the widget extension | V: same |
| API: `updateSnapshot(props)`, `updateTimeline(entries)`, `getTimeline()`, `reload()`; plugin options `bundleIdentifier` (default `<app>.ExpoWidgetsTarget`), `groupIdentifier` (default `group.<app bundle identifier>`), `widgets[]` with `supportedFamilies`; interactive `Button`s on iOS 17+ | V: same |
| No home-screen tap-to-open URL is documented for widgets (only Live Activities take a URL) | V (absence): same |
| Rejected for 008: iOS-only (Android Glance is still hand-written), a JavaScript runtime inside the extension is not the "native SwiftUI" the stage and the owner named, and the store contract would differ per platform. Its one advantage, type-checking the widget layout with `tsc`, is matched by section 6 | Decision |

Other packages seen and not chosen: `@bittingz/expo-widgets` 3.0.2 (community,
both platforms, its own module and plugin; adds a dependency for what a local
module does in two files), `react-native-android-widget` 0.22.1 (renders from
JS, not Glance), `react-native-widgetkit` 1.0.9 (App Group helpers only).
Versions from `npm view`, 2026-09-30.

## 6. Checking iOS code on a Mac with no Xcode

| Finding | Status |
| --- | --- |
| `xcode-select -p` is `/Library/Developer/CommandLineTools`; `xcrun --find swiftc` is `/Library/Developer/CommandLineTools/usr/bin/swiftc`, Swift 6.4; the SDK is `/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk`, which contains `WidgetKit.framework`, `SwiftUI.framework` and `AppIntents.framework`; `which pod` finds nothing | V: run 2026-09-30 |
| A probe file with `import SwiftUI`, `import WidgetKit`, a `View` using `.font(.system(.body, design: .monospaced))`, `.containerBackground(Color.black, for: .widget)`, `.widgetURL(URL(string:))`, a `TimelineProvider` with `placeholder`/`getSnapshot`/`getTimeline` returning `Timeline(entries:policy: .never)`, a `TimelineEntry`, and `UserDefaults(suiteName:)` type-checks: `swiftc -typecheck -target arm64-apple-macos14.0 probe.swift` exits 0 | V: run 2026-09-30 |
| Limits: the check uses the macOS SDK, so iOS-only symbols (UIKit, `.systemSmall` availability differences, iOS-only modifiers) are not caught, and nothing is linked or run. The widget's Swift therefore imports only `SwiftUI`, `WidgetKit` and `Foundation` and is written to compile for both `macos14` and `ios17` (guarded by `#if os(iOS)` only where unavoidable) | Design rule for the C lane |
| Prebuild output can be inspected without Xcode: `ios/*.xcodeproj/project.pbxproj` is text, entitlements are plists | A: depends on section 1's `--no-install` row |

## 7. Verdict latency baseline for SC-005

| Finding | Status |
| --- | --- |
| 011 T037 measured `verdict_ms` on the AVD dev build after the shared-layer migration: median 35.5 ms over the first 20 answers, 34.0 ms over 24 | V: `specs/1-mvp/011-shared-layer/tasks.md` T037, 2026-09-30 |
