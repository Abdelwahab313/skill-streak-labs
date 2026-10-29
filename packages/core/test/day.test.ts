import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAY_START_HOUR, endOfLocalDay, localDay, nextDayStart } from '../src/day';

interface Row {
  zone: string;
  instant: string;
  day: string;
  nextStart: string;
}

const rows: Row[] = JSON.parse(
  readFileSync(new URL('../../../api/testdata/learner-day.json', import.meta.url), 'utf8'),
);
const at = (iso: string) => Date.parse(iso);
const HOUR = 3_600_000;

describe('learner-day fixture (shared with api/internal/day)', () => {
  it('has at least 40 rows over the six zones', () => {
    expect(rows.length).toBeGreaterThanOrEqual(40);
    expect(new Set(rows.map((r) => r.zone)).size).toBe(6);
  });

  it.each(rows.map((r) => [`${r.zone} ${r.instant}`, r] as const))('%s', (_, r) => {
    const instant = new Date(r.instant);
    expect(localDay(instant, r.zone)).toBe(r.day);
    expect(nextDayStart(instant, r.zone).toISOString().replace('.000', '')).toBe(r.nextStart);
    expect(endOfLocalDay(r.day, r.zone)).toBe(at(r.nextStart) - 1);
  });
});

describe('learner day', () => {
  it('turns at 04:00', () => {
    expect(DAY_START_HOUR).toBe(4);
  });

  it('gives the same instant different days in different zones', () => {
    const instant = new Date('2026-09-27T14:00:00Z');
    expect(localDay(instant, 'Pacific/Kiritimati')).toBe('2026-09-28');
    expect(localDay(instant, 'Europe/Berlin')).toBe('2026-09-27');
    expect(localDay(instant, 'Pacific/Pago_Pago')).toBe('2026-09-26');
  });

  it('makes the learner day holding the Berlin spring-forward 23 hours long', () => {
    const start = endOfLocalDay('2026-03-27', 'Europe/Berlin') + 1;
    expect(endOfLocalDay('2026-03-28', 'Europe/Berlin') + 1 - start).toBe(23 * HOUR);
  });

  it('makes the learner day holding the Berlin fall-back 25 hours long', () => {
    const start = endOfLocalDay('2026-10-23', 'Europe/Berlin') + 1;
    expect(endOfLocalDay('2026-10-24', 'Europe/Berlin') + 1 - start).toBe(25 * HOUR);
  });

  it('handles UTC+14 and UTC-11', () => {
    expect(endOfLocalDay('2026-09-28', 'Pacific/Kiritimati')).toBe(at('2026-09-28T14:00:00Z') - 1);
    expect(endOfLocalDay('2026-09-26', 'Pacific/Pago_Pago')).toBe(at('2026-09-27T15:00:00Z') - 1);
  });

  it('puts the last ms on the day and the next ms on the next day', () => {
    const end = endOfLocalDay('2026-03-29', 'Europe/Berlin');
    expect(localDay(new Date(end), 'Europe/Berlin')).toBe('2026-03-29');
    expect(localDay(new Date(end + 1), 'Europe/Berlin')).toBe('2026-03-30');
  });
});
