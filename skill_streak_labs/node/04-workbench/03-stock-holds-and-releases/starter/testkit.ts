import assert from 'node:assert/strict';
import { InventoryService } from './inventory.ts';
import { MemoryStore } from './store.ts';
import type { Clock, State, Stock } from './types.ts';

export const t0 = Date.UTC(2026, 0, 1, 12, 0, 0);
export const MINUTE = 60_000;

export class FakeClock implements Clock {
  #now = t0;
  now(): number { return this.#now; }
  advance(ms: number): void { this.#now += ms; }
}

// Pauses the first store call made after arm() until release().
export class GatedStore extends MemoryStore {
  #armed = false;
  #onEnter: () => void = () => {};
  #gate: Promise<void> = Promise.resolve();
  entered: Promise<void> = Promise.resolve();
  release: () => void = () => {};

  arm(): void {
    this.#armed = true;
    this.entered = new Promise((r) => { this.#onEnter = r; });
    this.#gate = new Promise((r) => { this.release = r; });
  }

  async #pass(): Promise<void> {
    if (!this.#armed) return;
    this.#armed = false;
    this.#onEnter();
    await this.#gate;
  }

  override async get<T>(key: string): Promise<T | undefined> { await this.#pass(); return super.get<T>(key); }
  override async set<T>(key: string, value: T): Promise<void> { await this.#pass(); return super.set(key, value); }
  override async delete(key: string): Promise<void> { await this.#pass(); return super.delete(key); }
  override async entries<T>(prefix: string): Promise<Array<[string, T]>> { await this.#pass(); return super.entries<T>(prefix); }
}

export function newService(ttlMs = 0): { s: InventoryService; clock: FakeClock; store: MemoryStore } {
  const store = new MemoryStore();
  const clock = new FakeClock();
  return { s: new InventoryService(store, clock, ttlMs), clock, store };
}

export const stock = (s: Partial<Stock>): Stock => ({ supplied: 0, available: 0, reserved: 0, sold: 0, ...s });

export async function wantStock(s: InventoryService, sku: string, want: Partial<Stock>): Promise<void> {
  assert.deepEqual(await s.stock(sku), stock(want), `stock(${sku})`);
}

export async function wantState(s: InventoryService, id: string, want: State): Promise<void> {
  assert.equal(await s.state(id), want, `state(${id})`);
}

export async function assertInvariant(s: InventoryService, sku: string): Promise<Stock> {
  const st = await s.stock(sku);
  assert.ok(st.available >= 0 && st.reserved >= 0 && st.sold >= 0, `${sku}: negative counter ${JSON.stringify(st)}`);
  assert.equal(st.supplied, st.available + st.reserved + st.sold, `${sku}: invariant broken ${JSON.stringify(st)}`);
  return st;
}

// Deterministic PRNG (mulberry32).
export function rng(seed: number): (n: number) => number {
  let a = seed >>> 0;
  return (n: number) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296 * n) | 0;
  };
}

export async function within<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} did not finish in ${ms} ms: likely deadlock`)), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
