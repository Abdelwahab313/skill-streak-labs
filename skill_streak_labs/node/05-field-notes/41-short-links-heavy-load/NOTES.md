# Short Links Under Heavy Load

_Field Note · Distributed Systems, Caching · ~35 min_

## Mental model

A URL shortener is a write-rarely, read-constantly key-value service with one interesting write problem (generate a short, unique, non-guessable-enough code without coordination on every request) and one interesting read problem (redirects are latency-critical and wildly skewed — a few links take most traffic). Everything else — analytics, expiry, abuse — hangs off the side and must never slow the redirect path. Treat it as three systems: **ID/code generation**, **redirect serving**, **click analytics**.

```
 create:  client -> API -> code allocator (ID range lease) -> base62(id) -> DB (code PK)
 redirect: client -> CDN/edge (301/302 cache) -> redirect svc -> L1 LRU -> Redis -> DB
                                                         \-> async click event -> Kafka -> OLAP
```

## Mechanics

1. **Sizing.** Assume 100M new links/month and 100:1 read:write → ~40 creates/s average, ~4k redirects/s average, peaks 10x. 5 years ≈ 6B links. Each row ~500 bytes → ~3 TB. (These are interview assumptions; state them.)
2. **Code length.** Base62 with 7 characters = 62^7 ≈ 3.5 × 10^12 codes — far above 6B. 6 characters (≈ 5.7 × 10^10) also fits but leaves less headroom for random allocation.
3. **Generation options.**
   - *Counter + base62*: each app node leases a block of IDs (`UPDATE id_ranges SET next = next + 1000 RETURNING next`) and hands them out from memory. No per-request coordination, unique by construction. Codes are sequential → enumerable; fix by permuting the ID with a keyed bijection (e.g. a Feistel network over a 41-bit space) before base62. 2^41 ≈ 2.2 × 10^12 < 62^7 ≈ 3.5 × 10^12, so every permuted id fits in 7 characters, but about 2.6% of 41-bit values are below 62^6 and encode to 6 characters or fewer; left-pad with `0` to exactly 7 so code length leaks nothing and validation is a fixed-length check.
   - *Random code + insert with unique constraint*: retry on collision; collision probability grows with fill ratio (birthday bound), fine at low fill.
   - *Hash of URL (truncated)*: dedups identical URLs but collisions must still be handled and per-user links become shared.
4. **Redirect semantics.** Caching is decided by `Cache-Control`, not by the status code alone. RFC 9110 makes 301 and 308 *heuristically* cacheable: with no cache headers, browsers may keep a 301 for a long time, so later clicks never reach you and you can't change the target. 302 and 307 are cached only with explicit freshness. So either status works if you send headers: `301` + `Cache-Control: private, max-age=90` lets a browser skip you for 90 s; `301` or `302` + `no-store` sends every click to you. Checked 2026-10-28 with `curl -I`: TinyURL answers `301` with `cache-control: max-age=0, must-revalidate, no-cache, no-store, private`, Bitly answers `301` with `cache-control: private, max-age=90`. 301/308 also signal "permanent" to search engines, which is why public shorteners use them. Edge caching at your own CDN is separate: cache there with a short TTL and purge on edit or takedown.
5. **Read path caching.** Click distribution is Zipf-like, so a small cache gets a big hit ratio. Layers: CDN edge for hottest, in-process LRU (seconds TTL), Redis, then DB. Links are immutable after creation (or rarely edited), which makes invalidation easy: on edit/delete, purge CDN + delete Redis key.
6. **Storage.** Single-key lookups only → any KV/wide-column store or sharded Postgres keyed by code. Sharding by hash of code spreads load; the ID allocator is the only shared state.
7. **Analytics off the hot path.** Redirect handler emits an event (code, ts, referrer, country) to a buffer/Kafka and returns immediately; counts are aggregated in an OLAP store (ClickHouse/BigQuery). Never `UPDATE links SET clicks = clicks + 1` on the redirect path — that's a hot-row write per click.
8. **Abuse.** Malware/phishing scanning on create (async with quarantine), rate limits per user/IP, custom alias reservation, blocklist checks at redirect time.

## Trade-offs

| Generation | Coordination | Guessable | Collisions | Notes |
|---|---|---|---|---|
| Central counter per request | High (hot row) | Yes | None | Doesn't scale |
| Range lease per node | Low | Yes unless permuted | None | Gaps on node crash — fine |
| Snowflake-style (time + node + seq) | None | Partly | None | Longer codes (64-bit → 11 chars) |
| Random + unique insert | None | No | Retry | Simple; DB enforces |
| Hash(URL) truncated | None | No | Must handle | Dedup per URL |

| Redirect | Analytics | Changeable | Load on you |
|---|---|---|---|
| 301/308, no cache headers | Lost after the first visit (heuristic browser cache) | No | Lowest |
| 301 + `private, max-age=90` | Repeat clicks within 90 s not seen | After ≤ 90 s | Low |
| 301 or 302 + `no-store` | Every click | Yes | Every click |

## Failure modes in production

1. **DB melts during a viral link** → every redirect reads DB, hot key → LRU + Redis + CDN, request coalescing.
2. **Redirect p99 jumps** → synchronous click counter `UPDATE` on hot row → async events, aggregated counts.
3. **Competitors enumerate all links** → sequential base62 codes → keyed permutation of ids or random codes; private links require auth.
4. **Duplicate codes after failover** → allocator range not persisted before use → persist lease before handing out IDs; never reuse a range.
5. **Link edited but old target served** → 301 sent without cache headers was cached heuristically by browsers, or the CDN copy was not purged → always send explicit `Cache-Control` (`no-store` or a short `max-age`) on redirects; purge the CDN on edit.
6. **Phishing domain blocklisted by browsers** → no abuse pipeline → scan on create, kill switch per code.

