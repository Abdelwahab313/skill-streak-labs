// @vitest-environment node
// FR-005 / SC-007: no colour literal and no font-size number anywhere under src/ except the
// generated tokens.css. Every value comes through a custom property.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = fileURLToPath(new URL('../../src', import.meta.url));
const BANNED: [string, RegExp][] = [
  ['hex colour', /#[0-9a-fA-F]{3,8}\b/],
  ['rgb()/rgba()', /rgba?\(/],
  ['font-size number', /font-size:\s*\d/],
  ['fontSize', /fontSize/],
];

function files(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(tsx?|css)$/.test(e.name) && e.name !== 'tokens.css')
    .map((e) => join(e.parentPath, e.name));
}

describe('apps/web/src', () => {
  it('contains no colour literal and no font-size number outside tokens.css', () => {
    const offences: string[] = [];
    for (const file of files(src)) {
      const text = readFileSync(file, 'utf8');
      for (const [what, re] of BANNED) {
        const m = re.exec(text);
        if (m) offences.push(`${file.slice(src.length + 1)}: ${what} (${m[0]})`);
      }
    }
    expect(offences).toEqual([]);
  });
});
