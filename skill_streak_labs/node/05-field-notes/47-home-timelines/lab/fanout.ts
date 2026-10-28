// Run: node lab/fanout.ts
let s = 47;
const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);

const USERS = 10_000;
const FOLLOWS_PER_USER = 50;
const THRESHOLD = 1000;
const TAIL_CAP = 900;

// Zipf sampler over ranks 0..n-1, P(k) ∝ 1/(k+1)^exp.
function zipf(n: number, exp: number): () => number {
  const cdf = new Float64Array(n);
  let acc = 0;
  for (let k = 0; k < n; k++) cdf[k] = acc += 1 / (k + 1) ** exp;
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

// Build the graph: user 0 has ~5000 followers, users 1-5 ~1100 each, the long tail is Zipf(1.2)
// over users 6..9999 capped at TAIL_CAP followers each.
const followers: number[][] = Array.from({ length: USERS }, () => []);
const following: number[][] = Array.from({ length: USERS }, () => []);
const tail = zipf(USERS - 6, 1.2);
for (let u = 0; u < USERS; u++) {
  const mine = new Set<number>();
  if (u !== 0 && rand() < 0.5) mine.add(0);
  for (let c = 1; c <= 5; c++) if (u !== c && rand() < 0.11) mine.add(c);
  let guard = 0;
  while (mine.size < FOLLOWS_PER_USER && guard++ < 10_000) {
    const v = 6 + tail();
    if (v !== u && !mine.has(v) && followers[v]!.length < TAIL_CAP) {
      mine.add(v);
      followers[v]!.push(u);
    }
  }
  for (const v of mine) {
    following[u]!.push(v);
    if (v < 6) followers[v]!.push(u);
  }
}
const celebs = new Set(followers.flatMap((f, i) => (f.length >= THRESHOLD ? [i] : [])));

// Workload: 20k posts, authors proportional to follower count; 50k feed loads by random users.
const weights = followers.map((f) => f.length);
const wCdf = new Float64Array(USERS);
let wAcc = 0;
for (let i = 0; i < USERS; i++) wCdf[i] = wAcc += weights[i]!;
const author = () => {
  const x = rand() * wAcc;
  let lo = 0;
  let hi = USERS - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (wCdf[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};
const posts = Array.from({ length: 20_000 }, author);
const loads = Array.from({ length: 50_000 }, () => Math.floor(rand() * USERS));

type Strategy = { name: string; pushes: (a: number) => boolean; readsFor: (u: number) => number };
const strategies: Strategy[] = [
  { name: 'push  ', pushes: () => true, readsFor: () => 1 },
  { name: 'pull  ', pushes: () => false, readsFor: (u) => following[u]!.length },
  {
    name: 'hybrid',
    pushes: (a) => !celebs.has(a),
    readsFor: (u) => 1 + following[u]!.filter((v) => celebs.has(v)).length,
  },
];

const top = [...followers.keys()].sort((a, b) => followers[b]!.length - followers[a]!.length).slice(0, 7);
console.log(`top accounts by followers: ${top.map((i) => `${i}:${followers[i]!.length}`).join(' ')}`);
console.log(`accounts >= ${THRESHOLD} followers (celebrities): ${celebs.size}`);
for (const st of strategies) {
  let writes = 0;
  let maxWrites = 0;
  for (const a of posts) {
    const w = st.pushes(a) ? followers[a]!.length : 1;
    writes += w;
    maxWrites = Math.max(maxWrites, w);
  }
  let reads = 0;
  let maxReads = 0;
  for (const u of loads) {
    const r = st.readsFor(u);
    reads += r;
    maxReads = Math.max(maxReads, r);
  }
  console.log(
    `${st.name}: total writes ${writes.toLocaleString('en-US')}, max writes/post ${maxWrites}, ` +
      `reads/load mean ${(reads / loads.length).toFixed(1)} max ${maxReads}`,
  );
}
