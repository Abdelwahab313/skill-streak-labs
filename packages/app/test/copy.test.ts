import { describe, expect, it } from 'vitest';
import { COPY, copyFor, fill, isSkin, labelFontFor } from '../src/copy';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('copy maps', () => {
  it('have identical key sets (FR-012, US4 AS4)', () => {
    const t = Object.keys(COPY.terminal).sort();
    const p = Object.keys(COPY.plain).sort();
    expect(p).toEqual(t);
    expect(t.length).toBeGreaterThan(80);
  });

  it('use the same placeholders per key', () => {
    for (const key of Object.keys(COPY.terminal) as (keyof typeof COPY.terminal)[]) {
      expect(placeholders(COPY.plain[key]), key).toEqual(placeholders(COPY.terminal[key]));
    }
  });

  it('differ where the skin is supposed to show', () => {
    expect(copyFor('terminal')['verdict.fail']).toBe('fail');
    expect(copyFor('plain')['verdict.fail']).toBe('incorrect');
    expect(copyFor('terminal')['done.seal']).toBe('✔ exit 0');
    expect(copyFor('plain')['done.seal']).toBe('Done');
    expect(labelFontFor('terminal')).toBe('mono');
    expect(labelFontFor('plain')).toBe('sans');
  });

  it('fills placeholders and leaves unknown ones visible', () => {
    expect(fill('a {n} b', { n: 2 })).toBe('a 2 b');
    expect(fill('{n} / {n}', { n: 3 })).toBe('3 / 3');
    expect(fill('x {missing}', {})).toBe('x {missing}');
  });

  it('recognises only the two skins', () => {
    expect(isSkin('terminal')).toBe(true);
    expect(isSkin('plain')).toBe(true);
    expect(isSkin('dark')).toBe(false);
    expect(isSkin(null)).toBe(false);
  });
});
