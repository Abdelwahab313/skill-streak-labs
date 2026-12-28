import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle, Card } from '../src/bundle';
import { endOfLocalDay } from '../src/day';
import { type CardState, buildSession } from '../src/session';

const real: Bundle = JSON.parse(
  readFileSync(new URL('../../../apps/mobile/assets/content.json', import.meta.url), 'utf8'),
);

const TZ = 'Europe/Berlin';
const DAY = '2026-09-27';
const none = new Map<string, CardState>();

// A minimal card: only the fields buildSession reads matter.
function card(
  track: string,
  level: Card['level'],
  lesson: number,
  q: number,
  intent?: Card['intent'],
): Card {
  return {
    id: `${track}-${level}-${String(lesson).padStart(2, '0')}-q${String(q).padStart(2, '0')}`,
    track,
    level,
    lesson,
    q,
    format: 'mcq',
    input: 'options',
    ...(intent ? { intent } : {}),
    stem: [],
    answer: { key: 'A' },
    why: [],
  };
}

function bundle(cards: Card[]): Bundle {
  return { version: 'test', tracks: [...new Set(cards.map((c) => c.track))], cards };
}

describe('buildSession: new cards', () => {
  it('yields only L2 and above for the refresh goal, in level, lesson, q order', () => {
    const ids = buildSession(real, [{ track: 'go', goal: 'refresh', position: 0 }], none, DAY, TZ);
    const picked = ids.map((id) => real.cards.find((c) => c.id === id)!);
    expect(ids).toHaveLength(12);
    expect(picked.every((c) => c.track === 'go' && c.level !== 'L1')).toBe(true);
    const sorted = [...picked].sort((a, b) => a.lesson - b.lesson || a.q - b.q);
    expect(picked.every((c) => c.level === 'L2')).toBe(true);
    expect(picked).toEqual(sorted);
  });

  it('starts learn at L1 and polish at L3, and orders levels L1 < L2 < L3 < L4 < BR', () => {
    const b = bundle([
      card('t', 'BR', 1, 1),
      card('t', 'L4', 1, 1),
      card('t', 'L3', 1, 1),
      card('t', 'L2', 1, 1),
      card('t', 'L1', 1, 1),
    ]);
    expect(buildSession(b, [{ track: 't', goal: 'learn', position: 0 }], none, DAY, TZ)).toEqual([
      't-L1-01-q01',
      't-L2-01-q01',
      't-L3-01-q01',
      't-L4-01-q01',
      't-BR-01-q01',
    ]);
    expect(buildSession(b, [{ track: 't', goal: 'polish', position: 0 }], none, DAY, TZ)).toEqual([
      't-L3-01-q01',
      't-L4-01-q01',
      't-BR-01-q01',
    ]);
  });

  it('excludes a card whose intent lacks the goal and keeps one without intent', () => {
    const b = bundle([
      card('t', 'L2', 1, 1, ['learn']),
      card('t', 'L2', 1, 2, ['learn', 'refresh']),
      card('t', 'L2', 1, 3),
    ]);
    expect(buildSession(b, [{ track: 't', goal: 'refresh', position: 0 }], none, DAY, TZ)).toEqual([
      't-L2-01-q02',
      't-L2-01-q03',
    ]);
  });

  it('skips cards already in cardStates', () => {
    const b = bundle([card('t', 'L1', 1, 1), card('t', 'L1', 1, 2), card('t', 'L1', 2, 1)]);
    const notYetDue = endOfLocalDay(DAY, TZ) + 1;
    const states = new Map<string, CardState>([['t-L1-01-q01', { due: notYetDue, fsrs: '{}' }]]);
    expect(buildSession(b, [{ track: 't', goal: 'learn', position: 0 }], states, DAY, TZ)).toEqual([
      't-L1-01-q02',
      't-L1-02-q01',
    ]);
  });

  it('alternates two tracks in position order and caps at 12', () => {
    const cards: Card[] = [];
    for (let q = 1; q <= 10; q++) cards.push(card('a', 'L1', 1, q), card('b', 'L1', 1, q));
    const tracks = [
      { track: 'b', goal: 'learn' as const, position: 1 },
      { track: 'a', goal: 'learn' as const, position: 0 },
    ];
    const ids = buildSession(bundle(cards), tracks, none, DAY, TZ);
    expect(ids).toHaveLength(12);
    expect(ids.slice(0, 4)).toEqual(['a-L1-01-q01', 'b-L1-01-q01', 'a-L1-01-q02', 'b-L1-01-q02']);
    expect(ids.filter((id) => id.startsWith('a-'))).toHaveLength(6);
  });

  it('keeps drawing from the remaining track when one is exhausted, and returns fewer than 12', () => {
    const cards: Card[] = [card('a', 'L1', 1, 1), card('a', 'L1', 1, 2)];
    for (let q = 1; q <= 5; q++) cards.push(card('b', 'L1', 1, q));
    const tracks = [
      { track: 'a', goal: 'learn' as const, position: 0 },
      { track: 'b', goal: 'learn' as const, position: 1 },
    ];
    expect(buildSession(bundle(cards), tracks, none, DAY, TZ)).toEqual([
      'a-L1-01-q01',
      'b-L1-01-q01',
      'a-L1-01-q02',
      'b-L1-01-q02',
      'b-L1-01-q03',
      'b-L1-01-q04',
      'b-L1-01-q05',
    ]);
  });

  it("starts every launch track at its goal's start level (SC-002)", () => {
    expect(real.tracks).toHaveLength(12);
    for (const held of ['backend-engineering', 'frontend-engineering', 'sre']) expect(real.tracks).not.toContain(held);
    const start = { learn: 'L1', refresh: 'L2', polish: 'L3' } as const;
    let checked = 0;
    for (const track of real.tracks) {
      for (const goal of ['learn', 'refresh', 'polish'] as const) {
        const [first] = buildSession(real, [{ track, goal, position: 0 }], none, DAY, TZ);
        const c = real.cards.find((x) => x.id === first);
        expect(c, `${track}/${goal}`).toBeDefined();
        expect(c!.level, `${track}/${goal}`).toBe(start[goal]);
        expect(c!.intent === undefined || c!.intent.includes(goal), `${track}/${goal}`).toBe(true);
        checked++;
      }
    }
    expect(checked).toBe(36);
  });

  it('returns [] when nothing is eligible', () => {
    const b = bundle([card('t', 'L1', 1, 1), card('t', 'L2', 1, 1, ['learn'])]);
    expect(buildSession(b, [{ track: 't', goal: 'polish', position: 0 }], none, DAY, TZ)).toEqual([]);
    expect(buildSession(b, [], none, DAY, TZ)).toEqual([]);
    expect(buildSession(b, [{ track: 'other', goal: 'learn', position: 0 }], none, DAY, TZ)).toEqual([]);
  });
});

