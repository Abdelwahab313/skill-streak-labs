// 018 FR-002, User Story 3: the site holds no raw design value, and the check names the line of one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { astroParts, checkFile, foldDeclarations, run } from '../scripts/check-raw-values.mjs';

test('src has no raw design value', () => {
  assert.deepEqual(run(), []);
});

const fixture = () => {
  const text = readFileSync(new URL('./fixtures/raw.astro', import.meta.url), 'utf8');
  return checkFile(text, 'test/fixtures/raw.astro', { breakpoints: [900] }).map((f) => `${f.line}: ${f.rule} (${f.match})`);
};

test('raw values are found in every part of an .astro file, each on its own line', () => {
  // Compared as sets per file: findings on one line come in the checker's own order.
  assert.deepEqual(fixture().sort(), [
    '3: colour (#3dd68c)', // front matter
    '6: style (style="margin: 13px")', // inline style in the template
    '7: colour (#ff0000)', // SVG presentation attributes
    '7: length (3px)',
    '10: length (14px)', // script block
    '15: colour (#3dd68c)', // style block
    '16: length (13px)',
    '17: duration (150ms)', // a declaration that runs over several lines
    '17: easing (ease)',
    '17: duration (120ms)',
    '17: easing (linear)',
    '20: length (3px)',
    '20: colour (#ff0000)',
  ].sort());
});

test('a declaration folded onto one line keeps every later line number', () => {
  const css = 'a {\n  transition:\n    opacity 1s,\n    color 2s;\n  margin: 5px;\n}\n';
  const folded = foldDeclarations(css);
  assert.equal(folded.split('\n').length, css.split('\n').length);
  assert.equal(folded.split('\n')[4].trim(), 'margin: 5px;');
});

test('an .astro file splits into front matter, script, style and template parts', () => {
  const parts = astroParts('\n---\nconst a = 1;\n---\n<p></p>\n<SCRIPT>\n  const b = 2;\n</SCRIPT>\n<style is:global>\n  p { margin: 0; }\n</style>\n');
  assert.deepEqual(parts.map((p) => [p.kind, p.line]), [['ts', 3], ['ts', 6], ['css', 9], ['template', 1]]);
});
