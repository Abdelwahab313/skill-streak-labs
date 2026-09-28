import type { Card } from 'ts-fsrs';
import { schedule } from './fsrs';

/** A review of record, as restored from the server; times are epoch ms. */
export interface ReplayReview {
  uid: string;
  cardId: string;
  verdict: 'pass' | 'fail';
  answeredAt: number;
  overruled: boolean;
  /** Null for overrules recorded before 003; those replay at `answeredAt`. */
  overruledAt: number | null;
}

export interface ReplayResult {
  /** Final FSRS card per card id. */
  cards: Map<string, Card>;
  /** The card before each review, by review uid; null for a card's first review. */
  before: Map<string, Card | null>;
}

/**
 * Rebuilds card state by re-running the device's `schedule` calls in `answeredAt` order
 * (ties by uid). An overrule re-scheduled from the pre-answer card with `'pass'`, so an
 * overruled review replays as one `'pass'` at its overrule time.
 */
export function replay(reviews: ReplayReview[]): ReplayResult {
  const sorted = [...reviews].sort((a, b) => a.answeredAt - b.answeredAt || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
  const cards = new Map<string, Card>();
  const before = new Map<string, Card | null>();
  for (const r of sorted) {
    const prev = cards.get(r.cardId) ?? null;
    before.set(r.uid, prev);
    cards.set(
      r.cardId,
      r.overruled
        ? schedule(prev, 'pass', new Date(r.overruledAt ?? r.answeredAt))
        : schedule(prev, r.verdict, new Date(r.answeredAt)),
    );
  }
  return { cards, before };
}
