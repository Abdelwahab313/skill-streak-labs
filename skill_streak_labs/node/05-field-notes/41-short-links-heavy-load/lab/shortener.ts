// Run: node lab/shortener.ts
import { createHmac } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function base62(n: number): string {
  if (n === 0) return '0';
  let s = '';
  while (n > 0) {
    s = ALPHABET[n % 62] + s;
    n = Math.floor(n / 62);
  }
  return s;
}

// 1. Range leasing. The fake "DB" does what `UPDATE ... SET next = next + 1000 RETURNING next` does:
// one atomic step. The await before and after lets the three nodes interleave.
class FakeIdRanges {
  private next = 1;
  async lease(size: number): Promise<[number, number]> {
    await sleep(0);
    const hi = (this.next += size);
    await sleep(0);
    return [hi - size, hi];
  }
}

async function leasing(): Promise<void> {
  const db = new FakeIdRanges();
  const seen = new Set<string>();
  let generated = 0;
  const TOTAL = 1_000_000;
  const leasesPerNode = [0, 0, 0];
  const node = async (n: number) => {
    while (generated < TOTAL) {
      const [lo, hi] = await db.lease(1000);
      leasesPerNode[n]!++;
      for (let id = lo; id < hi && generated < TOTAL; id++, generated++) seen.add(base62(id));
    }
  };
  await Promise.all([node(0), node(1), node(2)]);
  console.log(`leasing: generated=${generated} unique=${seen.size} leases per node=${leasesPerNode.join('/')}`);
}

// 2. Zipf lookups against an LRU holding 1% of keys.
function zipfSampler(n: number, s: number, seed: number): () => number {
  const cdf = new Float64Array(n);
  let acc = 0;
  for (let k = 0; k < n; k++) cdf[k] = acc += 1 / (k + 1) ** s;
  let x = seed;
  const rand = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  return () => {
    const u = rand() * acc;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid]! < u) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
}

function lruHitRatio(s: number, lookups: number): number {
  const keys = 1_000_000;
  const cap = 10_000;
  const next = zipfSampler(keys, s, 1);
  const lru = new Map<number, true>();
  let hits = 0;
  for (let i = 0; i < lookups; i++) {
    const k = next();
    if (lru.delete(k)) hits++;
    else if (lru.size >= cap) lru.delete(lru.keys().next().value!);
    lru.set(k, true);
  }
  return hits / lookups;
}

// 3. 4-round unbalanced Feistel over 41 bits (a: 20 bits, b: 21 bits). Each round adds a keyed
// HMAC of the other half modulo its width, so it is invertible and the whole map is a bijection.
const A_BITS = 20;
const B_BITS = 21;
const f = (round: number, v: number, bits: number): number =>
  createHmac('sha256', 'lab-secret').update(`${round}:${v}`).digest().readUInt32BE(0) % 2 ** bits;

function permute(id: number): number {
  let a = Math.floor(id / 2 ** B_BITS);
  let b = id % 2 ** B_BITS;
  for (let r = 0; r < 4; r++) {
    if (r % 2 === 0) a = (a + f(r, b, A_BITS)) % 2 ** A_BITS;
    else b = (b + f(r, a, B_BITS)) % 2 ** B_BITS;
  }
  return a * 2 ** B_BITS + b;
}

await leasing();
for (const s of [1.01, 1.1, 1.5]) {
  console.log(`zipf s=${s}: LRU(10k of 1M keys) hit ratio over 2M lookups = ${(lruHitRatio(s, 2_000_000) * 100).toFixed(1)}%`);
}
const outs = new Set<number>();
for (let id = 1; id <= 100_000; id++) outs.add(permute(id));
console.log(`feistel: 100000 ids -> ${outs.size} distinct outputs, all < 2^41: ${[...outs].every((x) => x < 2 ** 41)}`);
// 2^41 < 62^7, but ~2.6% of outputs are below 62^6 and encode shorter; pad to a fixed 7 characters.
const code = (id: number) => base62(permute(id)).padStart(7, '0');
const short = [...outs].filter((x) => base62(x).length < 7).length;
console.log(`feistel: ${short} of 100000 codes shorter than 7 chars before padding; after padding all 7: ${[...outs].every((x) => base62(x).padStart(7, '0').length === 7)}`);
console.log(`feistel: ids 1..5 -> ${[1, 2, 3, 4, 5].map(code).join(' ')}`);
