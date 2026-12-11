// 018 FR-001, FR-011: the committed site stylesheet equals a fresh generation from
// docs/design/tokens.json, and follows the device's appearance with no [data-appearance] selector.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../../scripts/design-tokens-to-css.mjs', import.meta.url));
const committed = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = JSON.parse(readFileSync(new URL('../../../docs/design/tokens.json', import.meta.url), 'utf8'));

test('tokens.css equals a fresh generation', () => {
  const fresh = execFileSync(process.execPath, [script, '--target', 'site', '--print'], { encoding: 'utf8' });
  assert.equal(committed, fresh);
});

test('colours follow prefers-color-scheme, light by default, with no appearance attribute', () => {
  assert.ok(!committed.includes('data-appearance'));
  assert.ok(committed.includes(`:root {\n  color-scheme: light;\n  --color-canvas: ${tokens.color.light.canvas};`));
  assert.ok(committed.includes(`@media (prefers-color-scheme: dark) {\n  :root {\n    color-scheme: dark;\n    --color-canvas: ${tokens.color.dark.canvas};`));
});

test('every colour token is declared once per appearance', () => {
  for (const name of Object.keys(tokens.color.dark)) {
    assert.equal(committed.split(`--color-${name}:`).length - 1, 2, name);
  }
});
