// Run: node lab/gcounter.ts [--bug=sum]
type GCounter = Map<string, number>;

const bug = process.argv.includes('--bug=sum');

const inc = (g: GCounter, id: string) => g.set(id, (g.get(id) ?? 0) + 1);
const value = (g: GCounter) => [...g.values()].reduce((a, b) => a + b, 0);
function merge(a: GCounter, b: GCounter): GCounter {
  const m: GCounter = new Map(a);
  for (const [k, v] of b) m.set(k, bug ? (m.get(k) ?? 0) + v : Math.max(m.get(k) ?? 0, v));
  return m;
}

const permutations = <T>(xs: T[]): T[][] =>
  xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));

let s = 50;
const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);

let trials = 0;
let failures = 0;
for (let t = 0; t < 1000; t++) {
  const replicas: GCounter[] = ['r1', 'r2', 'r3'].map(() => new Map());
  let total = 0;
  replicas.forEach((g, i) => {
    const n = Math.floor(rand() * 20);
    for (let k = 0; k < n; k++) inc(g, `r${i + 1}`);
    total += n;
  });
  const results = new Set<number>();
  for (const order of permutations(replicas)) {
    let acc: GCounter = new Map();
    for (const r of order) acc = merge(acc, r);
    results.add(value(acc));
    acc = merge(acc, order[0]!); // duplicate delivery
    results.add(value(acc));
  }
  trials++;
  if (results.size !== 1 || !results.has(total)) failures++;
}
console.log(`merge=${bug ? 'sum (broken)' : 'max'}: ${trials} trials x 6 merge orders + duplicate merge; failures=${failures}`);
