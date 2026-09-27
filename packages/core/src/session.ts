import type { Bundle, Card } from './bundle';

// Rules: specs/1-mvp/001-daily-loop/data-model.md "Rules" (FR-001, FR-002, FR-003, FR-013).

export type Goal = 'learn' | 'refresh' | 'polish';

/** A row of the `active_track` table. */
export interface ActiveTrack {
  track: string;
  goal: Goal;
  position: number;
}

/** A row of the `card_state` table, keyed by `card_id`; `due` is epoch ms. */
export interface CardState {
  due: number;
  fsrs: string;
}

export const SESSION_SIZE = 12;

const LEVEL_RANK: Record<Card['level'], number> = { L1: 0, L2: 1, L3: 2, L4: 3, BR: 4 };
const START_LEVEL: Record<Goal, Card['level']> = { learn: 'L1', refresh: 'L2', polish: 'L3' };

function eligible(card: Card, goal: Goal): boolean {
  return (
    (card.intent === undefined || card.intent.includes(goal)) &&
    LEVEL_RANK[card.level] >= LEVEL_RANK[START_LEVEL[goal]]
  );
}

const byLevelLessonQ = (a: Card, b: Card) =>
  LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || a.lesson - b.lesson || a.q - b.q;

/** New cards, alternating across tracks in `position` order, skipping exhausted tracks. */
function newCards(
  bundle: Bundle,
  activeTracks: ActiveTrack[],
  cardStates: Map<string, CardState>,
  limit: number,
): string[] {
  const queues = [...activeTracks]
    .sort((a, b) => a.position - b.position)
    .map(({ track, goal }) =>
      bundle.cards
        .filter((c) => c.track === track && !cardStates.has(c.id) && eligible(c, goal))
        .sort(byLevelLessonQ)
        .map((c) => c.id),
    );
  const picked: string[] = [];
  for (let round = 0; picked.length < limit; round++) {
    const ids = queues.map((q) => q[round]).filter((id): id is string => id !== undefined);
    if (ids.length === 0) break;
    picked.push(...ids.slice(0, limit - picked.length));
  }
  return picked;
}

/**
 * The card ids of one local day's session, in presentation order: at most `SESSION_SIZE`,
 * fewer when fewer are eligible, `[]` when none.
 */
export function buildSession(
  bundle: Bundle,
  activeTracks: ActiveTrack[],
  cardStates: Map<string, CardState>,
  localDay: string,
  timeZone: string,
): string[] {
  return newCards(bundle, activeTracks, cardStates, SESSION_SIZE);
}
