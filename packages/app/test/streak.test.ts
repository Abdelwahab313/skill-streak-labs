import { describe, expect, it, vi } from 'vitest';
import { readStreak } from '../src/flows/streak';
import { FakeStorage } from './fakes';

const TODAY = '2026-12-10';

function storage(days: [string, 'done' | 'empty'][], server?: object) {
  const s = new FakeStorage();
  for (const [day, status] of days) {
    s.sessions.set(day, { localDay: day, cardIds: status === 'done' ? ['c'] : [], createdAt: 0, doneAt: status === 'done' ? 1 : null, timeZone: 'UTC' });
  }
  if (server) s.kv.set('streak_server', JSON.stringify(server));
  return s;
}

const wire = (days: number, last: string | null, extra: object = {}) => ({ days, freezes: 2, longest: 20, last_done_day: last, extended_today: false, ...extra });

describe('readStreak (004 FR-002, FR-011)', () => {
  it('computes the device value from local days when the server has none', () => {
    const r = readStreak(storage([['2026-12-08', 'done'], ['2026-12-09', 'done'], ['2026-12-10', 'done']]), TODAY);
    expect(r).toMatchObject({ days: 3, freezes: 1, longest: 3, extendedToday: true, source: 'device' });
    expect(r.week.slice(0, 4)).toEqual(['none', 'done', 'done', 'done']);
  });

  it('shows the server value when it knows at least as late a day, keeping the device week and tick', () => {
    const log = vi.fn();
    const r = readStreak(storage([['2026-12-10', 'done']], wire(9, '2026-12-10')), TODAY, log);
    expect(r).toMatchObject({ days: 9, freezes: 2, longest: 20, extendedToday: true, source: 'server' });
    expect(r.week[3]).toBe('done');
    expect(log).toHaveBeenCalledWith('streak_diff', 8);
  });

  it('keeps the device value when the device finished a later day (offline done)', () => {
    const r = readStreak(storage([['2026-12-09', 'done'], ['2026-12-10', 'done']], wire(1, '2026-12-09')), TODAY);
    expect(r).toMatchObject({ days: 2, source: 'device' });
  });

  it('ignores a server value that is no longer live (last done before yesterday)', () => {
    const r = readStreak(storage([], wire(5, '2026-12-07')), TODAY);
    expect(r).toMatchObject({ days: 0, source: 'device' });
  });

  it('uses a server value from another install when this device has no days', () => {
    const r = readStreak(storage([], wire(4, '2026-12-09')), TODAY);
    expect(r).toMatchObject({ days: 4, source: 'server' });
  });

  it('ignores an unreadable server value', () => {
    const s = storage([['2026-12-10', 'done']]);
    s.kv.set('streak_server', '{nope');
    expect(readStreak(s, TODAY)).toMatchObject({ days: 1, source: 'device' });
  });
});
