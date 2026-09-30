// The daily reminder on the device (004 plan.md "Device reminder"): the only import of
// expo-notifications and expo-task-manager. The decision is `planReminders` in the app package.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { copyFor, planReminders, readReminder, readSkin, serverStreak, type Permission } from 'app';
import { localDay } from 'core';
import app from '../app.json';
import { clock } from './clock';
import * as db from './db';

export const DAY_DONE_TASK = 'day_done';
const CHANNEL = 'reminder';

export async function reminderPermission(): Promise<Permission> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted || (p.ios != null && p.ios.status === Notifications.IosAuthorizationStatus.PROVISIONAL)) return 'granted';
  return p.status === 'denied' || !p.canAskAgain ? 'denied' : 'undetermined';
}

// Android posts to a channel that must exist; a permission granted without the request below
// (Android 12 and older, or granted earlier) would otherwise leave the reminder on Expo's fallback.
async function ensureChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Daily reminder', importance: Notifications.AndroidImportance.DEFAULT });
  }
}

/** From the profile row only, never at first launch or in onboarding (FR-008). */
export async function requestReminderPermission(): Promise<Permission> {
  await ensureChannel();
  await Notifications.requestPermissionsAsync();
  return reminderPermission();
}

let queue: Promise<void> = Promise.resolve();

/**
 * Makes the scheduled set match the plan for `now` in `zone`: on every foreground, after a
 * session is done, after the setting changes and after every sync. Serialised; never throws.
 */
export function assertReminder(now: Date, zone: string): Promise<void> {
  queue = queue.then(() => assertNow(now, zone)).catch((e) => console.warn('reminder', e));
  return queue;
}

async function assertNow(now: Date, zone: string): Promise<void> {
  const today = localDay(now, zone);
  const session = db.getSession(today);
  const plan = planReminders({
    ...readReminder(db),
    permission: await reminderPermission(),
    today,
    // Done here, on another install through the silent push (FR-009), or through the last sync (FR-006).
    todayDone: session?.doneAt != null || db.getKv('day_done_remote') === today || serverStreak(db)?.last_done_day === today,
    todayEmpty: session !== null && session.cardIds.length === 0,
    now,
    timeZone: zone,
  });
  if (plan.key === db.getKv('reminder_for')) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (plan.at.length > 0) await ensureChannel();
  const copy = copyFor(readSkin(db));
  for (const date of plan.at) {
    await Notifications.scheduleNotificationAsync({
      content: { title: copy['reminder.title'], body: copy['reminder.body'], data: { kind: 'reminder' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  }
  db.setKv('reminder_for', plan.key);
}

/** 004 SC-003: a tap on the reminder opens today's screen, from a cold start or the background. */
export function onReminderOpened(open: () => void): () => void {
  const isReminder = (r: Notifications.NotificationResponse | null) => r?.notification.request.content.data?.kind === 'reminder';
  Notifications.getLastNotificationResponseAsync().then((r) => isReminder(r) && open(), () => {});
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    if (isReminder(r)) open();
  });
  return () => sub.remove();
}

/** After account deletion (FR-014): nothing stays scheduled. */
export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  db.setKv('reminder_for', 'none');
}

let pushRegistered = false;

/** Stores the Expo push token for the next install sync. Needs the EAS project id (009 T010); never throws. */
export async function registerPush(): Promise<void> {
  const projectId = (app.expo as { extra?: { eas?: { projectId?: string } } }).extra?.eas?.projectId;
  if (!projectId || pushRegistered) return;
  try {
    if ((await reminderPermission()) !== 'granted') return;
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    db.setKv('push_token', token.data);
    Notifications.addPushTokenListener(() => {
      Notifications.getExpoPushTokenAsync({ projectId }).then((t) => db.setKv('push_token', t.data), () => {});
    });
    await Notifications.registerTaskAsync(DAY_DONE_TASK);
    pushRegistered = true;
  } catch (e) {
    console.warn('push register', e);
  }
}

/** The local day of a `day_done` silent push, from whichever shape the platform delivers. */
function dayDoneOf(payload: unknown): string | null {
  const p = payload as Record<string, any> | null;
  for (const candidate of [p?.data?.data, p?.data?.body, p?.data, p?.request?.content?.data, p?.request?.trigger?.payload]) {
    let c = candidate;
    if (typeof c === 'string') {
      try {
        c = JSON.parse(c);
      } catch {
        continue;
      }
    }
    if (c && c.kind === 'day_done' && typeof c.local_day === 'string') return c.local_day;
  }
  return null;
}

function onDayDone(payload: unknown): Promise<void> {
  const day = dayDoneOf(payload);
  if (!day) return Promise.resolve();
  db.setKv('day_done_remote', day);
  return assertReminder(clock.now(), clock.timeZone());
}

// FR-009: a data-only push that another install finished today, in the background or foreground.
TaskManager.defineTask(DAY_DONE_TASK, ({ data, error }) => (error ? Promise.resolve() : onDayDone({ data })));
Notifications.addNotificationReceivedListener((n) => {
  onDayDone(n);
});
