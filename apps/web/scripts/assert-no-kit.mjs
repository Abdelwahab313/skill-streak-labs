#!/usr/bin/env node
// 014 FR-021, SC-003: a production build carries no /kit code. Greps every file under dist/ for the
// kit marker and the screen-state path; exits 1 and names the files when either is found.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const NEEDLES = ['ss-kit-7f3a', '/kit/screen'];

const hits = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name))
  .filter((path) => {
    const text = readFileSync(path, 'latin1');
    return NEEDLES.some((n) => text.includes(n));
  });

console.log(`kit absent: ${hits.length} files`);
if (hits.length > 0) {
  for (const path of hits) console.error(`  ${relative(DIST, path)}`);
  process.exit(1);
}
