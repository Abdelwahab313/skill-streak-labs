// node lab/ring.ts [vnodes=100] [hash=sha256|fnv]
import { createHash } from 'node:crypto';

const vnodes = Number(process.argv[2] ?? 100);
const hashName = process.argv[3] ?? 'sha256';

function sha(s: string): number {
  return createHash('sha256').update(s).digest().readUInt32BE(0);
}

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const h = hashName === 'fnv' ? fnv1a : sha;

class Ring {
  private pts: number[] = [];
  private owner = new Map<number, string>();

  constructor(nodes: string[], vn: number) {
    for (const n of nodes) {
      for (let i = 0; i < vn; i++) {
        const p = h(`${n}#${i}`);
        this.pts.push(p);
        this.owner.set(p, n);
      }
    }
    this.pts.sort((a, b) => a - b);
  }

  get(k: string): string {
    const x = h(k);
    let lo = 0;
    let hi = this.pts.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.pts[mid]! >= x) hi = mid;
      else lo = mid + 1;
    }
    const i = lo === this.pts.length ? 0 : lo;
    return this.owner.get(this.pts[i]!)!;
  }
}

const K = 1_000_000;
const n3 = ['a', 'b', 'c'];
const n4 = [...n3, 'd'];
const r3 = new Ring(n3, vnodes);
const r4 = new Ring(n4, vnodes);
let movedMod = 0;
let movedRing = 0;
const load: Record<string, number> = {};
for (let i = 0; i < K; i++) {
  const k = `key${i}`;
  const x = h(k);
  if (x % 3 !== x % 4) movedMod++;
  const owner = r4.get(k);
  if (r3.get(k) !== owner) movedRing++;
  load[owner] = (load[owner] ?? 0) + 1;
}
console.log(`hash=${hashName} vnodes=${vnodes}`);
console.log(`mod moved ${((100 * movedMod) / K).toFixed(1)}%, ring moved ${((100 * movedRing) / K).toFixed(1)}%`);
const mean = K / 4;
const sd = Math.sqrt(Object.values(load).reduce((s, v) => s + (v - mean) ** 2, 0) / 4);
console.log(`ring load stddev ${((100 * sd) / mean).toFixed(1)}% of mean:`, load);
