import { describe, expect, it } from 'vitest';
import { schedule } from '../src/fsrs';

const DAY = 86_400_000;
const now = new Date('2026-09-27T09:00:00Z');

describe('schedule', () => {
  // Good on a new card: S0 = w2 = 2.3065 rounds to 2 days, but ts-fsrs spaces the grades
  // (again 1, hard 2), so good becomes 3 days (research R1).
  it('pins the first interval after a pass on a new card at 3 days', () => {
    const card = schedule(null, 'pass', now);
    expect(card.scheduled_days).toBe(3);
    expect(card.due.getTime() - now.getTime()).toBe(3 * DAY);
  });

  it('makes a failed new card due within 1 day', () => {
    const card = schedule(null, 'fail', now);
    expect(card.due.getTime() - now.getTime()).toBeLessThanOrEqual(DAY);
    expect(card.due.getTime()).toBeGreaterThan(now.getTime());
  });
});
