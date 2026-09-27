import { type Card, Rating, createEmptyCard, fsrs, generatorParameters } from 'ts-fsrs';

// No short-term steps: a card is never repeated within a session. No fuzz: due dates are deterministic.
const scheduler = fsrs(generatorParameters({ enable_short_term: false, enable_fuzz: false }));

export function schedule(cardBefore: Card | null, verdict: 'pass' | 'fail', now: Date): Card {
  const card = cardBefore ?? createEmptyCard<Card>(now);
  return scheduler.next(card, now, verdict === 'pass' ? Rating.Good : Rating.Again).card;
}
