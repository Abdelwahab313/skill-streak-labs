// @vitest-environment node
// 014 FR-002, FR-003: the committed tokens.css equals a fresh generation from docs/design/tokens.json.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../../../../scripts/design-tokens-to-css.mjs', import.meta.url));
const committed = fileURLToPath(new URL('../../src/styles/tokens.css', import.meta.url));

describe('tokens.css', () => {
  it('equals a fresh generation from tokens.json', () => {
    const fresh = execFileSync(process.execPath, [script, '--print'], { encoding: 'utf8' });
    expect(readFileSync(committed, 'utf8')).toBe(fresh);
  });

  it('has one variable per token, both appearance blocks, the system, web and reduced-motion blocks', () => {
    const css = readFileSync(committed, 'utf8');
    const t = JSON.parse(readFileSync(new URL('../../../../docs/design/tokens.json', import.meta.url), 'utf8'));
    const roles = Object.values(t.type) as { case?: string; measure?: number; web?: unknown }[];
    const shared =
      2 +
      roles.length * 5 +
      roles.filter((r) => r.case).length +
      roles.filter((r) => r.measure).length +
      Object.keys(t.space).length +
      5 +
      Object.keys(t.size).length +
      Object.keys(t.radius).length +
      Object.keys(t.motion.easing).length +
      Object.keys(t.motion.duration).length * 3;
    const colours = Object.keys(t.color.dark).length;
    expect(css.match(/^ {2}--/gm)?.length).toBe(shared + 2 * colours);
    expect(css).toContain(':root[data-appearance="dark"] {\n  color-scheme: dark;');
    expect(css).toContain(':root[data-appearance="light"] {\n  color-scheme: light;');
    expect(css).toContain('@media (prefers-color-scheme: dark) {\n  :root[data-appearance="system"] {');
    expect(css).toContain('@media (prefers-color-scheme: light) {\n  :root[data-appearance="system"] {');
    expect(css).toContain(`@media (min-width: ${t.layout.breakpoint}px) {`);
    expect(css).toContain('@media (prefers-reduced-motion: reduce) {');
    expect(css).toContain(`--color-focus: ${t.color.dark.focus};`);
    expect(css).toContain(`--color-focus: ${t.color.light.focus};`);
    expect(css).toContain('--motion-verdict: 120ms;');
    expect(css).toContain('--motion-press: 0ms;');
    expect(css.startsWith('/* Generated from docs/design/tokens.json')).toBe(true);
  });

  it('refuses a source that fails the structural check, naming the path', () => {
    const bad = fileURLToPath(new URL('./bad-tokens.json', import.meta.url));
    const r = spawnSync(process.execPath, [script, '--print', bad], { encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('color.dark.canvas');
  });
});

describe('tokens.schema.json (014 FR-002)', () => {
  const source = fileURLToPath(new URL('../../../../docs/design/tokens.json', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'ss-tokens-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  function generate(mutate: (t: Record<string, any>) => void) {
    const tokens = JSON.parse(readFileSync(source, 'utf8'));
    mutate(tokens);
    const path = join(dir, `${Math.random().toString(36).slice(2)}.json`);
    writeFileSync(path, JSON.stringify(tokens));
    return spawnSync(process.execPath, [script, '--print', path], { encoding: 'utf8' });
  }

  it('accepts docs/design/tokens.json', () => {
    expect(generate(() => {}).status).toBe(0);
  });

  it('refuses a colour present in one appearance only', () => {
    const r = generate((t) => (t.color.dark.extra = '#000000'));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('color.light.extra');
  });

  it('refuses an unknown top-level key', () => {
    const r = generate((t) => (t.skins = {}));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('skins');
  });

  it('refuses a weight the font block does not list', () => {
    const r = generate((t) => (t.type.label.weight = 800));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('type.label.weight');
  });
});
