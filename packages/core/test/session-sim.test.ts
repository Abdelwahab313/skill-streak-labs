import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle, Card } from '../src/bundle';
import { endOfLocalDay, localDay } from '../src/day';
import { schedule } from '../src/fsrs';
import { type ActiveTrack, type CardState, buildSession } from '../src/session';

// 002 track and goal changes over simulated days: buildSession -> schedule, one local day at a time.

const bundle: Bundle = JSON.parse(
  readFileSync(new URL('../../../apps/mobile/assets/content.json', import.meta.url), 'utf8'),
);
const byId = new Map<string, Card>(bundle.cards.map((c) => [c.id, c]));

const TZ = 'Europe/Berlin';
const DAY_MS = 86_400_000;
const FIRST = Date.parse('2026-09-27T09:00:00Z');

interface Day {
  day: string;
  ids: string[];
  /** Card states as they were when this day's session was built. */
  before: Map<string, CardState>;
}

/** Day `i` (0-based) uses `tracksOn(i)`; every card of every session is answered at 09:00 UTC. */
function simulate(
  days: number,
  tracksOn: (i: number) => ActiveTrack[],
  verdictFor: (id: string, i: number) => 'pass' | 'fail' = () => 'pass',
): Day[] {
  const states = new Map<string, CardState>();
  const out: Day[] = [];
  for (let i = 0; i < days; i++) {
    const now = new Date(FIRST + i * DAY_MS);
    const day = localDay(now, TZ);
    const before = new Map(states);
    const ids = buildSession(bundle, tracksOn(i), states, day, TZ);
    out.push({ day, ids, before });
    for (const id of ids) {
      const prev = states.get(id);
      const after = schedule(prev ? JSON.parse(prev.fsrs) : null, verdictFor(id, i), now);
      states.set(id, { due: after.due.getTime(), fsrs: JSON.stringify(after) });
    }
  }
  return out;
}

const A: ActiveTrack = { track: 'go', goal: 'refresh', position: 0 };
const B: ActiveTrack = { track: 'postgres', goal: 'learn', position: 1 };
const isB = (id: string) => byId.get(id)!.track === B.track;

describe('removing and re-adding a track', () => {
  // Day 1 (i = 0): A and B. Days 2–31: A only. Day 32 (i = 31): B added back.
  const days = simulate(32, (i) => (i === 0 || i === 31 ? [A, B] : [A]));

  it('shows no card of a removed track for 30 days (SC-003, US3 AS3)', () => {
    expect(days[0].ids.some(isB)).toBe(true);
    for (const d of days.slice(1, 31)) expect(d.ids.filter(isB), d.day).toEqual([]);
  });

  it('brings its due cards back on re-add, ahead of its new cards (US3 AS5, Decision 3)', () => {
    const { day, ids, before } = days[31];
    const cutoff = endOfLocalDay(day, TZ);
    const dueB = [...before].filter(([id, s]) => isB(id) && s.due <= cutoff).map(([id]) => id);
    expect(dueB.length).toBeGreaterThan(0);
    for (const id of dueB) expect(ids).toContain(id);
    const firstNewB = ids.findIndex((id) => isB(id) && !before.has(id));
    const lastDueB = Math.max(...dueB.map((id) => ids.indexOf(id)));
    if (firstNewB >= 0) expect(lastDueB).toBeLessThan(firstNewB);
  });
});

describe('changing a goal', () => {
  it('keeps introduced lower-level cards due while new cards follow the new goal (US2 AS2–AS3, Decision 2)', () => {
    // Day 1 on refresh, every card failed so it is due on day 2; day 2 on polish.
    const days = simulate(2, (i) => [{ ...A, goal: i === 0 ? 'refresh' : 'polish' }], () => 'fail');
    const [, day2] = days;
    const introduced = day2.ids.filter((id) => day2.before.has(id));
    const fresh = day2.ids.filter((id) => !day2.before.has(id));
    expect(introduced.length).toBeGreaterThan(0);
    expect(introduced.every((id) => byId.get(id)!.level === 'L2')).toBe(true);
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((id) => ['L3', 'L4', 'BR'].includes(byId.get(id)!.level))).toBe(true);
  });
});
