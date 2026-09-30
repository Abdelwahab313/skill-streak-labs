import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeStreak, type DayRecord, type WeekCell } from '../src/streak';

// api/testdata/streak.json, written by scripts/streak.ts; api/streak_test.go reads the same file (SC-001).
interface FixtureCase {
  name: string;
  today: string;
  records: DayRecord[];
  expected: { days: number; freezes: number; longest: number; last_done_day: string | null; extended_today: boolean; restarts: number; week: WeekCell[] };
}

const cases: FixtureCase[] = JSON.parse(readFileSync(new URL('../../../api/testdata/streak.json', import.meta.url), 'utf8'));

describe('computeStreak on the shared fixture', () => {
  it('has the SC-001 histories', () => {
    expect(cases.length).toBeGreaterThanOrEqual(16);
  });

  it.each(cases.map((c) => [c.name, c] as const))('%s', (_, c) => {
    const s = computeStreak(c.records, c.today);
    expect({
      days: s.days,
      freezes: s.freezes,
      longest: s.longest,
      last_done_day: s.lastDoneDay,
      extended_today: s.extendedToday,
      restarts: s.restarts,
      week: s.week,
    }).toEqual(c.expected);
  });

  it('does not depend on record order', () => {
    for (const c of cases) {
      const reversed = computeStreak([...c.records].reverse(), c.today);
      expect(reversed.days, c.name).toBe(c.expected.days);
      expect(reversed.freezes, c.name).toBe(c.expected.freezes);
    }
  });

  it('ignores records after today', () => {
    const s = computeStreak([{ day: '2026-12-10', status: 'done' }, { day: '2026-12-11', status: 'done' }], '2026-12-10');
    expect(s.days).toBe(1);
    expect(s.lastDoneDay).toBe('2026-12-10');
  });
});
