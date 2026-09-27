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

  it('grades every auto-graded card in the bundle by its own key as pass (SC-002)', () => {
    const failing = cards
      .filter((c) => c.input !== 'reveal')
      .filter((c) => grade(c, c.input === 'typed' ? c.answer.accepted![0] : c.answer.key!) !== 'pass')
      .map((c) => c.id);
    expect(cards.filter((c) => c.input !== 'reveal')).toHaveLength(2737 + 236 + 549);
    expect(failing).toEqual([]);
  });
});
