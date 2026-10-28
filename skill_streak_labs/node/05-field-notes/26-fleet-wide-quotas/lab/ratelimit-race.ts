// Simulates two gateways sharing one remote store. Every store call costs a network hop (an await),
// so even single-threaded Node interleaves read-modify-write sequences across concurrent requests.
import { setTimeout as sleep } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

const CAPACITY = 100, REFILL_PER_SEC = 100, SECONDS = 3, WORKERS_PER_GATEWAY = 50;

interface Bucket { tokens: number; ts: number }

class RemoteStore {
  private bucket: Bucket | null = null;
  private hop(): Promise<void> { return sleep(1 + Math.random()); }

  async hgetall(): Promise<Bucket | null> {
    await this.hop();
    return this.bucket ? { ...this.bucket } : null;
  }
  async hset(b: Bucket): Promise<void> {
    await this.hop();
    this.bucket = { ...b };
  }
  // Like EVAL of the token-bucket Lua script: read, refill, decide and write run as one step on the server.
  async evalTokenBucket(now: number, cost: number): Promise<boolean> {
    await this.hop();
    const allowed = take(this.bucket, now, cost);
    this.bucket = allowed.bucket;
    return allowed.ok;
  }
}

function take(prev: Bucket | null, now: number, cost: number): { ok: boolean; bucket: Bucket } {
  const tokens = Math.min(CAPACITY, (prev?.tokens ?? CAPACITY) + ((now - (prev?.ts ?? now)) / 1000) * REFILL_PER_SEC);
  return tokens >= cost ? { ok: true, bucket: { tokens: tokens - cost, ts: now } } : { ok: false, bucket: { tokens, ts: now } };
}

async function run(mode: 'racy' | 'atomic'): Promise<number> {
  const store = new RemoteStore();
  const end = performance.now() + SECONDS * 1000;
  let admitted = 0;
  const worker = async () => {
    while (performance.now() < end) {
      let ok: boolean;
      if (mode === 'racy') {
        const b = await store.hgetall();
        const r = take(b, performance.now(), 1);
        await store.hset(r.bucket);
        ok = r.ok;
      } else {
        ok = await store.evalTokenBucket(performance.now(), 1);
      }
      if (ok) admitted++;
    }
  };
  await Promise.all(Array.from({ length: 2 * WORKERS_PER_GATEWAY }, worker));
  return admitted;
}

function fixedWindowEdge(): number {
  const LIMIT = 100;
  const counters = new Map<number, number>();
  const incr = (tMs: number) => {
    const w = Math.floor(tMs / 60_000);
    const n = (counters.get(w) ?? 0) + 1;
    counters.set(w, n);
    return n <= LIMIT;
  };
  let admitted = 0;
  for (let i = 0; i < 100; i++) if (incr(59_900)) admitted++;
  for (let i = 0; i < 100; i++) if (incr(60_100)) admitted++;
  return admitted;
}

const bound = CAPACITY + REFILL_PER_SEC * SECONDS;
console.log(`bound: capacity ${CAPACITY} + ${REFILL_PER_SEC}/s x ${SECONDS}s = ${bound}`);
console.log(`racy   GET -> compute -> SET : admitted ${await run('racy')}`);
console.log(`atomic one-step (Lua-style)  : admitted ${await run('atomic')}`);
console.log(`fixed window 100/min, 100 req at 59.9s + 100 at 60.1s: admitted ${fixedWindowEdge()} within 200 ms`);
