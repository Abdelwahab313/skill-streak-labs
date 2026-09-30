// @vitest-environment node
// FR-005 / SC-007: the committed tokens.css equals a fresh generation from docs/design/tokens.json.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../../../../scripts/design-tokens-to-css.mjs', import.meta.url));
const committed = fileURLToPath(new URL('../../src/styles/tokens.css', import.meta.url));

describe('tokens.css', () => {
  it('equals a fresh generation from tokens.json', () => {
    const fresh = execFileSync(process.execPath, [script, '--print'], { encoding: 'utf8' });
    expect(readFileSync(committed, 'utf8')).toBe(fresh);
  });

  it('has one variable per leaf, the skin blocks and the reduced-motion block', () => {
    const css = readFileSync(committed, 'utf8');
    const leaves = 15 + 2 + 19 * 4 + 1 + 13 + 4 + 1 + 7; // colours, fonts, roles, codeEntry tracking, space, radius, ring, motion minus transitionRange
    expect(css.match(/^ {2}--/gm)?.length).toBe(leaves + 2);
    expect(css).toContain('[data-skin="terminal"] {\n  --font-label: var(--font-mono);');
    expect(css).toContain('[data-skin="plain"] {\n  --font-label: var(--font-sans);');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('--motion-payoff-dots-end: 0.4;');
    expect(css).toContain('--type-code-entry-tracking: 6px;');
    expect(css.startsWith('/* Generated from docs/design/tokens.json')).toBe(true);
  });

  it('refuses a source that fails the structural check, naming the path', () => {
    const bad = fileURLToPath(new URL('./bad-tokens.json', import.meta.url));
    const r = spawnSync(process.execPath, [script, '--print', bad], { encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('color.canvas');
  });
});
