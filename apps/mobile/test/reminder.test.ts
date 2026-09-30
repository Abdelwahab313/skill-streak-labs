// reminder.ts with expo-notifications and expo-task-manager mocked; db mockKv and mockSessions in memory.
const mockKv = new Map<string, string>();
const mockSessions = new Map<string, { localDay: string; cardIds: string[]; createdAt: number; doneAt: number | null }>();

jest.mock('../src/db', () => ({
  getKv: (k: string) => mockKv.get(k) ?? null,
  setKv: (k: string, v: string) => mockKv.set(k, v),
  getSession: (d: string) => mockSessions.get(d) ?? null,
}));

jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  AndroidImportance: { DEFAULT: 3 },
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[t]' })),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  registerTaskAsync: jest.fn(async () => null),
}));

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { assertReminder, cancelAllReminders, DAY_DONE_TASK, onReminderOpened, reminderPermission, registerPush, requestReminderPermission } from '../src/reminder';

const N = Notifications as jest.Mocked<typeof Notifications>;
// Defined once at import; captured before beforeEach clears the mock's calls.
const [taskName, dayDoneTask] = (TaskManager.defineTask as jest.Mock).mock.calls[0] as [string, (body: unknown) => Promise<void>];
const BERLIN = 'Europe/Berlin';
const noon = new Date('2026-12-10T11:00:00Z');
const scheduled = () => N.scheduleNotificationAsync.mock.calls.map(([req]) => (req.trigger as { date: Date }).date.toISOString());

beforeEach(() => {
  mockKv.clear();
  mockSessions.clear();
  jest.clearAllMocks();
  N.getPermissionsAsync.mockResolvedValue({ granted: true, status: 'granted', canAskAgain: true } as never);
});

