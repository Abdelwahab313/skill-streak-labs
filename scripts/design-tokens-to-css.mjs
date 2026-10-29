#!/usr/bin/env node
// Writes apps/web/src/styles/tokens.css from docs/design/tokens.json (012 spec FR-005; mapping in
// specs/1-mvp/012-web-client/data-model.md "tokens.css mapping"). No dependencies.
//
//   node scripts/design-tokens-to-css.mjs            write the file
//   node scripts/design-tokens-to-css.mjs --print    write the CSS to stdout instead
//   node scripts/design-tokens-to-css.mjs [--print] <tokens.json>   another source (tests)
//
// Exits 1 with the path of the first shape error when the source fails the structural check
// copied from packages/app/test/tokens.test.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = 'docs/design/legacy/tokens.json';
const TARGET = 'apps/web/src/styles/tokens.css';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const RGBA = /^rgba\(\d+,\d+,\d+,(0|1|0?\.\d+)\)$/;

/** The structural check of packages/app/test/tokens.test.ts; the first failing path, or null. */
function shapeError(tokens, schema) {
  for (const key of schema.required) if (!(key in tokens)) return key;
  for (const [name, value] of Object.entries(tokens.color)) {
    if (typeof value !== 'string' || !(HEX.test(value) || RGBA.test(value))) return `color.${name}`;
  }
  for (const [name, role] of Object.entries(tokens.type)) {
    if (!['sans', 'mono'].includes(role.font)) return `type.${name}.font`;
    if (![400, 600].includes(role.weight)) return `type.${name}.weight`;
    if (!(typeof role.size === 'number' && typeof role.line === 'number' && role.line >= role.size)) return `type.${name}.line`;
  }
  if (!Array.isArray(tokens.space) || tokens.space.some((v) => !Number.isInteger(v))) return 'space';
  for (const [name, value] of Object.entries(tokens.radius)) if (!Number.isInteger(value)) return `radius.${name}`;
  if (tokens.ring.width !== 1) return 'ring.width';
  for (const key of schema.properties.motion.required) if (!(key in tokens.motion)) return `motion.${key}`;
  for (const [name, skin] of Object.entries(tokens.skins)) if (!['sans', 'mono'].includes(skin.labelFont)) return `skins.${name}.labelFont`;
  if (tokens.version !== 1) return 'version';
  return null;
}

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const FALLBACK = { sans: 'system-ui, sans-serif', mono: 'ui-monospace, monospace' };

function render(tokens, source) {
  const root = [];
  for (const [name, value] of Object.entries(tokens.color)) root.push(`--color-${kebab(name)}: ${value}`);
  for (const key of ['sans', 'mono']) root.push(`--font-${key}: "${tokens.font[key].family}", ${FALLBACK[key]}`);
  for (const [name, role] of Object.entries(tokens.type)) {
    const k = kebab(name);
    root.push(`--type-${k}-size: ${role.size}px`, `--type-${k}-line: ${role.line}px`, `--type-${k}-weight: ${role.weight}`, `--type-${k}-font: var(--font-${role.font})`);
    if (role.letterSpacing !== undefined) root.push(`--type-${k}-tracking: ${role.letterSpacing}px`);
  }
  tokens.space.forEach((v, i) => root.push(`--space-${i}: ${v}px`));
  for (const [name, value] of Object.entries(tokens.radius)) root.push(`--radius-${kebab(name)}: ${value}px`);
  root.push(`--ring-width: ${tokens.ring.width}px`);
  for (const [name, value] of Object.entries(tokens.motion)) {
    if (Array.isArray(value)) continue; // transitionRange is a rule, not a value
    root.push(`--motion-${kebab(name)}: ${Number.isInteger(value) ? `${value}ms` : value}`);
  }
  const skins = Object.entries(tokens.skins).map(
    ([name, skin]) => `[data-skin="${name}"] {\n  --font-label: var(--font-${skin.labelFont});\n}`,
  );
  return [
    `/* Generated from ${source} by scripts/design-tokens-to-css.mjs. Do not edit; run \`pnpm --filter web tokens\`. */`,
    `:root {\n${root.map((l) => `  ${l};`).join('\n')}\n}`,
    ...skins,
    '@media (prefers-reduced-motion: reduce) {\n  :root {\n    --motion-transition: 0ms;\n    --motion-payoff: 0ms;\n    --motion-type-on-per-char: 0ms;\n  }\n}',
    '',
  ].join('\n\n');
}

const args = process.argv.slice(2);
const print = args.includes('--print');
const sourcePath = args.find((a) => !a.startsWith('--')) ?? resolve(ROOT, SOURCE);
const tokens = JSON.parse(readFileSync(sourcePath, 'utf8'));
const schema = JSON.parse(readFileSync(resolve(ROOT, 'docs/design/legacy/tokens.schema.json'), 'utf8'));
const error = shapeError(tokens, schema);
if (error) {
  console.error(`${sourcePath}: ${error} fails tokens.schema.json`);
  process.exit(1);
}
const css = render(tokens, 'docs/design/tokens.json');
if (print) process.stdout.write(css);
else writeFileSync(resolve(ROOT, TARGET), css);
