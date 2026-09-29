// The done summary (001 FR-010) and the payoff timeline as numbers. Pure; the client formats
// the line through its copy map (`done.summary`) and animates or not.
import { nextLocalMidnight, type Verdict } from 'core';
import type { Review } from '../ports';
import { tokens } from '../tokens';

export interface Summary {
  elapsedSeconds: number;
  accuracyPct: number;
  verdicts: Verdict[];
}

/** Elapsed = last answer minus (first answer minus its msTaken); overruled reviews already carry `pass`. */
export function summary(reviews: Review[]): Summary {
  if (reviews.length === 0) return { elapsedSeconds: 0, accuracyPct: 0, verdicts: [] };
  const first = reviews[0]!;
  const last = reviews[reviews.length - 1]!;
  const elapsed = Math.max(0, last.answeredAt - (first.answeredAt - first.msTaken));
  const passes = reviews.filter((r) => r.verdict === 'pass').length;
  return {
    elapsedSeconds: Math.floor(elapsed / 1000),
    accuracyPct: Math.round((100 * passes) / reviews.length),
    verdicts: reviews.map((r) => r.verdict),
  };
}

/** `m:ss`. */
export function formatElapsed(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function nextSessionAt(now: Date, timeZone: string): Date {
  return nextLocalMidnight(now, timeZone);
}

/** Fractions of `durationMs`: dots flash until `dotsEnd`, the seal types on from `typeStart`. */
export const payoffTimeline = {
  durationMs: tokens.motion.payoff,
  dotsEnd: tokens.motion.payoffDotsEnd,
  typeStart: tokens.motion.payoffTypeStart,
  perCharMs: tokens.motion.typeOnPerChar,
} as const;
