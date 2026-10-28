// Run: node lab/crawler.ts
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';

const hits: Array<{ path: string; at: number }> = [];
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  hits.push({ path: url.pathname + url.search, at: performance.now() });
  const page = (links: string[]) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(links.map((l) => `<a href="${l}">x</a>`).join('\n'));
  };
  if (url.pathname === '/robots.txt') {
    res.writeHead(200, { 'content-type': 'text/plain' }).end('User-agent: *\nDisallow: /private\n');
  } else if (url.pathname === '/') page(['/a?x=1&y=2', '/a?y=2&x=1#top', '/private/secret', '/calendar?month=1']);
  else if (url.pathname === '/calendar') page([`/calendar?month=${Number(url.searchParams.get('month')) + 1}`, '/']);
  else if (url.pathname === '/a') page(['/']);
  else res.writeHead(404).end();
});
await new Promise<void>((r) => server.listen(0, r));
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

type Opts = { normalize: boolean; budget: boolean; minGapMs: number };

function normalize(raw: string, base: string, on: boolean): string {
  const u = new URL(raw, base);
  if (!on) return u.href;
  u.hash = '';
  u.searchParams.sort();
  u.hostname = u.hostname.toLowerCase();
  return u.href;
}

async function robots(o: string): Promise<string[]> {
  const res = await fetch(`${o}/robots.txt`);
  if (!res.ok) return [];
  const out: string[] = [];
  let applies = false;
  for (const line of (await res.text()).split('\n')) {
    const [k, ...rest] = line.split(':');
    const v = rest.join(':').trim();
    if (/^user-agent$/i.test(k!.trim())) applies = v === '*';
    else if (applies && /^disallow$/i.test(k!.trim()) && v) out.push(v);
  }
  return out;
}

async function crawl(opts: Opts, signal: AbortSignal): Promise<{ fetched: number; stoppedBy: string }> {
  const disallow = await robots(origin);
  hits.length = 0;
  const seen = new Set<string>();
  const frontier: Array<{ url: string; depth: number }> = [{ url: normalize('/', origin, opts.normalize), depth: 0 }];
  seen.add(frontier[0]!.url);
  let nextSlot = 0; // per-host politeness: one fetch per minGapMs
  let fetched = 0;

  while (frontier.length) {
    if (signal.aborted) return { fetched, stoppedBy: 'timeout (no budget: crawl never ends)' };
    const { url, depth } = frontier.shift()!;
    const u = new URL(url);
    if (disallow.some((d) => u.pathname.startsWith(d))) continue;
    if (opts.budget && (depth > 5 || fetched >= 200)) continue;

    const wait = nextSlot - performance.now();
    nextSlot = Math.max(nextSlot, performance.now()) + opts.minGapMs;
    if (wait > 0) await sleep(wait);

    const body = await (await fetch(url, { signal })).text().catch(() => '');
    fetched++;
    for (const m of body.matchAll(/href="([^"]+)"/g)) {
      const next = normalize(m[1]!, url, opts.normalize);
      if (!seen.has(next)) {
        seen.add(next);
        frontier.push({ url: next, depth: depth + 1 });
      }
    }
  }
  return { fetched, stoppedBy: 'frontier empty' };
}

async function run(label: string, opts: Opts): Promise<void> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 3000);
  const r = await crawl(opts, ac.signal).catch(() => ({ fetched: -1, stoppedBy: 'timeout (no budget: crawl never ends)' }));
  clearTimeout(timer);
  const pages = hits.filter((h) => h.path !== '/robots.txt');
  const gaps = pages.slice(1).map((h, i) => h.at - pages[i]!.at);
  const aFetches = pages.filter((h) => h.path.startsWith('/a?')).length;
  console.log(
    `${label}: ${r.stoppedBy}; page fetches ${pages.length}; /private hits ${pages.filter((h) => h.path.startsWith('/private')).length}; ` +
      `/a fetched ${aFetches}x; min gap ${gaps.length ? Math.min(...gaps).toFixed(0) : '-'} ms`,
  );
}

await run('normalized + budget       ', { normalize: true, budget: true, minGapMs: 100 });
await run('no normalization + budget ', { normalize: false, budget: true, minGapMs: 100 });
await run('normalized, no budget      ', { normalize: true, budget: false, minGapMs: 100 });
server.close();
