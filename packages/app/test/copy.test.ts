import { describe, expect, it } from 'vitest';
import { COPY, copyFor, fill, isSkin, labelFontFor, type CopyKey } from '../src/copy';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const KEYS_006: CopyKey[] = [
  'door.pro.title', 'door.pro.body', 'door.team.title', 'door.team.body', 'door.more', 'door.soon', 'door.invite',
  'door.sent', 'door.hide', 'field.errEmail', 'work.title', 'work.reason', 'work.placeholder', 'work.save', 'work.skip',
  'work.errFree', 'account.work', 'account.workNone',
];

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

  it('hold the 18 keys of 006, Plain free of shell words, both free of upsell words (006 SC-010, FR-016)', () => {
    expect(KEYS_006).toHaveLength(18);
    for (const key of KEYS_006) {
      expect(COPY.terminal[key], key).not.toBe('');
      expect(COPY.plain[key], key).not.toBe('');
      for (const word of ['✔', 'exit', 'pts', 'uptime', 'queued']) expect(COPY.plain[key], `${key} (plain)`).not.toContain(word);
      for (const word of ['!', 'Unlock', 'Upgrade', 'Premium']) {
        expect(COPY.terminal[key], `${key} (terminal)`).not.toContain(word);
        expect(COPY.plain[key], `${key} (plain)`).not.toContain(word);
      }
    }
  });

  it('recognises only the two skins', () => {
    expect(isSkin('terminal')).toBe(true);
    expect(isSkin('plain')).toBe(true);
    expect(isSkin('dark')).toBe(false);
    expect(isSkin(null)).toBe(false);
  });
});
