// Run: node lab/stampede.ts
import { setTimeout as sleep } from 'node:timers/promises';

class FakeCache {
  private m = new Map<string, { v: string; ver: number }>();
  async get(k: string): Promise<string | undefined> {
    await sleep(1);
    return this.m.get(k)?.v;
  }
  async set(k: string, v: string, ver = 0): Promise<void> {
    await sleep(1);
    this.m.set(k, { v, ver });
  }
  // Atomic in Redis via a Lua script: only overwrite if the incoming version is newer.
  async setIfNewer(k: string, v: string, ver: number): Promise<void> {
    await sleep(1);
    const cur = this.m.get(k);
    if (!cur || cur.ver < ver) this.m.set(k, { v, ver });
  }
  async del(k: string): Promise<void> {
    await sleep(1);
    this.m.delete(k);
  }
}

class FakeDb {
  hits = 0;
  row = { name: 'old-name', ver: 1 };
  async load(delayMs = 50): Promise<{ name: string; ver: number }> {
    this.hits++;
    const snapshot = { ...this.row };
    await sleep(delayMs);
    return snapshot;
  }
}

async function stampede(coalesce: boolean): Promise<number> {
  const cache = new FakeCache();
  const db = new FakeDb();
  const inflight = new Map<string, Promise<string>>();

  const get = async (id: string): Promise<string> => {
    const hit = await cache.get(`p:${id}`);
    if (hit !== undefined) return hit;
    const fill = async () => {
      const row = await db.load();
      await cache.set(`p:${id}`, row.name);
      return row.name;
    };
    if (!coalesce) return fill();
    let p = inflight.get(id);
    if (!p) {
      p = fill().finally(() => inflight.delete(id));
      inflight.set(id, p);
    }
    return p;
  };

  await Promise.all(Array.from({ length: 200 }, () => get('1')));
  return db.hits;
}

async function staleSet(versioned: boolean): Promise<string | undefined> {
  const cache = new FakeCache();
  const db = new FakeDb();

  const reader = (async () => {
    const row = await db.load(100); // reads old row, then is slow
    if (versioned) await cache.setIfNewer('p:1', row.name, row.ver);
    else await cache.set('p:1', row.name);
  })();

  const writer = (async () => {
    await sleep(20);
    db.row = { name: 'new-name', ver: 2 };
    if (versioned) await cache.setIfNewer('p:1', db.row.name, db.row.ver);
    else await cache.del('p:1');
  })();

  await Promise.all([reader, writer]);
  return cache.get('p:1');
}

console.log(`stampede, 200 concurrent misses, no coalescing: db hits = ${await stampede(false)}`);
console.log(`stampede, 200 concurrent misses, in-flight promise map: db hits = ${await stampede(true)}`);
console.log(`stale-set race, delete-on-write: cached value after both finish = ${await staleSet(false)}`);
console.log(`stale-set race, versioned set-if-newer: cached value after both finish = ${await staleSet(true)}`);
