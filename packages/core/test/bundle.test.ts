import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle } from '../src/bundle';

const bundle: Bundle = JSON.parse(
  readFileSync(new URL('../../../apps/mobile/assets/content.json', import.meta.url), 'utf8'),
);
const { cards } = bundle;

describe('content bundle', () => {
  it('holds 4,417 cards with unique ids', () => {
    expect(cards).toHaveLength(4417);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
  });

  it('gives every options card 4 options and a key in A-D', () => {
    const bad = cards
      .filter((c) => c.input === 'options')
      .filter((c) => c.options?.length !== 4 || !/^[A-D]$/.test(c.answer.key ?? ''))
      .map((c) => c.id);
    expect(bad).toEqual([]);
  });

  it('keys every order card with a permutation of its step letters', () => {
    const bad = cards
      .filter((c) => c.input === 'order')
      .filter((c) => {
        const letters = 'ABCDEFGHIJ'.slice(0, c.steps?.length ?? 0).split('');
        const key = (c.answer.key ?? '').split(', ');
        return key.slice().sort().join() !== letters.join();
      })
      .map((c) => c.id);
    expect(bad).toEqual([]);
  });

  it('gives every typed card at least one accepted value', () => {
    const bad = cards
      .filter((c) => c.input === 'typed')
      .filter((c) => !c.answer.accepted?.length || c.answer.accepted.some((a) => a === ''))
      .map((c) => c.id);
    expect(bad).toEqual([]);
  });
});
