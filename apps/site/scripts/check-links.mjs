// SC-002: every internal href/src/action in dist/ resolves to a built file, and
// every page has one <title>, one meta description, one canonical that starts
// with the site origin, one favicon link, exactly one <h1> and no href="#".
// No dependencies; runs on the build output only.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const configSrc = readFileSync(fileURLToPath(new URL('../astro.config.mjs', import.meta.url)), 'utf8');
const siteMatch = configSrc.match(/const SITE_URL = '([^']+)'/);
if (!siteMatch) {
  console.error('check-links: SITE_URL constant not found in astro.config.mjs');
  process.exit(1);
}
const SITE_URL = siteMatch[1];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

function resolves(path) {
  const clean = path.split('#')[0].split('?')[0];
  if (clean === '/') return existsSync(join(dist, 'index.html'));
  const rel = clean.replace(/^\//, '');
  return (
    existsSync(join(dist, rel, 'index.html')) ||
    existsSync(join(dist, rel.replace(/\/$/, '') + '.html')) ||
    existsSync(join(dist, rel))
  );
}

function countTag(html, re) {
  return (html.match(re) || []).length;
}

const failures = [];
const pages = walk(dist);
if (pages.length === 0) failures.push('no HTML files under dist/; run the build first');

for (const file of pages) {
  const page = relative(dist, file);
  const html = readFileSync(file, 'utf8');

  for (const m of html.matchAll(/\b(?:href|src|action)="([^"]*)"/g)) {
    const url = m[1];
    if (url === '#' || url.startsWith('#!')) failures.push(`${page}: placeholder link href="${url}"`);
    if (url.startsWith('#') && url.length > 1 && !html.includes(`id="${url.slice(1)}"`)) {
      failures.push(`${page}: fragment ${url} has no matching id`);
    }
    if (!url.startsWith('/') || url.startsWith('//')) continue;
    if (!resolves(url)) failures.push(`${page}: broken internal link ${url}`);
  }

  const checks = [
    ['<title>', /<title>[^<]+<\/title>/g, 1],
    ['meta description', /<meta name="description" content="[^"]+"/g, 1],
    ['canonical', /<link rel="canonical" href="[^"]+"/g, 1],
    ['favicon', /<link rel="icon" href="\/favicon\.svg"/g, 1],
    ['h1', /<h1[\s>]/g, 1],
  ];
  for (const [label, re, want] of checks) {
    const n = countTag(html, re);
    if (n !== want) failures.push(`${page}: ${n} ${label} tag(s), want ${want}`);
  }
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/);
  if (canonical && !canonical[1].startsWith(SITE_URL)) {
    failures.push(`${page}: canonical ${canonical[1]} does not start with ${SITE_URL}`);
  }
}

if (failures.length) {
  console.error(`check-links: ${failures.length} problem(s)`);
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
console.log(`check-links: ${pages.length} page(s) ok`);
