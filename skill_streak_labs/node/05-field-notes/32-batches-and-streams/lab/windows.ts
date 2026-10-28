// 10k events over 10 minutes of event time, delivered late by 0-20 s (10% by 20-60 s), processed in arrival order.
interface Event { id: number; eventTime: number; arrival: number }

const MIN = 60_000, N = 10_000, SPAN = 10 * MIN;

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(dupRate: number): Event[] {
  const rand = mulberry32(7);
  const out: Event[] = [];
  for (let id = 0; id < N; id++) {
    const eventTime = Math.floor(rand() * SPAN);
    const delay = rand() < 0.1 ? 20_000 + rand() * 40_000 : rand() * 20_000;
    out.push({ id, eventTime, arrival: eventTime + delay });
    if (rand() < dupRate) out.push({ id, eventTime, arrival: eventTime + delay + rand() * 5_000 });
  }
  return out.sort((x, y) => x.arrival - y.arrival);
}

const bucket = (t: number) => Math.floor(t / MIN);

function count(events: Event[], key: (e: Event) => number): Map<number, number> {
  const m = new Map<number, number>();
  for (const e of events) m.set(key(e), (m.get(key(e)) ?? 0) + 1);
  return m;
}

function watermark(events: Event[], latenessMs: number, dedupe: boolean): { counts: Map<number, number>; dropped: Map<number, number>; emitLag: number } {
  const open = new Map<number, { n: number; seen: Set<number> }>();
  const counts = new Map<number, number>(), dropped = new Map<number, number>();
  let maxEvent = -Infinity, lagSum = 0, emitted = 0;
  for (const e of events) {
    maxEvent = Math.max(maxEvent, e.eventTime);
    const w = bucket(e.eventTime);
    if (counts.has(w)) { dropped.set(w, (dropped.get(w) ?? 0) + 1); }
    else {
      const win = open.get(w) ?? { n: 0, seen: new Set<number>() };
      if (!dedupe || !win.seen.has(e.id)) { win.n++; win.seen.add(e.id); }
      open.set(w, win);
    }
    const wm = maxEvent - latenessMs;
    for (const [k, win] of open) {
      if (wm >= (k + 1) * MIN) { counts.set(k, win.n); open.delete(k); lagSum += e.arrival - (k + 1) * MIN; emitted++; }
    }
  }
  for (const [k, win] of open) counts.set(k, win.n);
  return { counts, dropped, emitLag: emitted ? lagSum / emitted / 1000 : 0 };
}

const events = generate(0);
const a = count(events, (e) => bucket(e.arrival));
const c = count(events, (e) => bucket(e.eventTime));
const b5 = watermark(events, 5_000, false);
const b60 = watermark(events, 60_000, false);

console.log('min  (a)proc  (b)wm5s dropped  (b)wm60s  (c)truth');
for (let m = 0; m < 10; m++) {
  console.log(`${String(m).padStart(3)} ${String(a.get(m) ?? 0).padStart(8)} ${String(b5.counts.get(m) ?? 0).padStart(8)} ${String(b5.dropped.get(m) ?? 0).padStart(7)} ${String(b60.counts.get(m) ?? 0).padStart(9)} ${String(c.get(m) ?? 0).padStart(9)}`);
}
const sum = (m: Map<number, number>) => [...m.values()].reduce((x, y) => x + y, 0);
let b60Exact = true;
for (let m = 0; m < 10; m++) if ((b60.counts.get(m) ?? 0) !== (c.get(m) ?? 0)) b60Exact = false;
console.log(`wm5s: ${sum(b5.counts)} counted + ${sum(b5.dropped)} dropped = ${sum(b5.counts) + sum(b5.dropped)}; truth ${sum(c)}`);
console.log(`wm60s equals truth for every minute: ${b60Exact}`);
console.log(`avg emit lag after window end: wm5s ${b5.emitLag.toFixed(1)} s, wm60s ${b60.emitLag.toFixed(1)} s`);

const dupEvents = generate(0.05);
const appendSink = watermark(dupEvents, 60_000, false);
const deduped = watermark(dupEvents, 60_000, true);
console.log(`with 5% duplicates: append sink total ${sum(appendSink.counts)}, deduped total ${sum(deduped.counts)}, truth ${sum(c)}`);
