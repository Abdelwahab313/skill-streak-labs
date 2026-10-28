import assert from 'node:assert/strict';
import { JobQueue } from './jobq.ts';
import { MemoryStore } from './store.ts';
import type { Clock, Config, Lease } from './types.ts';

export const t0 = Date.UTC(2026, 0, 1, 12, 0, 0);
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;

export class FakeClock implements Clock {
  #now = t0;
  now(): number { return this.#now; }
  advance(ms: number): void { this.#now += ms; }
}

export async function openQueue(config: Config = {}) {
  const store = new MemoryStore();
  const clock = new FakeClock();
  const q = await JobQueue.open(store, clock, config);
  return { q, store, clock, reopen: (cfg: Config = config) => JobQueue.open(store, clock, cfg) };
}

export async function mustDequeue(q: JobQueue, worker: string): Promise<Lease> {
  const l = await q.dequeue(worker);
  assert.ok(l, `dequeue(${worker}) returned null, want a lease`);
  return l;
}

export async function wantEmpty(q: JobQueue, worker: string): Promise<void> {
  const l = await q.dequeue(worker);
  assert.equal(l, null, `dequeue(${worker}) = ${JSON.stringify(l)}, want null`);
}

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
