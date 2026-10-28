// Run: node lab/dispatch.ts
type Pt = { x: number; y: number };

let s = 2026;
const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pt = (): Pt => ({ x: rand() * 5, y: rand() * 5 }); // km in a 5x5 km square
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

function greedy(riders: Pt[], drivers: Pt[]): number {
  const taken = new Set<number>();
  let total = 0;
  for (const r of riders) {
    let best = -1;
    for (let d = 0; d < drivers.length; d++) {
      if (!taken.has(d) && (best < 0 || dist(r, drivers[d]!) < dist(r, drivers[best]!))) best = d;
    }
    taken.add(best);
    total += dist(r, drivers[best]!);
  }
  return total;
}

// Hungarian algorithm with potentials, n rows (riders) <= m cols (drivers), O(n^2 m).
function hungarian(cost: number[][]): number {
  const n = cost.length;
  const m = cost[0]!.length;
  const u = new Float64Array(n + 1);
  const v = new Float64Array(m + 1);
  const p = new Int32Array(m + 1); // p[j] = row matched to column j (1-based), 0 = free
  const way = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Float64Array(m + 1).fill(Infinity);
    const used = new Uint8Array(m + 1);
    do {
      used[j0] = 1;
      const i0 = p[j0]!;
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1]![j - 1]! - u[i0]! - v[j]!;
        if (cur < minv[j]!) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j]! < delta) {
          delta = minv[j]!;
          j1 = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]!] += delta;
          v[j] -= delta;
        } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0]!;
      p[j0] = p[j1]!;
      j0 = j1;
    } while (j0);
  }
  let total = 0;
  for (let j = 1; j <= m; j++) if (p[j]) total += cost[p[j]! - 1]![j - 1]!;
  return total;
}

const TRIALS = 1000;
let g = 0;
let o = 0;
let optimalNeverWorse = true;
let strictlyBetter = 0;
for (let t = 0; t < TRIALS; t++) {
  const riders = Array.from({ length: 20 }, pt);
  const drivers = Array.from({ length: 25 }, pt);
  const gt = greedy(riders, drivers);
  const ot = hungarian(riders.map((r) => drivers.map((d) => dist(r, d))));
  if (ot > gt + 1e-9) optimalNeverWorse = false;
  if (ot < gt - 1e-9) strictlyBetter++;
  g += gt;
  o += ot;
}
console.log(`${TRIALS} trials, 20 riders x 25 drivers in 5x5 km`);
console.log(`mean total pickup distance: greedy ${(g / TRIALS).toFixed(2)} km, optimal ${(o / TRIALS).toFixed(2)} km`);
console.log(`optimal saves ${(((g - o) / g) * 100).toFixed(1)}% on average; strictly better in ${strictlyBetter}/${TRIALS} trials`);
console.log(`optimal never worse than greedy: ${optimalNeverWorse}`);