describe('assertReminder (004 FR-005, FR-006, FR-013)', () => {
  it('schedules 14 one-shot reminders from today at 19:00 local, with no streak or card in the text', async () => {
    await assertReminder(noon, BERLIN);
    expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(scheduled()).toHaveLength(14);
    expect(scheduled()[0]).toBe('2026-12-10T18:00:00.000Z');
    const req = N.scheduleNotificationAsync.mock.calls[0]![0];
    expect(req.content).toEqual({ title: 'session waiting', body: "today's cards are due", data: { kind: 'reminder' } });
    expect(req.trigger).toMatchObject({ type: 'date', channelId: 'reminder' });
    expect(mockKv.get('reminder_for')).toBe('2026-12-10@Europe/Berlin@1140');
  });

  it('does nothing when the plan has not changed', async () => {
    await assertReminder(noon, BERLIN);
    jest.clearAllMocks();
    await assertReminder(new Date(noon.getTime() + 60_000), BERLIN);
    expect(N.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('drops today once today is done here or on another install, and uses the Plain words in the Plain skin', async () => {
    await assertReminder(noon, BERLIN);
    mockSessions.set('2026-12-10', { localDay: '2026-12-10', cardIds: ['a'], createdAt: 1, doneAt: 2 });
    mockKv.set('skin', 'plain');
    jest.clearAllMocks();
    await assertReminder(noon, BERLIN);
    expect(scheduled()[0]).toBe('2026-12-11T18:00:00.000Z');
    expect(N.scheduleNotificationAsync.mock.calls[0]![0].content.title).toBe("Time for today's review");

    mockSessions.clear();
    mockKv.set('reminder_for', 'x');
    mockKv.set('day_done_remote', '2026-12-10');
    jest.clearAllMocks();
    await assertReminder(noon, BERLIN);
    expect(scheduled()[0]).toBe('2026-12-11T18:00:00.000Z');
  });

  it('drops today when the last sync says another install finished today, keeps it when that was yesterday (FR-006, FR-009 fallback)', async () => {
    const streak = (last: string) => JSON.stringify({ days: 3, freezes: 0, longest: 3, last_done_day: last, extended_today: true, restarts: 0 });
    mockKv.set('streak_server', streak('2026-12-10'));
    await assertReminder(noon, BERLIN);
    expect(scheduled()).toHaveLength(13);
    expect(scheduled()[0]).toBe('2026-12-11T18:00:00.000Z');

    mockKv.set('streak_server', streak('2026-12-09'));
    jest.clearAllMocks();
    await assertReminder(noon, BERLIN);
    expect(scheduled()).toHaveLength(14);
    expect(scheduled()[0]).toBe('2026-12-10T18:00:00.000Z');
  });

  it('moves the set when the zone changes', async () => {
    await assertReminder(noon, BERLIN);
    jest.clearAllMocks();
    await assertReminder(noon, 'America/New_York');
    expect(scheduled()[0]).toBe('2026-12-11T00:00:00.000Z');
  });

  it('cancels everything and schedules nothing when off or not granted', async () => {
    await assertReminder(noon, BERLIN);
    mockKv.set('reminder_on', '0');
    jest.clearAllMocks();
    await assertReminder(noon, BERLIN);
    expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(mockKv.get('reminder_for')).toBe('none');

    mockKv.set('reminder_on', '1');
    N.getPermissionsAsync.mockResolvedValue({ granted: false, status: 'denied', canAskAgain: false } as never);
    jest.clearAllMocks();
    await assertReminder(noon, BERLIN);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('never throws when the module fails', async () => {
    N.cancelAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error('boom'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(assertReminder(noon, BERLIN)).resolves.toBeUndefined();
    expect(mockKv.get('reminder_for')).toBeUndefined();
    warn.mockRestore();
  });
});

describe('permission and push (004 FR-008, FR-012)', () => {
  it('reads granted, denied and undetermined', async () => {
    expect(await reminderPermission()).toBe('granted');
    N.getPermissionsAsync.mockResolvedValue({ granted: false, status: 'denied', canAskAgain: false } as never);
    expect(await reminderPermission()).toBe('denied');
    N.getPermissionsAsync.mockResolvedValue({ granted: false, status: 'undetermined', canAskAgain: true } as never);
    expect(await reminderPermission()).toBe('undetermined');
  });

  it('creates the reminder channel before asking on Android', async () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    expect(await requestReminderPermission()).toBe('granted');
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('reminder', expect.objectContaining({ importance: 3 }));
    expect(N.setNotificationChannelAsync.mock.invocationCallOrder[0]!).toBeLessThan(N.requestPermissionsAsync.mock.invocationCallOrder[0]!);
  });

  it('registers no push token without an EAS project id', async () => {
    await registerPush();
    expect(N.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(mockKv.get('push_token')).toBeUndefined();
  });

  it('the day_done task marks the day and re-asserts without today', async () => {
    expect(taskName).toBe(DAY_DONE_TASK);
    await dayDoneTask({ data: { data: { kind: 'day_done', local_day: '2026-12-10' } }, error: null });
    expect(mockKv.get('day_done_remote')).toBe('2026-12-10');
  });

  it('cancelAllReminders clears the schedule', async () => {
    await cancelAllReminders();
    expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(mockKv.get('reminder_for')).toBe('none');
  });
});

describe('reminder channel and tap (004 SC-003)', () => {
  it('creates the reminder channel before scheduling when the permission was never requested here', async () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    try {
      await assertReminder(new Date('2026-12-11T11:00:00Z'), BERLIN);
      expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('reminder', expect.objectContaining({ name: 'Daily reminder' }));
      expect(N.setNotificationChannelAsync.mock.invocationCallOrder[0]!).toBeLessThan(N.scheduleNotificationAsync.mock.invocationCallOrder[0]!);
    } finally {
      Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
    }
  });

  it('opens today on a reminder tap, cold or warm, and ignores other notifications', async () => {
    const open = jest.fn();
    const reminder = { notification: { request: { content: { data: { kind: 'reminder' } } } } };
    N.getLastNotificationResponseAsync.mockResolvedValueOnce(reminder as never);
    const off = onReminderOpened(open);
    await new Promise((r) => setTimeout(r, 0));
    expect(open).toHaveBeenCalledTimes(1);
    const listener = N.addNotificationResponseReceivedListener.mock.calls[0]![0];
    listener(reminder as never);
    listener({ notification: { request: { content: { data: { kind: 'day_done' } } } } } as never);
    expect(open).toHaveBeenCalledTimes(2);
    off();
  });
});
