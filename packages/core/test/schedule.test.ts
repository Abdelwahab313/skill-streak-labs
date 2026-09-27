import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle } from '../src/bundle';
import { localDay } from '../src/day';
import { schedule } from '../src/fsrs';
import { type ActiveTrack, type CardState, buildSession } from '../src/session';

// US2 (spec.md): a simulated clock drives buildSession -> schedule one local day at a time.

const bundle: Bundle = JSON.parse(
  readFileSync(new URL('../../../apps/mobile/assets/content.json', import.meta.url), 'utf8'),
);

const TZ = 'Europe/Berlin';
const DAY_MS = 86_400_000;
const FIRST_DAY = '2026-09-27';
const tracks: ActiveTrack[] = [{ track: 'go', goal: 'refresh', position: 0 }];

// The first session on a fresh install is fixed by the bundle order, so tests can name a card.
const firstSession = buildSession(bundle, tracks, new Map(), FIRST_DAY, TZ);
const target = firstSession[0];

/** One learner: answers every card of every day's session at 09:00 UTC, `verdictFor` deciding. */
function simulate(days: number, verdictFor: (id: string, day: string) => 'pass' | 'fail') {
  const states = new Map<string, CardState>();
  const sessions: { day: string; ids: string[] }[] = [];
  const answers: { id: string; day: string; at: number; due: number }[] = [];
  for (let i = 0; i < days; i++) {
    const now = new Date(Date.parse(`${FIRST_DAY}T09:00:00Z`) + i * DAY_MS);
    const day = localDay(now, TZ);
    const ids = buildSession(bundle, tracks, states, day, TZ);
    sessions.push({ day, ids });
    for (const id of ids) {
      const before = states.get(id);
      const after = schedule(before ? JSON.parse(before.fsrs) : null, verdictFor(id, day), now);
      states.set(id, { due: after.due.getTime(), fsrs: JSON.stringify(after) });
      answers.push({ id, day, at: now.getTime(), due: after.due.getTime() });
    }
  }
  return { sessions, answers, states };
}

describe('scheduling across days', () => {
  it('puts a card failed today into tomorrow’s session (AS1)', () => {
    const { sessions } = simulate(2, (id, day) => (day === FIRST_DAY && id === target ? 'fail' : 'pass'));
    const [today, tomorrow] = sessions;
    expect(today.ids).toContain(target);
    expect(tomorrow.ids[0]).toBe(target);
    // The passed cards of today are not back yet.
    expect(tomorrow.ids.filter((id) => today.ids.includes(id))).toEqual([target]);
  });

  it('brings a card passed on 3 consecutive due days back after strictly growing gaps (AS4)', () => {
    const { answers } = simulate(45, () => 'pass');
    const own = answers.filter((a) => a.id === target);
    expect(own.length).toBeGreaterThanOrEqual(3);
    // Each answer happened on the day the previous answer made it due.
    for (let i = 1; i < 3; i++) {
      expect(own[i].day).toBe(localDay(new Date(own[i - 1].due), TZ));
    }
    const gaps = own.slice(0, 3).map((a) => (a.due - a.at) / DAY_MS);
    expect(gaps[0]).toBe(3);
    expect(gaps[1]).toBeGreaterThan(gaps[0]);
    expect(gaps[2]).toBeGreaterThan(gaps[1]);
  });

  it('never repeats a card within one session', () => {
    const { sessions } = simulate(20, (id) => (id.endsWith('q01') ? 'fail' : 'pass'));
    for (const { ids } of sessions) expect(new Set(ids).size).toBe(ids.length);
  });
});
