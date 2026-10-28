// node lab/idempotency.ts
// In-memory stand-in for the Postgres idempotency table. `roundTrip` models one DB call.
import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';

type Row = { requestHash: string; state: 'in_progress' | 'completed'; status?: number; body?: string };
type Resp = { status: number; body: string };

const roundTrip = () => sleep(Math.random() * 3);

class Store {
  rows = new Map<string, Row>();
  charges: { tenant: string; amount: number }[] = [];

  async get(k: string): Promise<Row | undefined> {
    await roundTrip();
    return this.rows.get(k);
  }

  async put(k: string, r: Row): Promise<void> {
    await roundTrip();
    this.rows.set(k, r);
  }

  // INSERT ... ON CONFLICT DO NOTHING RETURNING: check and set happen as one step.
  async reserve(k: string, r: Row): Promise<boolean> {
    await roundTrip();
    if (this.rows.has(k)) return false;
    this.rows.set(k, r);
    return true;
  }

  async charge(tenant: string, amount: number): Promise<number> {
    await roundTrip();
    this.charges.push({ tenant, amount });
    return this.charges.length;
  }
}

const fingerprint = (amount: number) => createHash('sha256').update(JSON.stringify({ amount })).digest('hex');

async function naive(s: Store, tenant: string, key: string, amount: number): Promise<Resp> {
  const existing = await s.get(key);
  if (existing?.state === 'completed') return { status: existing.status!, body: existing.body! };
  const id = await s.charge(tenant, amount);
  const resp = { status: 201, body: JSON.stringify({ id, tenant, amount }) };
  await s.put(key, { requestHash: '', state: 'completed', ...resp });
  return resp;
}

async function safe(s: Store, tenant: string, key: string, amount: number): Promise<Resp> {
  const k = `${tenant}:${key}`;
  const hash = fingerprint(amount);
  const won = await s.reserve(k, { requestHash: hash, state: 'in_progress' });
  if (!won) {
    const row = (await s.get(k))!;
    if (row.requestHash !== hash) return { status: 422, body: 'key reused with a different request' };
    if (row.state === 'in_progress') return { status: 409, body: 'in progress, retry later' };
    return { status: row.status!, body: row.body! };
  }
  const id = await s.charge(tenant, amount);
  const resp = { status: 201, body: JSON.stringify({ id, tenant, amount }) };
  await s.put(k, { requestHash: hash, state: 'completed', ...resp });
  return resp;
}

const fan = (n: number, f: () => Promise<Resp>) => Promise.all(Array.from({ length: n }, f));

{
  const s = new Store();
  await fan(50, () => naive(s, 't1', 'k', 10));
  console.log(`naive check-then-set, 50 concurrent same key: charges=${s.charges.length}`);
}
{
  const s = new Store();
  const res = await fan(50, () => safe(s, 't1', 'k', 10));
  const codes = res.reduce<Record<number, number>>((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
  console.log(`atomic reserve, 50 concurrent same key: charges=${s.charges.length} statuses=${JSON.stringify(codes)}`);
  assert.equal(s.charges.length, 1);
}
{
  const s = new Store();
  await safe(s, 't1', 'k', 10);
  const b = await safe(s, 't2', 'k', 20);
  console.log(`tenant scope: charges=${s.charges.length} t2 body=${b.body}`);
  assert.equal(s.charges.length, 2);
}
{
  const s = new Store();
  const first = await safe(s, 't1', 'k', 10);
  const mismatch = await safe(s, 't1', 'k', 99);
  const replay = await safe(s, 't1', 'k', 10);
  console.log(`fingerprint mismatch: status=${mismatch.status} charges=${s.charges.length}`);
  console.log(`replay identical: ${replay.status === first.status && replay.body === first.body}`);
}
