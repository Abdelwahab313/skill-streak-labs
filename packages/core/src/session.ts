import type { Bundle, Card } from './bundle';
import { endOfLocalDay } from './day';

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
export const RESERVED_NEW = 2;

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

/** Cards of active tracks due by the end of `localDay`, most overdue first. */
function dueCards(
  bundle: Bundle,
  activeTracks: ActiveTrack[],
  cardStates: Map<string, CardState>,
  localDay: string,
  timeZone: string,
  limit: number,
): string[] {
  const cutoff = endOfLocalDay(localDay, timeZone);
  const active = new Set(activeTracks.map((t) => t.track));
  const trackOf = new Map(bundle.cards.map((c) => [c.id, c.track]));
  return [...cardStates]
    .filter(([id, { due }]) => due <= cutoff && active.has(trackOf.get(id) ?? ''))
    .sort(([idA, a], [idB, b]) => a.due - b.due || (idA < idB ? -1 : 1))
    .slice(0, limit)
    .map(([id]) => id);
}

/**
 * The card ids of one local day's session, in presentation order: due cards first (most
 * overdue first), then new cards; at most `SESSION_SIZE`, fewer when fewer are eligible,
 * `[]` when none. Up to `RESERVED_NEW` slots are held for new cards (002 FR-011): due cards
 * take at most `SESSION_SIZE` minus the new cards available for those slots.
 */
export function buildSession(
  bundle: Bundle,
  activeTracks: ActiveTrack[],
  cardStates: Map<string, CardState>,
  localDay: string,
  timeZone: string,
): string[] {
  const fresh = newCards(bundle, activeTracks, cardStates, RESERVED_NEW);
  const due = dueCards(bundle, activeTracks, cardStates, localDay, timeZone, SESSION_SIZE - fresh.length);
  return [...due, ...newCards(bundle, activeTracks, cardStates, SESSION_SIZE - due.length)];
}
