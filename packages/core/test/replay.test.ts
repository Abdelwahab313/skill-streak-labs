import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { schedule } from '../src/fsrs';
import { type ReplayReview, replay } from '../src/replay';

interface FixtureReview {
  uid: string;
  card_id: string;
  answered_at: number;
  verdict: 'pass' | 'fail';
  overruled: 0 | 1;
  overruled_at: number | null;
  card_before: string | null;
}

const fixture: {
  reviews: FixtureReview[];
  expected: { card_states: Record<string, { track: string; due: number; fsrs: string }> };
} = JSON.parse(readFileSync(new URL('../../../api/testdata/history-30d.json', import.meta.url), 'utf8'));

const toReplay = (r: FixtureReview): ReplayReview => ({
  uid: r.uid,
  cardId: r.card_id,
  verdict: r.verdict,
  answeredAt: r.answered_at,
  overruled: r.overruled === 1,
  overruledAt: r.overruled_at,
});

// A card as the device stores it: JSON with ISO date strings.
const stored = (card: unknown) => JSON.parse(JSON.stringify(card));

describe('replay', () => {
  it('rebuilds the fixture card states from its reviews (SC-001, FR-011)', () => {
    expect(fixture.reviews.some((r) => r.overruled === 1)).toBe(true);
    const { cards } = replay(fixture.reviews.map(toReplay));
    const expected = fixture.expected.card_states;
    expect([...cards.keys()].sort()).toEqual(Object.keys(expected).sort());
    for (const [id, card] of cards) {
      expect(stored(card), id).toEqual(JSON.parse(expected[id].fsrs));
      expect(card.due.getTime(), id).toBe(expected[id].due);
    }
  });

  it('gives the card before each review, null for a first review', () => {
    const { before } = replay(fixture.reviews.map(toReplay));
    for (const r of fixture.reviews) {
      const b = before.get(r.uid);
      expect(b === null ? null : stored(b), r.uid).toEqual(r.card_before === null ? null : JSON.parse(r.card_before));
    }
  });

  it('does not depend on input order', () => {
    const reversed = [...fixture.reviews].reverse().map(toReplay);
    expect(stored([...replay(reversed).cards])).toEqual(stored([...replay(fixture.reviews.map(toReplay)).cards]));
  });

  const t = Date.parse('2026-10-10T09:00:00Z');

  it('replays an overruled review as pass at overruledAt', () => {
    const { cards } = replay([
      { uid: 'a', cardId: 'c', verdict: 'pass', answeredAt: t, overruled: true, overruledAt: t + 90_000 },
    ]);
    expect(stored(cards.get('c'))).toEqual(stored(schedule(null, 'pass', new Date(t + 90_000))));
    expect(stored(cards.get('c'))).not.toEqual(stored(schedule(null, 'pass', new Date(t))));
  });

  it('replays a pre-003 overrule (no overruledAt) as pass at answeredAt', () => {
    const { cards } = replay([
      { uid: 'a', cardId: 'c', verdict: 'pass', answeredAt: t, overruled: true, overruledAt: null },
    ]);
    expect(stored(cards.get('c'))).toEqual(stored(schedule(null, 'pass', new Date(t))));
  });

  it('orders reviews with the same answeredAt by uid', () => {
    const later = t + 3 * 86_400_000;
    const { cards, before } = replay([
      { uid: 'b', cardId: 'c', verdict: 'pass', answeredAt: later, overruled: false, overruledAt: null },
      { uid: 'a', cardId: 'c', verdict: 'fail', answeredAt: later, overruled: false, overruledAt: null },
      { uid: '0', cardId: 'c', verdict: 'pass', answeredAt: t, overruled: false, overruledAt: null },
    ]);
    const first = schedule(null, 'pass', new Date(t));
    const second = schedule(first, 'fail', new Date(later));
    expect(before.get('0')).toBeNull();
    expect(stored(before.get('a'))).toEqual(stored(first));
    expect(stored(before.get('b'))).toEqual(stored(second));
    expect(stored(cards.get('c'))).toEqual(stored(schedule(second, 'pass', new Date(later))));
  });
});
