import type { DayRecord } from 'core';

const DAY_MS = 86_400_000;
const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;
const dayString = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

/**
 * The days a freeze covered between the previous done day and `today` (FR-044), oldest first.
 * A gap with no record is covered only when the streak carried across it (`streakDays` ≥ 2);
 * otherwise those days were missed and the streak restarted.
 */
export function coveredSinceLastDone(records: DayRecord[], today: string, streakDays: number): string[] {
  if (streakDays < 2) return [];
  const t = dayNumber(today);
  const known = new Set(records.map((r) => dayNumber(r.day)));
  const before = records.filter((r) => r.status === 'done' && dayNumber(r.day) < t).map((r) => dayNumber(r.day));
  if (before.length === 0) return [];
  const covered: string[] = [];
  for (let n = Math.max(...before) + 1; n < t; n++) if (!known.has(n)) covered.push(dayString(n));
  return covered;
}

/** Index of `day` in its Monday-first week row. */
export function weekIndex(day: string): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** "Thursday 29 October" style, in the learner's locale; the label role upper-cases it. */
export function dayLabel(day: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(Date.parse(`${day}T00:00:00Z`));
}

/** The weekday a freeze covered, for `streak.used`. */
export function weekdayName(day: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(Date.parse(`${day}T00:00:00Z`));
}

/** When the next learner day opens, 24-hour `HH:MM` in the session's zone (FR-047: 04:00). */
export function nextOpenLabel(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
}
