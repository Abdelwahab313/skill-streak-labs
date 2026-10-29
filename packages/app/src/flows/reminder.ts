// The daily reminder's decision (004 FR-005, FR-006, FR-013), shared and pure. The client
// schedules the returned instants as one-shot notifications; a DAILY trigger cannot skip a done day.
import { DAY_START_HOUR } from 'core';
import type { StoragePort } from '../ports';

export const REMINDER_DAYS = 14;
export const DEFAULT_REMINDER_MINUTE = 1140;

export type Permission = 'granted' | 'denied' | 'undetermined';

export interface ReminderSetting {
  on: boolean;
  /** Minute of the local day, 0..1439. */
  minute: number;
}

export interface ReminderInput extends ReminderSetting {
  permission: Permission;
  today: string;
  /** Done on this install, or reported done by another install's silent push. */
  todayDone: boolean;
  todayEmpty: boolean;
  now: Date;
  timeZone: string;
}

export interface ReminderPlan {
  /** Changes whenever the set changes: first day, zone and minute; `none` for no reminders. */
  key: string;
  at: Date[];
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** `timeZone`'s offset from UTC at `ms`, in ms. */
function offsetAt(ms: number, timeZone: string): number {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formatters.set(timeZone, f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!) - Math.floor(ms / 1000) * 1000;
}

/** The instant whose wall-clock time in `timeZone` is `day` at `minute`. */
export function wallClock(day: string, minute: number, timeZone: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  const local = Date.UTC(y!, m! - 1, d!, Math.floor(minute / 60), minute % 60);
  let t = local - offsetAt(local, timeZone);
  t = local - offsetAt(t, timeZone);
  return new Date(t);
}

export function planReminders(i: ReminderInput): ReminderPlan {
  if (!i.on || i.permission !== 'granted') return { key: 'none', at: [] };
  // A minute before the day turns falls on the next calendar date of its learner day.
  const dateShift = i.minute < DAY_START_HOUR * 60 ? 1 : 0;
  const reminderAt = (day: string) => wallClock(addDays(day, dateShift), i.minute, i.timeZone);
  const todayAt = reminderAt(i.today);
  const skipToday = i.todayDone || i.todayEmpty || todayAt.getTime() <= i.now.getTime();
  const first = skipToday ? 1 : 0;
  const at: Date[] = [];
  for (let n = first; n < REMINDER_DAYS; n++) at.push(reminderAt(addDays(i.today, n)));
  return { key: `${addDays(i.today, first)}@${i.timeZone}@${i.minute}`, at };
}

export function readReminder(storage: Pick<StoragePort, 'getKv'>): ReminderSetting {
  const minute = Number(storage.getKv('reminder_minute') ?? DEFAULT_REMINDER_MINUTE);
  return { on: storage.getKv('reminder_on') !== '0', minute: Number.isInteger(minute) && minute >= 0 && minute < 1440 ? minute : DEFAULT_REMINDER_MINUTE };
}

/** A change from the profile row; the next sync sends it (004 FR-012). */
export function saveReminder(storage: Pick<StoragePort, 'setKv'>, setting: ReminderSetting): void {
  storage.setKv('reminder_on', setting.on ? '1' : '0');
  storage.setKv('reminder_minute', String(setting.minute));
  storage.setKv('reminder_dirty', '1');
}
