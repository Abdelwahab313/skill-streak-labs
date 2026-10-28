# Crawling the Web Politely

_Field Note · Distributed Systems, Infrastructure · ~40 min_

## Mental model

A crawler is a **BFS-like graph traversal over a graph you don't own, can't see in advance, and must not hurt**. The heart is the **URL frontier**: a priority queue of URLs to fetch that enforces two orders at once — *importance* (what to crawl first) and *politeness* (never hit one host too fast). Around it sit fetchers (I/O bound, massive concurrency), parsers/extractors, and dedup at two levels: URLs already seen and content already seen. Most real-world difficulty is adversarial or accidental: infinite URL spaces, duplicates under different URLs, robots rules, and slow servers.

```
 seeds ─> FRONTIER ─────────────────────────────────────────────┐
          front queues (by priority)  ─> back queues (one per host, with next_allowed_time)
                                                │ heap of hosts by next_allowed_time
                                                v
          fetchers (async, DNS cache, robots cache) ─> HTTP GET (timeouts, size cap)
                                                │
                                         content store (WARC) + content fingerprint (simhash) dedup
                                                │
                                         parser: extract links -> normalize -> URL-seen filter (Bloom/RocksDB)
                                                └──> frontier (new URLs, with priority)
```

## Mechanics

1. **URL normalization** before dedup: lowercase scheme/host, remove default ports, resolve `..`, drop fragments, sort query parameters, strip known tracking params (`utm_*`), canonical `rel=canonical` hints. Without it `?a=1&b=2` and `?b=2&a=1` are two pages.
2. **URL-seen test at billions scale.** Exact set in a disk-backed KV (RocksDB) partitioned by URL hash, fronted by a Bloom filter for fast negatives. Bloom false positives mean some new URLs are wrongly skipped — acceptable for a crawler, tune the rate (≈1% costs ~9.6 bits/element: m/n = -ln p / (ln 2)^2 = 9.585 for p = 0.01).
3. **Politeness.** One back queue per host (or per IP — many hosts share one server), each with `next_allowed_time`; a heap picks the host whose time has passed. Default delay ~1 request per few seconds per host, adjusted by observed latency and by `Crawl-delay` if you choose to honour it (it is not in RFC 9309). Back off further on 429 and 503 with `Retry-After`. Assign each host to exactly one fetcher node (hash(host) → node) so politeness is local and needs no distributed coordination.
4. **robots.txt (RFC 9309, "Robots Exclusion Protocol", 2022; rules below verified against the RFC text on rfc-editor.org, 2026-10-28).**
   - Fetch status decides the rules. 4xx ("unavailable", including 404) means the crawler MAY access anything. 5xx or a network error ("unreachable") means the crawler MUST assume complete disallow. If robots.txt stays unreachable for a long time (the RFC's example is 30 days), the crawler MAY treat it as unavailable or keep using a cached copy.
   - Follow at least five consecutive redirects when fetching it; past five, it MAY be treated as unavailable.
   - Matching: pick the group for your user agent (else `*`), then the most specific rule wins, meaning the matching path with the most octets. If an `allow` and a `disallow` are equivalent, `allow` wins. `*` and `$` are wildcards. No matching rule means allowed, and `/robots.txt` itself is always allowed.
   - Caching: a cached copy SHOULD NOT be used for more than 24 hours, unless the file is unreachable. Parsing limit: at least 500 KiB.
   - `Crawl-delay` is not part of RFC 9309 (it is an "other record" crawlers MAY interpret), and some major crawlers ignore it, so politeness can't rely on it.
5. **Prioritization.** Front queues by importance (PageRank-like score, site authority, freshness need, change rate). Recrawl scheduling estimates each page's change frequency and revisits accordingly.
6. **Traps.** Infinite calendars, session ids in URLs, faceted search combinations, soft-404s. Defenses: max depth and max URLs per host per crawl budget, URL length cap, pattern detection (repeating path segments), per-host page budget proportional to host importance.
7. **Content dedup.** Exact: hash of normalized body. Near-duplicate: SimHash (64-bit; pages within Hamming distance ≤ 3 treated as duplicates in Google's published setting) or MinHash shingles.
8. **Fetcher engineering.** Async I/O with thousands of concurrent connections per node, DNS caching (DNS is a classic bottleneck), connect/read timeouts, max body size, gzip handling, respect `Retry-After`, conditional GET (`If-Modified-Since`/`ETag`) on recrawl.
9. **Storage.** Raw responses appended to WARC files in object storage; extracted text/links to a processing pipeline; frontier state checkpointed so a node crash doesn't lose the queue.

## Trade-offs

| Decision | Option A | Option B |
|---|---|---|
| Traversal | BFS by priority (coverage of important pages) | DFS (bad: traps, impoliteness) |
| URL-seen | Bloom only (tiny, false skips) | Exact KV + Bloom (accurate, disk) |
| Politeness unit | Per hostname (simple) | Per IP/ASN (protects shared hosting) |
| Partitioning | Hash(host) → node (local politeness) | Hash(URL) → node (balanced, needs global politeness) |
| JS rendering | Raw HTML only (cheap) | Headless browser for JS sites (10–100x cost) |

## Failure modes in production

1. **Crawler stuck on one site forever** → infinite URL space (calendar, faceted search) → per-host budget, depth limit, path-repetition detection.
2. **Site owner complains about load** → politeness per hostname while 1,000 hostnames share one IP → per-IP limits; adaptive delay from response times; honor 429/503.
3. **Index full of duplicates** → no normalization/near-dup detection → canonicalization + SimHash.
4. **Throughput drops though bandwidth is free** → DNS resolution serialized/uncached → local caching resolver, async DNS.
5. **Frontier lost on node restart** → in-memory queues → periodic checkpoint to disk/KV; replayable link log.
6. **Fetcher memory blowups** → unbounded response bodies → size cap, streaming parse.

## Worked interview answer

"Design a crawler for 1 billion pages per week."

"That's ~1,650 pages/s average; at ~100 KB per page, ~165 MB/s, ~100 TB/week raw before compression. I'd partition by host: hash(host) maps to a crawler node, so each node owns politeness for its hosts with no coordination. Each node runs a frontier: front queues by priority, back queues per host with a next-allowed time, and a heap that hands the next eligible host to async fetchers. Before enqueueing, URLs are normalized and checked against a URL-seen store — Bloom filter in front of RocksDB, partitioned with the same host hash. Robots.txt is fetched and cached per host and enforced at dequeue. Fetchers use async I/O, a local DNS cache, strict timeouts and size caps, and conditional GETs on recrawl. Pages go to WARC files in object storage; text gets SimHash for near-duplicate detection. For traps: per-host page budgets proportional to the host's importance, depth limits, and pattern detection on URLs. Frontier state checkpoints so a node crash loses minutes, not the crawl. Recrawl frequency follows each page's observed change rate."

**Likely follow-ups**

- *How do you decide what to recrawl?* Estimate each URL's change rate from past fetches (did the content hash change?) and schedule revisits proportional to change rate times importance; use conditional GET to make no-change revisits cheap.
- *How do you crawl JavaScript-heavy sites?* A separate rendering tier with headless browsers, used only for hosts that need it (detected by empty raw HTML), with its own much lower budget.
- *How do you avoid getting blocked?* Identify the crawler honestly in User-Agent, honor robots.txt and 429/503, adapt per-host delay to response time, and keep a contact URL.
- *How do you distribute work without double fetching?* Deterministic ownership: hash(host) maps to one node, with a consistent-hash ring so node changes move only a fraction of hosts.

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

## Node.js angle

- Node's async I/O makes a crawler node cheap to run at thousands of concurrent fetches, but bound it per host and globally: the per-host limiter for politeness, a global pool size for sockets and memory.
- Always pass an `AbortSignal` with a deadline to `fetch` (e.g. `AbortSignal.timeout(10_000)`); a server that trickles bytes otherwise holds a slot forever. Also cap body size — stop reading the stream past N MB.
- HTML parsing on the main thread (`cheerio` 1.2, built on the spec-compliant `parse5` 8) is CPU work; at high page rates move parsing and link extraction to `worker_threads` so the fetch loop stays responsive.
- Use the WHATWG `URL` class for normalization; it handles relative links, percent-encoding and IDN hosts consistently. `searchParams.sort()` is stable, so repeated keys keep their relative order.
- Robots.txt: use a parser that implements RFC 9309 matching rather than the lab's prefix matcher, for example `robots-parser` (3.0.1; `robots.isAllowed(url, ua)`, `getCrawlDelay(ua)`; its README states RFC 9309 as the target). It only parses: applying the status rules (4xx → allow all, 5xx or network error → disallow all) and caching for at most 24 hours per host is your code.

## Further reading

- Heydon & Najork, "Mercator: A Scalable, Extensible Web Crawler", WWW 1999 (front/back queue frontier).
- Manku, Jain, Das Sarma, "Detecting Near-Duplicates for Web Crawling", WWW 2007 (SimHash).
- RFC 9309 "Robots Exclusion Protocol": https://www.rfc-editor.org/rfc/rfc9309
- Olston & Najork, "Web Crawling", Foundations and Trends in IR, 2010.
- Common Crawl documentation (WARC format, crawl stats).
