const HOUR = 3_600_000;

/** The learner day turns at this local hour (CONTEXT.md "Learner day"). */
export const DAY_START_HOUR = 4;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

function shiftDay(day: string, by: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + by)).toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` of the learner day holding `date` in `timeZone`: before 04:00 it is still yesterday. */
export function localDay(date: Date, timeZone: string): string {
  const parts: Record<string, string> = {};
  for (const p of formatter(timeZone).formatToParts(date)) parts[p.type] = p.value;
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return Number(parts.hour) < DAY_START_HOUR ? shiftDay(day, -1) : day;
}

// First ms of learner `day`. A search rather than offset arithmetic, so DST days come out exact;
// it relies on `localDay` never going backwards, which holds while repeated hours end before 04:00.
// UTC offsets span −12 h to +14 h, so 04:00 local lies within [UTC 04:00 − 14 h, UTC 04:00 + 12 h].
function startOfLocalDay(day: string, timeZone: string): number {
  const [y, m, d] = day.split('-').map(Number);
  const base = Date.UTC(y, m - 1, d) + DAY_START_HOUR * HOUR;
  let lo = base - 15 * HOUR;
  let hi = base + 13 * HOUR;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (localDay(new Date(mid), timeZone) >= day) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Epoch ms of the last millisecond of learner `day` in `timeZone`. */
export function endOfLocalDay(day: string, timeZone: string): number {
  return startOfLocalDay(shiftDay(day, 1), timeZone) - 1;
}

/** Start of the learner day after the one holding `date`. */
export function nextDayStart(date: Date, timeZone: string): Date {
  return new Date(startOfLocalDay(shiftDay(localDay(date, timeZone), 1), timeZone));
}
