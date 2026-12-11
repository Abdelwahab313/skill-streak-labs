// 018 SC-001, FR-005, FR-007: nothing of the earlier design is left in the site's source, the
// fonts are the design's, and the favicon is the web client's file.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url));
const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
const sources = files(join(site, 'src')).map((path) => ({ path, text: readFileSync(path, 'utf8') }));

test('no value or font of the earlier design remains in src', () => {
  const earlier = [/#040506/i, /#3dd68c/i, /#0d0e12/i, /#13151b/i, /#1f2128/i, /#e6e7eb/i, /#8a8f98/i, /#5c616b/i, /#ff6363/i, /#f5a623/i, /\bInter\b/, /JetBrains/i, /@fontsource\/(inter|jetbrains-mono)/, /exit 0/, /\buptime\b/i];
  for (const { path, text } of sources) {
    for (const pattern of earlier) assert.ok(!pattern.test(text), `${path} matches ${pattern}`);
  }
});

test('the site depends on the design\'s two font packages and no other', () => {
  const deps = Object.keys(JSON.parse(readFileSync(join(site, 'package.json'), 'utf8')).dependencies).filter((d) => d.startsWith('@fontsource/'));
  assert.deepEqual(deps.sort(), ['@fontsource/ibm-plex-mono', '@fontsource/schibsted-grotesk']);
});

test('fonts.css declares six faces, all optional, and the layout preloads four', () => {
  const fonts = readFileSync(join(site, 'src/styles/fonts.css'), 'utf8');
  assert.equal(fonts.split('@font-face').length - 1, 6);
  assert.equal(fonts.split('font-display: optional;').length - 1, 6);
  const base = readFileSync(join(site, 'src/layouts/Base.astro'), 'utf8');
  assert.equal(/const preloadFonts = \[([^\]]*)\]/.exec(base)[1].split(',').length, 4);
});

test('the favicon is the web client\'s tally mark', () => {
  const web = readFileSync(join(site, '../web/public/favicon.svg'), 'utf8');
  assert.equal(readFileSync(join(site, 'public/favicon.svg'), 'utf8'), web);
});
