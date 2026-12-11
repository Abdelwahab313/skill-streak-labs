#!/usr/bin/env node
// Raw design values in the site (018 FR-002), by the web's rules (014 FR-025). Scans src/**/*.css
// except the generated src/styles/tokens.css, and in each src/**/*.astro: every <style> block as
// CSS; the front matter and every <script> block as TypeScript; and in the template, every
// style="" attribute and the colour and length of SVG presentation attributes.
// Prints `file:line: rule (match)`; exits 1 on any finding.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkSource } from '../../web/scripts/check-raw-values.mjs';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(SITE, '../..');

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const blank = (s) => s.replace(/[^\n]/g, ' ');

/**
 * The web's CSS check reads one line at a time, so a value on the lines after its property is
 * never seen. This folds each declaration onto its first line and puts the newlines back after
 * it, so every later line keeps its number and a finding is reported on the declaration's line.
 */
export function foldDeclarations(css) {
  return css.replace(/([\w-]+\s*:)([^;{}]*\n[^;{}]*)(;|(?=\}))/g, (_, prop, value, end) => {
    const lines = value.split('\n').length - 1;
    return `${prop}${value.replace(/\s*\n\s*/g, ' ')}${end}${'\n'.repeat(lines)}`;
  });
}

/** The parts of an .astro file as `{ kind, text, line }`, `line` being the part's first line in the file. */
export function astroParts(text) {
  const parts = [];
  let template = text;
  const front = /^\s*---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (front) {
    parts.push({ kind: 'ts', text: front[1], line: lineOf(text, front.index + front[0].indexOf(front[1])) });
    template = blank(front[0]) + template.slice(front[0].length);
  }
  for (const m of text.matchAll(/<(style|script)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
    parts.push({ kind: m[1].toLowerCase() === 'style' ? 'css' : 'ts', text: m[2], line: lineOf(text, m.index + m[0].indexOf(m[2])) });
    template = template.slice(0, m.index) + blank(m[0]) + template.slice(m.index + m[0].length);
  }
  parts.push({ kind: 'template', text: template, line: 1 });
  return parts;
}

const PRESENTATION = /\b(fill|stroke|color|stop-color|flood-color|stroke-width|font-size)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(["'`])([^"'`]*)\4\s*\})/gi;
const STYLE_ATTR = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

/** Findings in an .astro template: inline styles, and raw colours or lengths in SVG presentation attributes. */
function checkTemplate(text, options) {
  const found = [];
  for (const m of text.matchAll(STYLE_ATTR)) {
    found.push({ line: lineOf(text, m.index), rule: 'style', match: m[0].slice(0, 60) });
  }
  for (const m of text.matchAll(PRESENTATION)) {
    const value = m[2] ?? m[3] ?? m[5] ?? '';
    for (const f of checkSource(`x { ${m[1].toLowerCase()}: ${value}; }`, 'attr.css', options)) {
      found.push({ line: lineOf(text, m.index), rule: f.rule, match: f.match });
    }
  }
  return found;
}

/** Findings for one site file as `{ line, rule, match }`. */
export function checkFile(text, file, options) {
  if (file.endsWith('.css')) return checkSource(foldDeclarations(text), file, options);
  if (!file.endsWith('.astro')) return [];
  return astroParts(text)
    .flatMap((p) => {
      if (p.kind === 'template') return checkTemplate(p.text, options);
      const found = p.kind === 'css' ? checkSource(foldDeclarations(p.text), 'part.css', options) : checkSource(p.text, 'part.ts', options);
      return found.map((f) => ({ ...f, line: f.line + p.line - 1 }));
    })
    .sort((a, b) => a.line - b.line);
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
