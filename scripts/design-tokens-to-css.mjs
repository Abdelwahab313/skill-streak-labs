#!/usr/bin/env node
// Writes apps/web/src/styles/tokens.css from docs/design/tokens.json (014 spec FR-003; output
// order in specs/1-mvp/014-redesign/plan.md "Generated CSS"). No dependencies.
//
//   node scripts/design-tokens-to-css.mjs            write the file
//   node scripts/design-tokens-to-css.mjs --print    write the CSS to stdout instead
//   node scripts/design-tokens-to-css.mjs [--print] <tokens.json>   another source (tests)
//   node scripts/design-tokens-to-css.mjs --target site [--print]   apps/site/src/styles/tokens.css
//
// The site target (018 FR-001, FR-011) holds the same values; its colours follow the device through
// prefers-color-scheme, light when no preference is reported, with no [data-appearance] selector.
//
// Exits 1 with the path of the first error when the source fails docs/design/tokens.schema.json
// or one of the two checks the schema cannot express (identical colour keys per appearance, a
// role weight listed by its font).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = 'docs/design/tokens.json';
const SCHEMA = 'docs/design/tokens.schema.json';
const TARGETS = { web: 'apps/web/src/styles/tokens.css', site: 'apps/site/src/styles/tokens.css' };

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const join = (path, key) => (path ? `${path}.${key}` : String(key));

/** The JSON Schema subset tokens.schema.json uses; the first failing path, or null. */
function check(schema, value, path, root) {
  if (schema.$ref) return check(schema.$ref.slice(2).split('/').reduce((s, k) => s[k], root), value, path, root);
  if (schema.anyOf) return schema.anyOf.some((s) => check(s, value, path, root) === null) ? null : path;
  if ('const' in schema && value !== schema.const) return path;
  if (schema.enum && !schema.enum.includes(value)) return path;
  if (schema.type) {
    const t = typeOf(value);
    if (!(t === schema.type || (schema.type === 'number' && t === 'integer'))) return path;
  }
  if (typeof value === 'string' && schema.pattern && !new RegExp(schema.pattern).test(value)) return path;
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) return path;
    if (schema.maximum !== undefined && value > schema.maximum) return path;
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) return path;
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) return path;
    if (schema.maxItems !== undefined && value.length > schema.maxItems) return path;
    if (schema.items) {
      for (const [i, v] of value.entries()) {
        const e = check(schema.items, v, join(path, i), root);
        if (e !== null) return e;
      }
    }
  }
  if (typeOf(value) === 'object') {
    for (const [key, v] of Object.entries(value)) {
      const sub =
        schema.properties?.[key] ??
        Object.entries(schema.patternProperties ?? {}).find(([p]) => new RegExp(p).test(key))?.[1] ??
        schema.additionalProperties;
      if (sub === false) return join(path, key);
      if (sub && sub !== true) {
        const e = check(sub, v, join(path, key), root);
        if (e !== null) return e;
      }
    }
    for (const key of schema.required ?? []) if (!(key in value)) return join(path, key);
    if (schema.minProperties !== undefined && Object.keys(value).length < schema.minProperties) return path;
  }
  return null;
}

function tokenError(tokens, schema) {
  const e = check(schema, tokens, '', schema);
  if (e !== null) return e || '(root)';
  const { dark, light } = tokens.color;
  for (const key of Object.keys(dark)) if (!(key in light)) return `color.light.${key}`;
  for (const key of Object.keys(light)) if (!(key in dark)) return `color.dark.${key}`;
  for (const [name, role] of Object.entries(tokens.type)) {
    if (!tokens.font[role.font].weights.includes(role.weight)) return `type.${name}.weight`;
  }
  return null;
}

const px = (n) => `${n}px`;

