// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useStreak } from '../src/flows/streak';
import { FakeStorage } from './fakes';

function withDays(days: string[], empty: string[] = []) {
  const s = new FakeStorage();
  for (const d of days) s.sessions.set(d, { localDay: d, cardIds: ['c'], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
  for (const d of empty) s.sessions.set(d, { localDay: d, cardIds: [], createdAt: 0, doneAt: null, timeZone: 'UTC' });
  return s;
}

const mount = (storage: FakeStorage, today: string) => renderHook(() => useStreak({ ports: { storage }, today }));

describe('useStreak (004 FR-010, US1 AS1–AS4)', () => {
  it('ticks once on the day the streak is extended, not again on a remount', () => {
    const s = withDays(['2026-12-09', '2026-12-10']);
    const first = mount(s, '2026-12-10');
    expect(first.result.current.tick).toBe(true);
    expect(first.result.current.streak.days).toBe(2);
    expect(s.kv.get('streak_ticked')).toBe('2026-12-10');
    first.rerender();
    expect(first.result.current.tick).toBe(true);
    expect(mount(s, '2026-12-10').result.current.tick).toBe(false);
  });

  it('does not tick when today is not done or has nothing due', () => {
    expect(mount(withDays(['2026-12-09']), '2026-12-10').result.current.tick).toBe(false);
    expect(mount(withDays(['2026-12-09'], ['2026-12-10']), '2026-12-10').result.current.tick).toBe(false);
  });

  it('says a freeze was earned on the 7th session only', () => {
    const seven = ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'];
    expect(mount(withDays(seven), '2026-12-10').result.current.earned).toBe(true);
    expect(mount(withDays(seven.slice(1)), '2026-12-10').result.current.earned).toBe(false);
  });

  it('says restarted when today starts a new run after one ended', () => {
    const s = withDays(['2026-12-01', '2026-12-02', '2026-12-10']);
    const r = mount(s, '2026-12-10').result.current;
    expect(r.streak.days).toBe(1);
    expect(r.restarted).toBe(true);
    expect(mount(withDays(['2026-12-10']), '2026-12-10').result.current.restarted).toBe(false);
  });
});