describe('buildSession: due cards', () => {
  const HOUR = 3_600_000;
  const endOfDay = endOfLocalDay(DAY, TZ);
  const state = (due: number): CardState => ({ due, fsrs: '{}' });

  it('takes the 12 most overdue when more than 12 are due and leaves the rest (AS2)', () => {
    const cards: Card[] = [];
    const states = new Map<string, CardState>();
    for (let q = 1; q <= 15; q++) {
      const c = card('t', 'L1', 1, q);
      cards.push(c);
      // q01 is the least overdue, q15 the most.
      states.set(c.id, state(endOfDay - q * HOUR));
    }
    const ids = buildSession(bundle(cards), [{ track: 't', goal: 'learn', position: 0 }], states, DAY, TZ);
    expect(ids).toHaveLength(12);
    expect(ids[0]).toBe('t-L1-01-q15');
    expect(ids[11]).toBe('t-L1-01-q04');
    expect(ids).not.toContain('t-L1-01-q01');
    expect(ids).not.toContain('t-L1-01-q02');
    expect(ids).not.toContain('t-L1-01-q03');
  });

  it('fills the slots after the due cards with new cards, alternating tracks in lesson order (AS3)', () => {
    const cards: Card[] = [];
    for (let q = 1; q <= 8; q++) cards.push(card('a', 'L1', 1, q), card('b', 'L1', 1, q));
    const states = new Map<string, CardState>([
      ['a-L1-01-q01', state(endOfDay - 2 * HOUR)],
      ['b-L1-01-q01', state(endOfDay - 5 * HOUR)],
    ]);
    const tracks = [
      { track: 'a', goal: 'learn' as const, position: 0 },
      { track: 'b', goal: 'learn' as const, position: 1 },
    ];
    const ids = buildSession(bundle(cards), tracks, states, DAY, TZ);
    expect(ids).toHaveLength(12);
    expect(ids.slice(0, 2)).toEqual(['b-L1-01-q01', 'a-L1-01-q01']);
    expect(ids.slice(2, 6)).toEqual(['a-L1-01-q02', 'b-L1-01-q02', 'a-L1-01-q03', 'b-L1-01-q03']);
    expect(new Set(ids).size).toBe(12);
  });

  it('counts a card due at the last ms of the day, not one due after it', () => {
    const cards = [card('t', 'L1', 1, 1), card('t', 'L1', 1, 2)];
    const states = new Map<string, CardState>([
      ['t-L1-01-q01', state(endOfDay)],
      ['t-L1-01-q02', state(endOfDay + 1)],
    ]);
    expect(buildSession(bundle(cards), [{ track: 't', goal: 'learn', position: 0 }], states, DAY, TZ)).toEqual([
      't-L1-01-q01',
    ]);
  });

  describe('reserved new-card slots (FR-011)', () => {
    // `due` cards q01..qN on track t (q01 least overdue), plus `fresh` unseen cards on lesson 2.
    function setup(due: number, fresh: number) {
      const cards: Card[] = [];
      const states = new Map<string, CardState>();
      for (let q = 1; q <= due; q++) {
        const c = card('t', 'L1', 1, q);
        cards.push(c);
        states.set(c.id, state(endOfDay - q * HOUR));
      }
      for (let q = 1; q <= fresh; q++) cards.push(card('t', 'L1', 2, q));
      const ids = buildSession(bundle(cards), [{ track: 't', goal: 'learn', position: 0 }], states, DAY, TZ);
      const mostOverdue = (n: number) =>
        Array.from({ length: n }, (_, i) => `t-L1-01-q${String(due - i).padStart(2, '0')}`);
      const newIds = (n: number) => Array.from({ length: n }, (_, i) => `t-L1-02-q${String(i + 1).padStart(2, '0')}`);
      return { ids, mostOverdue, newIds };
    }

    it('holds the 10 most overdue and 2 new when 2 or more new are eligible (SC-004)', () => {
      const { ids, mostOverdue, newIds } = setup(15, 5);
      expect(ids).toEqual([...mostOverdue(10), ...newIds(2)]);
    });

    it('holds 11 due and 1 new when exactly one new is eligible', () => {
      const { ids, mostOverdue, newIds } = setup(13, 1);
      expect(ids).toEqual([...mostOverdue(11), ...newIds(1)]);
    });

    it('holds the 12 most overdue when no new is eligible', () => {
      const { ids, mostOverdue } = setup(12, 0);
      expect(ids).toEqual(mostOverdue(12));
    });

    it('fills with new cards after a short due list', () => {
      const { ids, mostOverdue, newIds } = setup(3, 20);
      expect(ids).toEqual([...mostOverdue(3), ...newIds(9)]);
    });
  });

  it('picks no card, new or due, of a non-active track in the bundle (016 FR-004)', () => {
    const cards = [card('a', 'L1', 1, 1), card('b', 'L1', 1, 1), card('b', 'L1', 1, 2)];
    const states = new Map<string, CardState>([['b-L1-01-q01', state(0)]]);
    expect(buildSession(bundle(cards), [{ track: 'a', goal: 'learn', position: 0 }], states, DAY, TZ)).toEqual([
      'a-L1-01-q01',
    ]);
  });

  it('ignores due cards of inactive tracks', () => {
    const cards = [card('a', 'L1', 1, 1), card('b', 'L1', 1, 1)];
    const states = new Map<string, CardState>([
      ['a-L1-01-q01', state(0)],
      ['b-L1-01-q01', state(0)],
    ]);
    expect(buildSession(bundle(cards), [{ track: 'b', goal: 'learn', position: 0 }], states, DAY, TZ)).toEqual([
      'b-L1-01-q01',
    ]);
  });
});
