# Crawling the Web Politely: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Node's async I/O makes a crawler node cheap to run at thousands of concurrent fetches, but bound it per host and globally: the per-host limiter for politeness, a global pool size for sockets and memory.
- Always pass an `AbortSignal` with a deadline to `fetch` (e.g. `AbortSignal.timeout(10_000)`); a server that trickles bytes otherwise holds a slot forever. Also cap body size — stop reading the stream past N MB.
- HTML parsing on the main thread (`cheerio` 1.2, built on the spec-compliant `parse5` 8) is CPU work; at high page rates move parsing and link extraction to `worker_threads` so the fetch loop stays responsive.
- Use the WHATWG `URL` class for normalization; it handles relative links, percent-encoding and IDN hosts consistently. `searchParams.sort()` is stable, so repeated keys keep their relative order.
- Robots.txt: use a parser that implements RFC 9309 matching rather than the lab's prefix matcher, for example `robots-parser` (3.0.1; `robots.isAllowed(url, ua)`, `getCrawlDelay(ua)`; its README states RFC 9309 as the target). It only parses: applying the status rules (4xx → allow all, 5xx or network error → disallow all) and caching for at most 24 hours per host is your code.

## Hands-on lab
Node, zero deps: `node lab/crawler.ts`. A `node:http` server serves a synthetic site:
- `/` links to `/a?x=1&y=2`, `/a?y=2&x=1#top` (same page), `/private/secret`, `/calendar?month=1`;
- `/calendar?month=N` links to `/calendar?month=N+1` forever;
- `/robots.txt` → `User-agent: *\nDisallow: /private`.

Crawler: FIFO frontier, a per-host pacing limiter (next allowed slot, 100 ms apart — the token-bucket-of-1 equivalent of `rate.Every(100ms)`), a ~15-line robots.txt parser (`User-agent: *` + `Disallow` prefixes only; real crawlers need the full RFC 9309 rules), normalization (`new URL()`, `searchParams.sort()`, drop `hash`, lowercase host), max depth 5 and max 200 pages per host, global `fetch` with an `AbortController` timeout. The server records arrival timestamps.

Output on Node v22.22.3, 2026-10-27:

```
normalized + budget       : frontier empty; page fetches 7; /private hits 0; /a fetched 1x; min gap 98 ms
no normalization + budget : frontier empty; page fetches 8; /private hits 0; /a fetched 2x; min gap 99 ms
normalized, no budget      : timeout (no budget: crawl never ends); page fetches 30; /private hits 0; /a fetched 1x; min gap 99 ms
```

- No request ever hits `/private/*`.
- `/a` is fetched exactly once with normalization, twice without.
- With the depth/page budget the crawl ends on its own; without it, the calendar trap runs until the 3 s abort.
- Consecutive requests arrive ≥ ~98 ms apart: the 100 ms pacing holds within timer/transit jitter. Pacing is measured server-side, which is what the target site sees.

## How to test your understanding here

2. Hands-on: `node lab/crawler.ts` — a `node:http` server that serves a generated site with:
   - a robots.txt disallowing `/private`;
   - an infinite `/calendar?month=` trap;
   - duplicate pages reachable through different query orders.
   The crawler has per-host pacing (100 ms), a minimal robots.txt parser, `URL`-based normalization and a depth/page budget. It checks that:
   - it never fetches `/private`;
   - the per-host rate stays at or below the limit;
   - duplicates are fetched once;
   - the crawl terminates.
