// 018 FR-002, User Story 3: the site holds no raw design value, and the check names the line of one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { astroParts, checkFile, run } from '../scripts/check-raw-values.mjs';

test('src has no raw design value', () => {
  assert.deepEqual(run(), []);
});

test('a raw colour, length, duration and easing in an .astro style block are found with their lines', () => {
  const text = readFileSync(new URL('./fixtures/raw.astro', import.meta.url), 'utf8');
  const found = checkFile(text, 'test/fixtures/raw.astro', { breakpoints: [900] }).map((f) => `${f.line}: ${f.rule} (${f.match})`);
  assert.deepEqual(found, ['9: colour (#3dd68c)', '10: length (13px)', '11: duration (150ms)', '11: easing (ease)']);
});

test('an .astro file splits into front matter, style and script parts', () => {
  const parts = astroParts('---\nconst a = 1;\n---\n<p></p>\n<script>\n  const b = 2;\n</script>\n<style>\n  p { margin: 0; }\n</style>\n');
  assert.deepEqual(parts.map((p) => [p.kind, p.line]), [['ts', 2], ['ts', 5], ['css', 8]]);
});
