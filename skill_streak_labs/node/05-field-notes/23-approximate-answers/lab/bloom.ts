import { createHash } from 'node:crypto';

class BloomFilter {
  readonly m: number;
  readonly k: number;
  private readonly bits: Uint8Array;

  constructor(expected: number, fpRate: number) {
    this.m = Math.ceil((-expected * Math.log(fpRate)) / Math.LN2 ** 2);
    this.k = Math.ceil((Math.LN2 * this.m) / expected);
    this.bits = new Uint8Array(Math.ceil(this.m / 8));
  }

  private indexes(key: string): number[] {
    const d = createHash('md5').update(key).digest();
    const h1 = d.readUInt32LE(0);
    // `| 1` yields a signed int32; `>>> 0` keeps it unsigned so indexes never go negative.
    const h2 = (d.readUInt32LE(4) | 1) >>> 0;
    const out: number[] = [];
    for (let i = 0; i < this.k; i++) out.push((h1 + i * h2) % this.m);
    return out;
  }

  add(key: string): void {
    for (const i of this.indexes(key)) this.bits[i >> 3]! |= 1 << (i & 7);
  }

  has(key: string): boolean {
    return this.indexes(key).every((i) => (this.bits[i >> 3]! & (1 << (i & 7))) !== 0);
  }
}

function fpRate(f: BloomFilter, probes = 1_000_000): number {
  let fp = 0;
  for (let i = 0; i < probes; i++) if (f.has(`absent-${i}`)) fp++;
  return fp / probes;
}

const f = new BloomFilter(1_000_000, 0.01);
console.log(`m bits: ${f.m} k: ${f.k} (${(f.m / 8 / 1024 / 1024).toFixed(2)} MiB)`);
for (let i = 0; i < 3_000_000; i++) {
  f.add(`key-${i}`);
  const n = i + 1;
  if (n === 1_000_000 || n === 2_000_000 || n === 3_000_000) {
    console.log(`n=${n} fp=${fpRate(f).toFixed(4)}`);
  }
}
