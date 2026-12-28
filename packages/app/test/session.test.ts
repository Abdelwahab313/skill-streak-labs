// The session reducer and its selectors, with no renderer (spec FR-003, FR-007, FR-008).
import type { Card } from 'core';
import { describe, expect, it } from 'vitest';
import {
  canCheck, canOverrule, initSession, keyToEvent, reduceSession, responseOf, shuffledOrder,
  type SessionEvent, type SessionState,
} from '../src/flows/session';
import type { Review } from '../src/ports';

const p = (t: string) => [{ p: [{ t }] }];
const base = { track: 'go', level: 'L2', lesson: 1, q: 1, stem: p('stem'), why: p('because') } satisfies Partial<Card>;

const options: Card = { ...base, id: 'go-L2-01-q01', format: 'mcq', input: 'options', options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'B' } };
const order: Card = { ...base, id: 'go-L2-02-q03', format: 'order-steps', input: 'order', steps: [p('1'), p('2'), p('3'), p('4'), p('5')], answer: { key: 'B, D, A, E, C' } };
const typed: Card = { ...base, id: 'k8s-L2-03-q02', format: 'cloze-config', input: 'typed', answer: { accepted: ['restartPolicy: Always'] } };
const reveal: Card = { ...base, id: 'go-L3-01-q05', format: 'command-recall', input: 'reveal', answer: { reveal: p('go test ./...') } };

const cards = new Map([options, order, typed, reveal].map((c) => [c.id, c]));
const ids = [options.id, order.id, typed.id, reveal.id];
const DAY = '2026-09-27';
const NOW = 1_000;

const review = (cardId: string, over: Partial<Review> = {}): Review => ({
  id: 1, cardId, localDay: DAY, answeredAt: 0, verdict: 'pass', overruled: false, selfGraded: false, msTaken: 0, cardBefore: null, xp: 2, ...over,
});

function run(state: SessionState, ...events: SessionEvent[]): SessionState {
  return events.reduce((s, e) => reduceSession(s, e, cards), state);
}

const fresh = () => initSession(ids, [], cards, NOW);
const checked = (verdict: 'pass' | 'fail', response: string): SessionEvent => ({ type: 'checked', verdict, response, reviewId: 7 });

describe('initSession', () => {
  it('starts at the first card without a review and seeds the dots (001 US4 AS1)', () => {
    const s = initSession(ids, [review(options.id, { verdict: 'fail', xp: 1 }), review(order.id, { verdict: 'fail', overruled: true, xp: 1 })], cards, NOW);
    expect(s.index).toBe(2);
    expect(s.verdicts).toEqual(['fail', 'pass', null, null]);
    expect(s.phase).toBe('selecting');
    expect(s.response).toEqual({ input: 'typed', text: '' });
    expect(s.shownAt).toBe(NOW);
  });

  it('is -1 when every card has a review', () => {
    expect(initSession(ids, ids.map((id) => review(id)), cards, NOW).index).toBe(-1);
  });
});

describe('options card', () => {
  it('cannot check with nothing selected (US1 AS1)', () => {
    const s = fresh();
    expect(responseOf(s, options)).toBeNull();
    expect(canCheck(s, options)).toBe(false);
  });

  it('lets the selection change before Check (US1 AS2)', () => {
    const s = run(fresh(), { type: 'select', letter: 'A' }, { type: 'select', letter: 'C' });
    expect(s.response).toEqual({ input: 'options', chosen: 'C' });
    expect(s.phase).toBe('selecting');
    expect(s.answered).toBeNull();
    expect(canCheck(s, options)).toBe(true);
    expect(responseOf(s, options)).toBe('C');
  });

  it('moves to checked with the verdict dot set, and ignores a second checked (edge: double Check)', () => {
    const s1 = run(fresh(), { type: 'select', letter: 'C' }, checked('fail', 'C'));
    expect(s1.phase).toBe('checked');
    expect(s1.verdicts[0]).toBe('fail');
    expect(s1.answered).toEqual({ verdict: 'fail', response: 'C', reviewId: 7 });
    const s2 = run(s1, { type: 'checked', verdict: 'pass', response: 'B', reviewId: 8 });
    expect(s2).toBe(s1);
  });

  it('ignores select after Check', () => {
    const s = run(fresh(), { type: 'select', letter: 'C' }, checked('fail', 'C'), { type: 'select', letter: 'A' });
    expect(s.response).toEqual({ input: 'options', chosen: 'C' });
  });

  it('next resets the response for the next card and moves shownAt', () => {
    const s = run(fresh(), { type: 'select', letter: 'B' }, checked('pass', 'B'), { type: 'next', now: 5_000 });
    expect(s.index).toBe(1);
    expect(s.phase).toBe('selecting');
    expect(s.response).toEqual({ input: 'order', placed: [] });
    expect(s.answered).toBeNull();
    expect(s.shownAt).toBe(5_000);
  });

  it('next is ignored while selecting', () => {
    const s = fresh();
    expect(run(s, { type: 'next', now: 5 })).toBe(s);
  });

  it('next after the last card gives index -1', () => {
    const s = initSession([reveal.id], [], cards, NOW);
    const done = run(s, { type: 'reveal' }, checked('pass', 'pass'), { type: 'next', now: 9 });
    expect(done.index).toBe(-1);
  });
});

