import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle, Card } from '../src/bundle';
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
    const states = new Map<string, CardState>([['t-L1-01-q01', { due: 0, fsrs: '{}' }]]);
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

  it('returns [] when nothing is eligible', () => {
    const b = bundle([card('t', 'L1', 1, 1), card('t', 'L2', 1, 1, ['learn'])]);
    expect(buildSession(b, [{ track: 't', goal: 'polish', position: 0 }], none, DAY, TZ)).toEqual([]);
    expect(buildSession(b, [], none, DAY, TZ)).toEqual([]);
    expect(buildSession(b, [{ track: 'other', goal: 'learn', position: 0 }], none, DAY, TZ)).toEqual([]);
  });
});
