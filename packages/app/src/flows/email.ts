// Shared by the doors and work-email flows (006 spec FR-006, FR-010): the device-side email rule,
// a superset of the API's (`api/install.go:44-46`), and civil-day arithmetic for the schedule.

/** Trimmed and lower-cased. */
export function normalizeEmail(s: string): string {
  return s.trim().toLowerCase();
}

/** 3–254 chars, exactly one `@`, at least one `.` after it. */
export function isValidEmail(normalized: string): boolean {
  if (normalized.length < 3 || normalized.length > 254) return false;
  const at = normalized.indexOf('@');
  if (at < 0 || at !== normalized.lastIndexOf('@')) return false;
  return normalized.indexOf('.', at + 1) > at;
}

const DAY_MS = 86_400_000;

function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

/** Civil-date difference in days between two `YYYY-MM-DD` strings; positive when `b` is later. */
export function daysBetween(a: string, b: string): number {
  return dayNumber(b) - dayNumber(a);
}
