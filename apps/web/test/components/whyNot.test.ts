// 014 FR-030: "Why not {pick}" comes first. whyNotFor splits a letter-prefixed list into the pick's item
// and the others; any other shape stays whole as "rest".
import type { Block, Card } from 'core';
import { describe, expect, it } from 'vitest';
import { whyNotFor } from '../../src/components/whyNot';

const p = (t: string): Block[] => [{ p: [{ t }] }];
const base = { id: 'go-L2-01-q01', track: 'go', level: 'L2', lesson: 1, q: 1, format: 'mcq', input: 'options', stem: p('stem'), why: p('why'), answer: { key: 'A' } } satisfies Card;
const listed: Card = {
  ...base,
  whyNot: [{ ul: [[{ t: 'B) Louder is not clearer.' }], [{ t: 'C) Only ' }, { c: 'location' }, { t: ' is required.' }], [{ t: 'D) Threats do nothing.' }]] }],
};

describe('whyNotFor (014 FR-030)', () => {
  it('a letter-prefixed list: the pick first, the others kept in letter order, prefixes stripped', () => {
    const split = whyNotFor(listed, 'C');
    expect(split.mine).toEqual({ letter: 'C', spans: [{ t: 'Only ' }, { c: 'location' }, { t: ' is required.' }] });
    expect(split.items.map((i) => i.letter)).toEqual(['B', 'C', 'D']);
    expect(split.items[0]!.spans).toEqual([{ t: 'Louder is not clearer.' }]);
    expect(split.rest).toEqual([]);
  });

  it('a whyNot that is not one letter-prefixed list stays whole in rest', () => {
    const prose: Card = { ...base, whyNot: p('None of the others hold.') };
    expect(whyNotFor(prose, 'B')).toEqual({ mine: null, items: [], rest: p('None of the others hold.') });
    const mixed: Card = { ...base, whyNot: [{ ul: [[{ t: 'B) one' }], [{ t: 'no prefix' }]] }] };
    expect(whyNotFor(mixed, 'B')).toEqual({ mine: null, items: [], rest: mixed.whyNot });
  });

  it('a missing pick, a pick that is the answer, or no whyNot gives no "mine"', () => {
    expect(whyNotFor(listed, null).mine).toBeNull();
    expect(whyNotFor(listed, null).items).toHaveLength(3);
    expect(whyNotFor(listed, 'A').mine).toBeNull();
    expect(whyNotFor({ ...base, whyNot: undefined }, 'B')).toEqual({ mine: null, items: [], rest: [] });
  });
});
