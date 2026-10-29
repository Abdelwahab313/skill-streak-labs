import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle, Card } from '../src/bundle';
import { grade } from '../src/grade';

const { cards }: Bundle = JSON.parse(
  readFileSync(new URL('../../../apps/mobile/assets/content.json', import.meta.url), 'utf8'),
);
const first = (input: Card['input']) => cards.find((c) => c.input === input)!;

describe('grade', () => {
  it('passes the key and fails another letter on an options card', () => {
    const card = first('options');
    const wrong = 'ABCD'.replace(card.answer.key!, '')[0];
    expect(grade(card, card.answer.key!)).toBe('pass');
    expect(grade(card, wrong)).toBe('fail');
  });

  it('needs the exact sequence on an order card', () => {
    const card = first('order');
    const reversed = card.answer.key!.split(', ').reverse().join(', ');
    expect(grade(card, card.answer.key!)).toBe('pass');
    expect(grade(card, reversed)).toBe('fail');
  });

  it('fails a typed answer that is not accepted', () => {
    const card = first('typed');
    expect(grade(card, card.answer.accepted![0])).toBe('pass');
    expect(grade(card, 'definitely not the answer')).toBe('fail');
  });

  // US3 AS1: whitespace differences only never count as wrong.
  it('ignores whitespace-only differences in a typed answer (US3 AS1)', () => {
    const card: Card = { ...first('typed'), answer: { accepted: ['restartPolicy: Always'] } };
    expect(grade(card, 'restartPolicy:  Always ')).toBe('pass');
    expect(grade(card, ' restartPolicy:\tAlways')).toBe('pass');
    expect(grade(card, 'restartPolicy: always')).toBe('fail');
  });

  // 014 FR-032: one pair of matching outer quotes or backticks is ignored, on both sides.
  it('ignores one pair of matching outer quotes or backticks (014 FR-032)', () => {
    const typed = (accepted: string[]): Card => ({ ...first('typed'), answer: { accepted } });
    expect(grade(typed(['a b']), '"a b"')).toBe('pass');
    expect(grade(typed(['a b']), "'a b'")).toBe('pass');
    expect(grade(typed(['a b']), ' " a  b " ')).toBe('pass');
    expect(grade(typed(['x']), '`x`')).toBe('pass');
    expect(grade(typed(['"a b"']), 'a b')).toBe('pass');
    expect(grade(typed(['`kubectl get pods`']), '"kubectl get pods"')).toBe('pass');
  });

  it('keeps inner quotes, mismatched quotes and a second pair (014 FR-032)', () => {
    const typed = (accepted: string[]): Card => ({ ...first('typed'), answer: { accepted } });
    expect(grade(typed(['say "hi"']), 'say "hi"')).toBe('pass');
    expect(grade(typed(['say "hi"']), 'say hi')).toBe('fail');
    expect(grade(typed(['x']), '"x`')).toBe('fail');
    expect(grade(typed(['x']), '"x')).toBe('fail');
    expect(grade(typed(['x']), '""x""')).toBe('fail');
    expect(grade(typed(['"']), '"')).toBe('pass');
  });

  // US3 AS2: any listed variant passes, on a named card and across the whole bundle.
  it('passes every listed accepted variant of a typed card (US3 AS2)', () => {
    const card = cards.find((c) => c.id === 'ai-fundamentals-L1-01-what-is-ml-q08')!;
    expect(card.input).toBe('typed');
    expect(card.answer.accepted).toEqual(['-n_test', '80', 'len(X) - n_test']);
    for (const variant of card.answer.accepted!) expect(grade(card, variant)).toBe('pass');

    const failing = cards
      .filter((c) => c.input === 'typed')
      .flatMap((c) => c.answer.accepted!.filter((v) => grade(c, v) !== 'pass').map((v) => `${c.id}: ${v}`));
    expect(failing).toEqual([]);
  });

  // US3 AS4: a reveal card is graded by the learner.
  it("returns the learner's own grade on a reveal card", () => {
    const card = first('reveal');
    expect(grade(card, 'pass')).toBe('pass');
    expect(grade(card, 'fail')).toBe('fail');
  });

  it('grades every auto-graded card in the bundle by its own key as pass (SC-002)', () => {
    const failing = cards
      .filter((c) => c.input !== 'reveal')
      .filter((c) => grade(c, c.input === 'typed' ? c.answer.accepted![0] : c.answer.key!) !== 'pass')
      .map((c) => c.id);
    expect(cards.filter((c) => c.input !== 'reveal')).toHaveLength(3024 + 253 + 575);
    expect(failing).toEqual([]);
  });
});