## Worked interview answer

"Design bit.ly — and what changes at 100x scale?"

"Baseline: a create API that allocates a numeric id, encodes it in base62 to 7 characters and stores code → URL keyed by code; a redirect service that looks up the code and returns a 301 or 302 with explicit `Cache-Control` (`no-store` when every click must be counted, a short `max-age` when some repeat clicks may be skipped). At 100x, three things change. ID generation: a single sequence becomes a hot spot, so each node leases a range of a thousand ids and allocates locally, and I pass ids through a keyed permutation so codes aren't enumerable. Reads: clicks are Zipf-distributed, so layered caching — CDN for the top links, in-process LRU, then Redis — gets the DB to a tiny fraction of traffic; links are immutable, so invalidation is only on edit or takedown. Analytics: click counting moves off the redirect path entirely — fire-and-forget events to Kafka, aggregated in an OLAP store; redirects stay a single cached lookup. Storage is a sharded KV keyed by code. I'd measure redirect p99, cache hit ratio per layer, and allocator lease rate."

## Hands-on lab

```bash
docker run -d --name urllab -e POSTGRES_PASSWORD=pw -p 55435:5432 postgres:18
psql postgres://postgres:pw@localhost:55435/postgres -c \
  "CREATE TABLE id_ranges(name text PRIMARY KEY, next bigint NOT NULL); INSERT INTO id_ranges VALUES ('links', 1);"
```

Node (`pg` in a scratch dir for the real-DB version; pad codes with `base62(n).padStart(7, '0')`):

```ts
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
function base62(n: number): string {
  if (n === 0) return '0';
  let s = '';
  while (n > 0) { s = ALPHABET[n % 62] + s; n = Math.floor(n / 62); }
  return s;
}

async function lease(pool: Pool): Promise<[number, number]> {
  const { rows } = await pool.query(
    `UPDATE id_ranges SET next = next + 1000 WHERE name='links' RETURNING next`);
  const hi = Number(rows[0].next); // bigint comes back as a string from pg
  return [hi - 1000, hi];
}
```

`node lab/shortener.ts` runs all three experiments without Docker (the lease is an in-memory atomic counter with awaits around it, so the three "nodes" interleave). Output on Node v22.22.3, 2026-10-28 (~17 s):

```
leasing: generated=1000000 unique=1000000 leases per node=334/334/334
zipf s=1.01: LRU(10k of 1M keys) hit ratio over 2M lookups = 60.3%
zipf s=1.1: LRU(10k of 1M keys) hit ratio over 2M lookups = 75.5%
zipf s=1.5: LRU(10k of 1M keys) hit ratio over 2M lookups = 98.8%
feistel: 100000 ids -> 100000 distinct outputs, all < 2^41: true
feistel: 2563 of 100000 codes shorter than 7 chars before padding; after padding all 7: true
feistel: ids 1..5 -> psBIZyy AtpJfmO 3nvwDAa bgV3QEN 0E6VHaK
```

1. Leasing: three async "nodes" lease blocks of 1000 and generate codes until 1M total, collected in a `Set` → 1,000,000 unique. 1,002 leases for 1,000 needed blocks: the last blocks leased by nodes that then stopped are simply wasted IDs, which is fine.
2. Zipf: 2M lookups against a `Map`-based LRU of 10,000 entries (1% of keys). A cache holding 1% of keys serves 60–99% of reads depending on skew.
3. Permutation: 4-round unbalanced Feistel over 41 bits (20+21) with an HMAC-SHA256 round function; a bijection on 100k ids, and consecutive ids produce unrelated codes. 2,563 of the 100k outputs (2.6%, matching 62^6 / 2^41) encode to fewer than 7 characters, so codes are left-padded with `0` (`base62(x).padStart(7, '0')`); id 5 becomes `0E6VHaK`.

## Node.js angle

- JS numbers are exact only up to 2^53 − 1; a 64-bit Snowflake id silently loses precision in `JSON.parse` and in `pg` if you coerce `bigint` columns to `number`. Keep 64-bit ids as `BigInt` or strings end to end; a 41-bit counter (as in the lab) is safe.
- The redirect path should be tiny: lookup in an in-process LRU (`Map` insertion order gives you LRU for free), then Redis, then DB; respond with `res.writeHead(302, { Location, 'Cache-Control': 'no-store' })` and fire the click event without awaiting it — but through a bounded buffer, not unbounded promises.
- Use `crypto.randomInt`/`randomBytes` (not `Math.random`) when codes are random rather than counter-based; `Math.random` is not cryptographically secure and codes become guessable.
- Fastify/Node handle tens of thousands of trivial redirects per second per core; the bottleneck is usually the cache network hop, so batch analytics writes and keep keep-alive connections to Redis.

## Further reading

- RFC 9110 "HTTP Semantics", sections on 301/302/307/308 and caching of redirects: https://www.rfc-editor.org/rfc/rfc9110
- Twitter Engineering, "Announcing Snowflake" (2010) — time-ordered 64-bit ids.
- Flickr Engineering, "Ticket Servers: Distributed Unique Primary Keys on the Cheap" (2010).
- Breslau et al., "Web Caching and Zipf-like Distributions", INFOCOM 1999.