function render(tokens, target = 'web') {
  const root = [];
  for (const key of ['sans', 'mono']) root.push(`--font-${key}: "${tokens.font[key].family}", ${tokens.font[key].fallback}`);
  for (const [name, r] of Object.entries(tokens.type)) {
    root.push(
      `--type-${name}-size: ${px(r.size)}`,
      `--type-${name}-line: ${r.line}`,
      `--type-${name}-weight: ${r.weight}`,
      `--type-${name}-tracking: ${r.tracking}em`,
      `--type-${name}-font: var(--font-${r.font})`,
    );
    if (r.case) root.push(`--type-${name}-case: uppercase`);
    if (r.measure) root.push(`--type-${name}-measure: ${r.measure}ch`);
  }
  for (const [step, v] of Object.entries(tokens.space)) root.push(`--space-${step}: ${px(v)}`);
  const { layout } = tokens;
  root.push(
    `--gutter-phone: ${px(layout['gutter-phone'])}`,
    `--column-card: ${px(layout['column-card'])}`,
    `--column-checked: ${px(layout['column-checked'][0])}`,
    `--column-checked-aside: ${px(layout['column-checked'][1])}`,
    `--column-form: ${px(layout['column-form'])}`,
  );
  for (const [name, v] of Object.entries(tokens.size)) root.push(`--size-${name}: ${px(v)}`);
  for (const [name, v] of Object.entries(tokens.radius)) root.push(`--radius-${name}: ${typeof v === 'number' ? px(v) : v}`);
  for (const [name, v] of Object.entries(tokens.motion.easing)) root.push(`--ease-${name}: ${v}`);
  for (const [name, d] of Object.entries(tokens.motion.duration)) {
    root.push(`--motion-${name}: ${d.ms}ms`, `--motion-${name}-delay: ${d.delay}ms`, `--motion-${name}-ease: var(--ease-${d.easing})`);
  }

  const colours = (appearance) => [
    `color-scheme: ${appearance}`,
    ...Object.entries(tokens.color[appearance]).map(([name, v]) => `--color-${name}: ${v}`),
  ];
  const block = (selector, lines, indent = '') =>
    `${indent}${selector} {\n${lines.map((l) => `${indent}  ${l};`).join('\n')}\n${indent}}`;
  const media = (query, selector, lines) => `@media ${query} {\n${block(selector, lines, '  ')}\n}`;

  const web = Object.entries(tokens.type)
    .filter(([, r]) => r.web)
    .flatMap(([name, r]) => [`--type-${name}-size: ${px(r.web.size)}`, `--type-${name}-line: ${r.web.line}`]);
  const reduced = Object.entries(tokens.motion.duration).map(([name, d]) => `--motion-${name}: ${d.reduced ? d.reduced.ms : 0}ms`);

  if (target === 'site') {
    return [
      `/* Generated from ${SOURCE} by scripts/design-tokens-to-css.mjs. Do not edit; run \`pnpm --filter site tokens\`. */`,
      block(':root', root),
      block(':root', colours('light')),
      media('(prefers-color-scheme: dark)', ':root', colours('dark')),
      media(`(min-width: ${px(layout.breakpoint)})`, ':root', web),
      media('(prefers-reduced-motion: reduce)', ':root', reduced),
      '',
    ].join('\n\n');
  }

  return [
    `/* Generated from ${SOURCE} by scripts/design-tokens-to-css.mjs. Do not edit; run \`pnpm --filter web tokens\`. */`,
    block(':root', root),
    block('[data-appearance="dark"]', colours('dark')),
    block('[data-appearance="light"]', colours('light')),
    media('(prefers-color-scheme: dark)', '[data-appearance="system"]', colours('dark')),
    media('(prefers-color-scheme: light)', '[data-appearance="system"]', colours('light')),
    media(`(min-width: ${px(layout.breakpoint)})`, ':root', web),
    media('(prefers-reduced-motion: reduce)', ':root', reduced),
    '',
  ].join('\n\n');
}

// `--target site` and `--target=site` both work; any other `--flag` is an error, not ignored.
const args = process.argv.slice(2).flatMap((a) => (a.startsWith('--target=') ? ['--target', a.slice('--target='.length)] : [a]));
const unknown = args.find((a) => a.startsWith('--') && a !== '--print' && a !== '--target');
if (unknown) {
  console.error(`unknown option ${unknown}; use --print, --target <${Object.keys(TARGETS).join('|')}>`);
  process.exit(1);
}
const print = args.includes('--print');
const targetAt = args.indexOf('--target');
const target = targetAt >= 0 ? args[targetAt + 1] : 'web';
if (!(target in TARGETS)) {
  console.error(`--target must be one of: ${Object.keys(TARGETS).join(', ')}`);
  process.exit(1);
}
const sourcePath = args.find((a, i) => !a.startsWith('--') && (targetAt < 0 || i !== targetAt + 1)) ?? resolve(ROOT, SOURCE);
const tokens = JSON.parse(readFileSync(sourcePath, 'utf8'));
const schema = JSON.parse(readFileSync(resolve(ROOT, SCHEMA), 'utf8'));
const error = tokenError(tokens, schema);
if (error) {
  console.error(`${sourcePath}: ${error} fails tokens.schema.json`);
  process.exit(1);
}
const css = render(tokens, target);
if (print) process.stdout.write(css);
else writeFileSync(resolve(ROOT, TARGETS[target]), css);
