#!/usr/bin/env node
// Raw design values in the site (018 FR-002), by the web's rules (014 FR-025): scans src/**/*.css
// except the generated src/styles/tokens.css, and in each src/**/*.astro every <style> block as CSS
// and the front matter and every <script> block as TypeScript. Prints `file:line: rule (match)`;
// exits 1 on any finding.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkSource } from '../../web/scripts/check-raw-values.mjs';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(SITE, '../..');

/** The parts of an .astro file as `{ kind, text, line }`, `line` being the part's first line in the file. */
export function astroParts(text) {
  const parts = [];
  const lineOf = (index) => text.slice(0, index).split('\n').length;
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (front) parts.push({ kind: 'ts', text: front[1], line: 2 });
  for (const m of text.matchAll(/<(style|script)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    parts.push({ kind: m[1] === 'style' ? 'css' : 'ts', text: m[2], line: lineOf(m.index + m[0].indexOf(m[2])) });
  }
  return parts;
}

/** Findings for one site file as `{ line, rule, match }`. */
export function checkFile(text, file, options) {
  if (file.endsWith('.css')) return checkSource(text, file, options);
  if (!file.endsWith('.astro')) return [];
  return astroParts(text).flatMap((p) =>
    checkSource(p.text, p.kind === 'css' ? 'part.css' : 'part.ts', options).map((f) => ({ ...f, line: f.line + p.line - 1 })),
  );
}

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.(css|astro)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

export function run(root = join(SITE, 'src')) {
  const tokens = JSON.parse(readFileSync(join(ROOT, 'docs/design/tokens.json'), 'utf8'));
  const options = { breakpoints: [tokens.layout.breakpoint] };
  const found = [];
  for (const path of files(root).sort()) {
    const file = relative(SITE, path);
    if (file === 'src/styles/tokens.css') continue;
    for (const f of checkFile(readFileSync(path, 'utf8'), file, options)) found.push(`${file}:${f.line}: ${f.rule} (${f.match})`);
  }
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const found = run();
  for (const line of found) console.log(line);
  if (found.length > 0) {
    console.error(`${found.length} raw design value(s); use a token from docs/design/tokens.json (018 FR-002).`);
    process.exit(1);
  }
}
