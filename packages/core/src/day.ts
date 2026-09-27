const HOUR = 3_600_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
    formatters.set(timeZone, f);
  }
  return f;
}

/** `YYYY-MM-DD` of `date` in `timeZone`. */
export function localDay(date: Date, timeZone: string): string {
  return formatter(timeZone).format(date);
}

function nextDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

// First ms whose local day is `day`. A search rather than offset arithmetic, so DST days
// (23 h, 25 h, or starting at 01:00) come out exact. UTC offsets span −12 h to +14 h.
function startOfLocalDay(day: string, timeZone: string): number {
  const [y, m, d] = day.split('-').map(Number);
  let lo = Date.UTC(y, m - 1, d) - 15 * HOUR;
  let hi = Date.UTC(y, m - 1, d) + 13 * HOUR;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (localDay(new Date(mid), timeZone) >= day) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Epoch ms of the last millisecond of local `day` in `timeZone`. */
export function endOfLocalDay(day: string, timeZone: string): number {
  return startOfLocalDay(nextDay(day), timeZone) - 1;
}

export function nextLocalMidnight(date: Date, timeZone: string): Date {
  return new Date(startOfLocalDay(nextDay(localDay(date, timeZone)), timeZone));
}
