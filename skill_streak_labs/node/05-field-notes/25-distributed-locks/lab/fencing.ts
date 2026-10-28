// In-memory stand-in for Redis: SET NX PX, INCR, GET, DEL with real wall-clock expiry.
// acquireFenced models a Lua script (SET NX PX + INCR run as one atomic EVAL).
import { setTimeout as sleep } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

class FakeRedis {
  private readonly data = new Map<string, { value: string; expiresAt: number }>();
  private readonly counters = new Map<string, number>();

  private live(key: string): string | null {
    const e = this.data.get(key);
    if (!e) return null;
    if (performance.now() >= e.expiresAt) { this.data.delete(key); return null; }
    return e.value;
  }
  async setNxPx(key: string, value: string, ttlMs: number): Promise<boolean> {
    if (this.live(key) !== null) return false;
    this.data.set(key, { value, expiresAt: performance.now() + ttlMs });
    return true;
  }
  async incr(key: string): Promise<number> {
    const n = (this.counters.get(key) ?? 0) + 1;
    this.counters.set(key, n);
    return n;
  }
  // Equivalent of the Lua acquire script: no other command can run between SET and INCR.
  async acquireFenced(key: string, value: string, ttlMs: number): Promise<number | null> {
    if (this.live(key) !== null) return null;
    this.data.set(key, { value, expiresAt: performance.now() + ttlMs });
    const n = (this.counters.get(`${key}:fence`) ?? 0) + 1;
    this.counters.set(`${key}:fence`, n);
    return n;
  }
  async del(key: string): Promise<number> {
    return this.live(key) !== null && this.data.delete(key) ? 1 : 0;
  }
  // Equivalent of the Lua compare-and-delete script.
  async delIfEquals(key: string, value: string): Promise<number> {
    return this.live(key) === value ? (this.data.delete(key), 1) : 0;
  }
}

class Storage {
  maxSeen = 0;
  readonly value: string[] = [];
  write(token: number, who: string, fenced: boolean): boolean {
    if (fenced && token < this.maxSeen) return false;
    if (token > this.maxSeen) this.maxSeen = token;
    this.value.push(who);
    return true;
  }
}

const acquire = (r: FakeRedis, key: string, owner: string, ttlMs: number) => r.acquireFenced(key, owner, ttlMs);

// BUG on purpose: two round trips. A pause between SET and INCR lets a later holder get a lower token.
async function acquireTwoStep(r: FakeRedis, key: string, owner: string, ttlMs: number, pauseMs = 0): Promise<number | null> {
  if (!(await r.setNxPx(key, owner, ttlMs))) return null;
  if (pauseMs) await sleep(pauseMs);
  return r.incr(`${key}:fence`);
}

async function scenario(fenced: boolean): Promise<void> {
  const r = new FakeRedis();
  const s = new Storage();
  const t0 = performance.now();
  const at = () => `${((performance.now() - t0) / 1000).toFixed(1)}s`;

  const a = (async () => {
    const tok = await acquire(r, 'lock:job', 'A', 1000);
    console.log(`  ${at()} A acquired token=${tok}`);
    await sleep(2000); // simulated GC pause longer than the TTL
    const ok = s.write(tok!, 'A', fenced);
    console.log(`  ${at()} A writes with token=${tok} -> ${ok ? 'accepted' : 'REJECTED'}`);
  })();
  const b = (async () => {
    await sleep(1200);
    const tok = await acquire(r, 'lock:job', 'B', 1000);
    console.log(`  ${at()} B acquired token=${tok}`);
    const ok = s.write(tok!, 'B', fenced);
    console.log(`  ${at()} B writes with token=${tok} -> ${ok ? 'accepted' : 'REJECTED'}`);
  })();
  await Promise.all([a, b]);
  console.log(`  final value = [${s.value.join(', ')}]`);
}

async function releaseDemo(safe: boolean): Promise<void> {
  const r = new FakeRedis();
  await r.setNxPx('lock:job', 'A', 100);
  await sleep(150); // A's lease expired
  await r.setNxPx('lock:job', 'B', 5000);
  const released = safe ? await r.delIfEquals('lock:job', 'A') : await r.del('lock:job');
  const c = await r.setNxPx('lock:job', 'C', 5000);
  console.log(`  ${safe ? 'compare-and-delete' : 'plain DEL'}: A's release returned ${released}; C acquires while B still works? ${c}`);
}

console.log('fenced=false');
await scenario(false);
console.log('fenced=true');
await scenario(true);
async function tokenOrderDemo(atomic: boolean): Promise<void> {
  const r = new FakeRedis();
  const s = new Storage();
  const t0 = performance.now();
  const until = (ms: number) => sleep(Math.max(0, ms - (performance.now() - t0)));
  const log: string[] = [];
  // TTL 1 s. Two-step: A stalls 1.2 s between SET and INCR. Both: B acquires at 1.1 s and writes at 1.4 s,
  // stale A writes at 1.5 s.
  const a = (async () => {
    const tok = atomic ? await acquire(r, 'lock:job', 'A', 1000) : await acquireTwoStep(r, 'lock:job', 'A', 1000, 1200);
    await until(1500);
    log.push(`A(token=${tok}) ${s.write(tok!, 'A', true) ? 'accepted' : 'REJECTED'}`);
  })();
  const b = (async () => {
    await until(1100);
    const tok = atomic ? await acquire(r, 'lock:job', 'B', 5000) : await acquireTwoStep(r, 'lock:job', 'B', 5000);
    await until(1400);
    log.push(`B(token=${tok}) ${s.write(tok!, 'B', true) ? 'accepted' : 'REJECTED'}`);
  })();
  await Promise.all([a, b]);
  console.log(`  ${atomic ? 'atomic SET+INCR' : 'two-step SET then INCR (bug)'}: ${log.join(', ')}; final value = [${s.value.join(', ')}]`);
}

console.log('token order when the holder pauses during acquire');
await tokenOrderDemo(false);
await tokenOrderDemo(true);
console.log('release after lease loss');
await releaseDemo(false);
await releaseDemo(true);