describe('order card', () => {
  const start = () => run(fresh(), { type: 'select', letter: 'B' }, checked('pass', 'B'), { type: 'next', now: 2 });

  it('places steps, refuses a placed step, and checks only when complete (US1 AS4)', () => {
    let s = run(start(), { type: 'place', index: 1 }, { type: 'place', index: 3 }, { type: 'place', index: 1 });
    expect(s.response).toEqual({ input: 'order', placed: [1, 3] });
    expect(canCheck(s, order)).toBe(false);
    s = run(s, { type: 'place', index: 0 }, { type: 'place', index: 4 });
    expect(canCheck(s, order)).toBe(false);
    s = run(s, { type: 'place', index: 2 });
    expect(canCheck(s, order)).toBe(true);
    expect(responseOf(s, order)).toBe('B, D, A, E, C');
    s = run(s, { type: 'undo' });
    expect(canCheck(s, order)).toBe(false);
    expect(responseOf(s, order)).toBeNull();
  });

  it('unplace returns one placed step to the pool and keeps the others in order (014 FR-035)', () => {
    let s = run(start(), { type: 'place', index: 1 }, { type: 'place', index: 3 }, { type: 'place', index: 0 });
    s = run(s, { type: 'unplace', index: 3 });
    expect(s.response).toEqual({ input: 'order', placed: [1, 0] });
    expect(run(s, { type: 'unplace', index: 4 })).toBe(s);
  });

  it('undo with nothing placed is a no-op', () => {
    const s = start();
    expect(run(s, { type: 'undo' })).toBe(s);
  });

  it('shuffledOrder is a stable permutation per card id (001 T017)', () => {
    const a = shuffledOrder(order.id, 5);
    expect(shuffledOrder(order.id, 5)).toEqual(a);
    expect([...a].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(shuffledOrder('other-id', 5)).not.toEqual(a);
  });
});

describe('typed card', () => {
  const start = () => initSession([typed.id], [], cards, NOW);

  it('normalises whitespace and needs non-empty text', () => {
    expect(canCheck(run(start(), { type: 'type', text: '   ' }), typed)).toBe(false);
    const s = run(start(), { type: 'type', text: '  restartPolicy:   Always ' });
    expect(responseOf(s, typed)).toBe('restartPolicy: Always');
    expect(canCheck(s, typed)).toBe(true);
  });

  it('can be overruled only as a fail with a review id, once (001 FR-005)', () => {
    const s = run(start(), { type: 'type', text: 'x' }, checked('fail', 'x'));
    expect(canOverrule(s, typed)).toBe(true);
    const o = run(s, { type: 'overruled' });
    expect(o.verdicts[0]).toBe('pass');
    expect(o.answered?.verdict).toBe('pass');
    expect(canOverrule(o, typed)).toBe(false);
    expect(canOverrule(run(start(), { type: 'type', text: 'x' }, { type: 'checked', verdict: 'fail', response: 'x', reviewId: null }), typed)).toBe(false);
  });

  it('cannot overrule an options fail', () => {
    expect(canOverrule(run(fresh(), { type: 'select', letter: 'C' }, checked('fail', 'C')), options)).toBe(false);
  });
});

describe('reveal card', () => {
  const start = () => initSession([reveal.id], [], cards, NOW);

  it('needs reveal before a self-grade and never checks by itself', () => {
    const s = start();
    expect(canCheck(s, reveal)).toBe(false);
    const r = run(s, { type: 'reveal' });
    expect(r.response).toEqual({ input: 'reveal', revealed: true });
    expect(canCheck(r, reveal)).toBe(false);
    expect(responseOf(r, reveal)).toBeNull();
  });
});

describe('keyToEvent (FR-008)', () => {
  it('maps digits to options and Enter to check or next', () => {
    const s = fresh();
    expect(keyToEvent('2', s, options)).toEqual({ type: 'select', letter: 'B' });
    expect(keyToEvent('5', s, options)).toBeNull();
    expect(keyToEvent('Enter', s, options)).toBeNull();
    const sel = run(s, { type: 'select', letter: 'B' });
    expect(keyToEvent('Enter', sel, options)).toEqual({ type: 'check' });
    const chk = run(sel, checked('pass', 'B'));
    expect(keyToEvent('Enter', chk, options)).toEqual({ type: 'next' });
    expect(keyToEvent('1', chk, options)).toBeNull();
    expect(keyToEvent('x', s, options)).toBeNull();
  });

  it('maps digits to the displayed step position and Backspace to undo on an order card', () => {
    const s = run(fresh(), { type: 'select', letter: 'B' }, checked('pass', 'B'), { type: 'next', now: 2 });
    const display = shuffledOrder(order.id, 5);
    expect(keyToEvent('1', s, order)).toEqual({ type: 'place', index: display[0] });
    expect(keyToEvent('6', s, order)).toBeNull();
    expect(keyToEvent('Backspace', s, order)).toBeNull();
    const placed = run(s, { type: 'place', index: display[0]! });
    expect(keyToEvent('1', placed, order)).toBeNull();
    expect(keyToEvent('Backspace', placed, order)).toEqual({ type: 'undo' });
  });

  it('ignores digits on a typed card and reveals then checks on a reveal card', () => {
    expect(keyToEvent('1', initSession([typed.id], [], cards, NOW), typed)).toBeNull();
    const r = initSession([reveal.id], [], cards, NOW);
    expect(keyToEvent('Enter', r, reveal)).toEqual({ type: 'reveal' });
    expect(keyToEvent('Enter', run(r, { type: 'reveal' }), reveal)).toBeNull();
  });
});
