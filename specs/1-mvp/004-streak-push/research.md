# Research: Streak and Push

Questions the plan depends on, answered from primary sources on 2026-09-29.
**V** = verified (source given), **A** = assumed. Docs were read with
`npx ctx7@latest docs <id> "<question>"`; ids are given per row.

## 1. Local reminder on the device (`expo-notifications`)

| Finding | Status |
| --- | --- |
| `scheduleNotificationAsync` with `trigger.type = DAILY` (`hour`, `minute`) delivers once a day "when the specified hour and minute match the current time", on Android and iOS | V: `/websites/expo_dev_versions_sdk_notifications`, `DailyTriggerInput` |
| `cancelScheduledNotificationAsync(identifier)`, `getAllScheduledNotificationsAsync()` exist | V: same |
| Permission: `getPermissionsAsync` / `requestPermissionsAsync`; iOS granularity is in `ios.status` (`NOT_DETERMINED`, `AUTHORIZED`, `DENIED`, `PROVISIONAL`, `EPHEMERAL`) | V: same, "Interpret the iOS permissions response" |
| Android 13+ shows a mandatory opt-in prompt; at least one channel must exist before requesting; the library adds `RECEIVE_BOOT_COMPLETED` so schedules survive a restart; Android 12+ exact timing needs `SCHEDULE_EXACT_ALARM` in the manifest | V: same, "Permissions > Android" |
| Config plugin options: `icon`, `color`, `defaultChannel`, `sounds`, `enableBackgroundRemoteNotifications` (adds `remote-notification` to iOS `UIBackgroundModes`) | V: same, "Configure expo-notifications in app.json" |
| Local notifications work in Expo Go; remote push on Android does not since SDK 53 (dev build needed). This app already uses a dev build since 003 | V: same, "Limitations" |
| Whether a DAILY trigger keeps its wall-clock time after the device changes zone | A: not stated in what was read. The plan re-asserts the schedule on every foreground (spec FR-005), so it does not depend on the answer |
| Minute-level timing is good enough: the reminder is "around 19:00", not an alarm, so `SCHEDULE_EXACT_ALARM` is **not** requested | Decision; avoids an Android 14 special-access permission |

## 2. Silent cancel from the server to a backgrounded app

| Finding | Status |
| --- | --- |
| `registerTaskAsync(taskName)` with `expo-task-manager` runs a task when a notification arrives in the foreground, background or terminated state; the push must contain only a `data` key and, on iOS, `_contentAvailable: true` | V: same source, "Headless (Background) notifications", `registerTaskAsync` |
| iOS needs `remote-notification` in `UIBackgroundModes`: `enableBackgroundRemoteNotifications: true` in the plugin | V: same, "Background notification configuration" |
| "Operating systems may restrict task execution based on device power states like Doze mode or excessive notification frequency" | V: same. So the cancel is best-effort and the next sync is the fallback (spec FR-009) |
| Expo's service sends FCM messages without a `notification` field (data-only) | V: `/expo/expo`, `RemoteNotificationContent.kt` |

## 3. Push provider options (ADR candidate, plan.md "Decisions needing an ADR")

| Finding | Status |
| --- | --- |
| Expo Push Service is free; `POST https://exp.host/--/api/v2/push/send`, then receipts at `/getReceipts`; 600 notifications/s per project | V: `/expo/expo` `using-push-notifications-services.mdx`, `sending-notifications.mdx`, `faq.mdx` |
| Receipt errors: `DeviceNotRegistered` (stop sending to that token), `MessageTooBig` (4096 bytes), `MessageRateExceeded`, `InvalidCredentials`, `MismatchSenderId` | V: `sending-notifications.mdx` |
| Optional enhanced security: `Authorization: Bearer <access token>` required once enabled in the EAS dashboard | V: same |
| Expo push tokens come from `getExpoPushTokenAsync({ projectId })`, an EAS project id; `addPushTokenListener` handles rotation | V: `/websites/expo_dev_versions_sdk_notifications`, `push-notifications-setup.mdx` |
| Credentials must be uploaded to Expo even without EAS Build: FCM V1 service-account JSON (Android) and an APNs key (iOS), via `eas credentials` | V: `push-notifications-setup.mdx` ("Credentials for non-EAS builds"), `fcm-credentials.mdx`, `app-credentials.mdx` |
| Direct FCM v1 from Go: `firebase.google.com/go/v4/messaging` `client.Send` with `Token`, `Android.Priority: "high"`, `APNS` payload; needs the same Firebase service account; iOS through FCM needs the APNs key in the Firebase project | V: `/firebase/firebase-admin-go` `messaging-payload.md` (API); the iOS-through-FCM requirement is A |
| Direct APNs from Go without Firebase: a JWT-signed HTTP/2 client (`sideshow/apns2` or hand-rolled) plus the `.p8` key | A: not read; listed for completeness |

## 4. Always-on host for the API (ADR candidate; 003 T005 is still open)

The spec's reminder design needs no server scheduler: the API process is the
only always-on process, and it is already required for sync. The host choice
is therefore 003 T005, restated here with prices read today.

| Finding | Status |
| --- | --- |
| Fly.io Machines: `shared-cpu-1x` 256 MB $1.94/month, 512 MB $3.19, 1 GB $5.70; regions include Amsterdam (`ams`), Frankfurt (`fra`), Paris (`cdg`); `auto_stop_machines`/`auto_start_machines` with `min_machines_running = 1` keeps one running | V: `/websites/fly_io` `about/pricing`, `apps/autostop-autostart` |
| Railway: Hobby $5/month including $5 usage credit (the fee is always paid); $20 per vCPU-month and $10 per GB-month metered per minute; EU region `europe-west4`; serverless sleeping applies to functions | V: `/railwayapp/docs` `pricing/plans.md`, `compare-to-northflank.md`, `multi-region-api-failover.md` |
| Render: web services, background workers and cron jobs as `render.yaml` types; a free web service spins down when idle | V for the service types (`/websites/render` `llms-full.txt`); the spin-down rule and Starter price are A (not in what was read) |
| Supabase Free pauses inactive projects; ADR-0006 already says move to Pro before the first beta tester | V: `docs/adr/0006-supabase-postgres-and-auth.md` |

## 5. What the device already knows

| Finding | Status |
| --- | --- |
| A `session` row exists for every local day the app was opened, including a day with nothing due (`card_ids = '[]'`), because `loadDay` saves whatever `buildSession` returns | V: `apps/mobile/App.tsx:63-68`, `db.ts:186-194` |
| So the device can tell a nothing-due day (row, empty `card_ids`) from a missed day (no row, or cards and no `done_at`) with no network | V: same |
| The server cannot tell them apart for an install that never signs in: `install_day_done` holds done days only (005 FR-001) | V: `api/db/migrations/00003_instrumentation.sql` |
| The current zone is in `kv.tz` after every foreground | V: `apps/mobile/src/sync.ts` `noteTimeZone` |

**Decision:** the app also reports nothing-due days to the server as a
separate list (`empty_days`) on the 005 install route, into a separate table,
so 005's metrics and tables are untouched and the server streak can skip
those days exactly as the device does.
