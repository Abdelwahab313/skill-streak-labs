import { nextLocalMidnight } from 'core';
import { describe, expect, it } from 'vitest';
import { formatElapsed, nextSessionAt, payoffTimeline, summary } from '../src/flows/done';
import type { Review } from '../src/ports';
import { tokens } from '../src/tokens';

const DAY = '2026-09-27';
const t0 = Date.parse('2026-09-27T10:00:00Z');
const review = (over: Partial<Review>): Review => ({
  id: 1, cardId: 'x', localDay: DAY, answeredAt: t0, verdict: 'pass', overruled: false, selfGraded: false, msTaken: 0, cardBefore: null, ...over,
});

describe('summary (001 FR-010)', () => {
  it('measures from the first card shown to the last answer, and counts overrules as passes', () => {
    const s = summary([
      review({ id: 1, answeredAt: t0 + 5_000, msTaken: 5_000 }),
      review({ id: 2, answeredAt: t0 + 60_000, verdict: 'fail' }),
      review({ id: 3, answeredAt: t0 + 125_000, verdict: 'pass', overruled: true }),
    ]);
    expect(s).toEqual({ elapsedSeconds: 125, accuracyPct: 67, verdicts: ['pass', 'fail', 'pass'] });
    expect(formatElapsed(s.elapsedSeconds)).toBe('2:05');
  });

  it('is zero for no reviews', () => {
    expect(summary([])).toEqual({ elapsedSeconds: 0, accuracyPct: 0, verdicts: [] });
    expect(formatElapsed(0)).toBe('0:00');
  });
});

describe('nextSessionAt and payoffTimeline', () => {
  it('is the next local midnight', () => {
    const now = new Date(t0);
    expect(nextSessionAt(now, 'Europe/Berlin').getTime()).toBe(nextLocalMidnight(now, 'Europe/Berlin').getTime());
  });

  it('carries the tokens.json motion numbers', () => {
    expect(payoffTimeline).toEqual({
      durationMs: tokens.motion.payoff,
      dotsEnd: tokens.motion.payoffDotsEnd,
      typeStart: tokens.motion.payoffTypeStart,
      perCharMs: tokens.motion.typeOnPerChar,
    });
  });
});
