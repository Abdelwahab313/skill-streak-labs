// The streak (004 FR-001, FR-003, FR-004): a pure count over the learner's local days.
// Mirrored in api/streak.go; both are tested on api/testdata/streak.json.

/** `empty` = the day had nothing due (004 Decision 2). */
export type DayStatus = 'done' | 'empty';

export interface DayRecord {
  day: string;
  status: DayStatus;
}

/** One cell of the current Monday-first week row. `none` = before the first record. */
export type WeekCell = 'done' | 'freeze' | 'missed' | 'empty' | 'today' | 'future' | 'none';

export interface Streak {
  days: number;
  freezes: number;
  longest: number;
  lastDoneDay: string | null;
  extendedToday: boolean;
  /** Missed days that ended a run of at least one day. */
  restarts: number;
  week: WeekCell[];
}

export const MAX_FREEZES = 2;
export const START_FREEZES = 1;
export const SESSIONS_PER_FREEZE = 7;

const DAY_MS = 86_400_000;

function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!) / DAY_MS;
}

function dayString(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function computeStreak(records: DayRecord[], today: string): Streak {
  const t = dayNumber(today);
  const status = new Map<number, DayStatus>();
  for (const r of records) {
    const n = dayNumber(r.day);
    if (n > t) continue;
    if (status.get(n) !== 'done') status.set(n, r.status);
  }

  const cells = new Map<number, WeekCell>();
  let run = 0;
  let freezes = START_FREEZES;
  let earned = 0;
  let longest = 0;
  let lastDone: number | null = null;
  let restarts = 0;
  const first = status.size > 0 ? Math.min(...status.keys()) : t + 1;

  for (let n = first; n <= t; n++) {
    const s = status.get(n);
    if (s === 'done') {
      run++;
      earned++;
      if (earned >= SESSIONS_PER_FREEZE && freezes < MAX_FREEZES) {
        freezes++;
        earned = 0;
      }
      lastDone = n;
      cells.set(n, 'done');
    } else if (s === 'empty') {
      cells.set(n, 'empty');
    } else if (n < t) {
      earned = 0;
      if (freezes > 0) {
        freezes--;
        cells.set(n, 'freeze');
      } else {
        if (run > 0) restarts++;
        run = 0;
        cells.set(n, 'missed');
      }
    }
    longest = Math.max(longest, run);
  }

  const monday = t - ((new Date(t * DAY_MS).getUTCDay() + 6) % 7);
  const week: WeekCell[] = [];
  for (let n = monday; n < monday + 7; n++) {
    if (n > t) week.push('future');
    else if (n < first) week.push(n === t ? 'today' : 'none');
    else week.push(cells.get(n) ?? 'today');
  }

  return {
    days: run,
    freezes,
    longest,
    lastDoneDay: lastDone === null ? null : dayString(lastDone),
    extendedToday: status.get(t) === 'done',
    restarts,
    week,
  };
}
