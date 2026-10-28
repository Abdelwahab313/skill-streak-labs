// node lab/stampede.ts
// Cache-aside against an in-memory "Redis" and a 50 ms "Postgres".
import { setTimeout as sleep } from 'node:timers/promises';

class FakeRedis {
  private m = new Map<string, { v: string; ver: number }>();
  async get(k: string) {
    await sleep(1);
    return this.m.get(k)?.v;
  }
  async set(k: string, v: string) {
    await sleep(1);
    this.m.set(k, { v, ver: 0 });
  }
  async del(k: string) {
    await sleep(1);
    this.m.delete(k);
  }
  // Like a Lua script: write only if the stored version is older.
  async setIfNewer(k: string, v: string, ver: number) {
    await sleep(1);
    const cur = this.m.get(k);
    if (cur && cur.ver >= ver) return false;
    this.m.set(k, { v, ver });
    return true;
  }
}

class FakeDb {
  hits = 0;
  row = { name: 'widget', ver: 1 };
  async read() {
    this.hits++;
    await sleep(50);
    return { ...this.row };
  }
}

const inflight = new Map<string, Promise<string>>();

async function load(rdb: FakeRedis, db: FakeDb, id: string, coalesce: boolean): Promise<string> {
  const cached = await rdb.get(`p:${id}`);
  if (cached !== undefined) return cached;
  const fill = async () => {
    const r = await db.read();
    await rdb.set(`p:${id}`, r.name);
    return r.name;
  };
  if (!coalesce) return fill();
  let p = inflight.get(id);
  if (!p) {
    p = fill().finally(() => inflight.delete(id));
    inflight.set(id, p);
  }
  return p;
}

for (const coalesce of [false, true]) {
  const rdb = new FakeRedis();
  const db = new FakeDb();
  await Promise.all(Array.from({ length: 500 }, () => load(rdb, db, '42', coalesce)));
  console.log(`500 concurrent misses, coalescing=${coalesce}: db hits=${db.hits}`);
}

// Stale-forever race: slow reader fills the cache with the old value after the writer's DEL.
for (const versioned of [false, true]) {
  const rdb = new FakeRedis();
  const db = new FakeDb();
  const reader = (async () => {
    const r = await db.read();
    await sleep(200);
    if (versioned) await rdb.setIfNewer('p:42', r.name, r.ver);
    else await rdb.set('p:42', r.name);
  })();
  const writer = (async () => {
    await sleep(60);
    db.row = { name: 'gadget', ver: 2 };
    if (versioned) await rdb.setIfNewer('p:42', 'gadget', 2);
    else await rdb.del('p:42');
  })();
  await Promise.all([reader, writer]);
  console.log(`stale race, versioned=${versioned}: db=${db.row.name} cache=${await rdb.get('p:42')}`);
}
