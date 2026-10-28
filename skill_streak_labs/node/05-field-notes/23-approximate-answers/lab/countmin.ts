const DEPTH = 4, WIDTH = 2048, UNIVERSE = 100_000, EVENTS = 1_000_000, S = 1.1;

function fnv1a(key: string, seed: number): number {
  let h = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cdf = new Float64Array(UNIVERSE);
let total = 0;
for (let r = 1; r <= UNIVERSE; r++) { total += 1 / r ** S; cdf[r - 1] = total; }
for (let i = 0; i < UNIVERSE; i++) cdf[i]! /= total;

function zipfRank(u: number): number {
  let lo = 0, hi = UNIVERSE - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid]! < u) lo = mid + 1; else hi = mid; }
  return lo + 1;
}

const table = Array.from({ length: DEPTH }, () => new Uint32Array(WIDTH));
const seeds = [0x9e3779b9, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f];
const exact = new Map<string, number>();
const rand = mulberry32(42);

for (let i = 0; i < EVENTS; i++) {
  const key = `k${zipfRank(rand())}`;
  exact.set(key, (exact.get(key) ?? 0) + 1);
  for (let d = 0; d < DEPTH; d++) table[d]![fnv1a(key, seeds[d]!) % WIDTH]!++;
}

const estimate = (key: string): number =>
  Math.min(...seeds.map((s, d) => table[d]![fnv1a(key, s) % WIDTH]!));

const top = [...exact.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
console.log(`sketch ${DEPTH}x${WIDTH} = ${(DEPTH * WIDTH * 4) / 1024} KiB; exact map holds ${exact.size} keys`);
console.log('key      true    est   over');
let allGe = true;
for (const [k, v] of top) {
  const e = estimate(k);
  if (e < v) allGe = false;
  console.log(`${k.padEnd(7)} ${String(v).padStart(6)} ${String(e).padStart(6)} ${String(e - v).padStart(6)}`);
}
console.log(`all estimates >= true counts: ${allGe}`);
