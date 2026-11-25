# Short Links Under Heavy Load: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- JS numbers are exact only up to 2^53 − 1; a 64-bit Snowflake id silently loses precision in `JSON.parse` and in `pg` if you coerce `bigint` columns to `number`. Keep 64-bit ids as `BigInt` or strings end to end; a 41-bit counter (as in the lab) is safe.
- The redirect path should be tiny: lookup in an in-process LRU (`Map` insertion order gives you LRU for free), then Redis, then DB; respond with `res.writeHead(302, { Location, 'Cache-Control': 'no-store' })` and fire the click event without awaiting it — but through a bounded buffer, not unbounded promises.
- Use `crypto.randomInt`/`randomBytes` (not `Math.random`) when codes are random rather than counter-based; `Math.random` is not cryptographically secure and codes become guessable.
- Fastify/Node handle tens of thousands of trivial redirects per second per core; the bottleneck is usually the cache network hop, so batch analytics writes and keep keep-alive connections to Redis.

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

## How to test your understanding here

2. Hands-on: `node lab/shortener.ts` (no Docker), then the Postgres version with `pg` and `id_ranges(name, next bigint)`.
   - 3 async "nodes" each lease 1000 IDs with `UPDATE ... SET next = next + 1000 RETURNING next`.
   - Generate 1M base62 codes and assert no duplicates.
   - Simulate Zipf-distributed lookups against an LRU sized to 1% of the keys. Expect a hit ratio well above 1% (the lab measured 60–99% depending on skew).
