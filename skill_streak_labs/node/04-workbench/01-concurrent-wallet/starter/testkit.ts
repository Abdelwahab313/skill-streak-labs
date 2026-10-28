import assert from 'node:assert/strict';
import { MemoryStore } from './store.ts';
import type { Currency } from './types.ts';
import { WalletService } from './wallet.ts';

export function newService(store = new MemoryStore()): { s: WalletService; store: MemoryStore } {
  return { s: new WalletService(store), store };
}

export async function create(s: WalletService, ...ids: string[]): Promise<void> {
  for (const id of ids) await s.create(id);
}

export async function wantBalance(s: WalletService, id: string, want: number): Promise<void> {
  assert.equal(await s.balance(id), want, `balance(${id})`);
}

export async function wantBalanceIn(s: WalletService, id: string, c: Currency, want: number): Promise<void> {
  assert.equal(await s.balanceIn(id, c), want, `balanceIn(${id}, ${c})`);
}

// Deterministic PRNG (mulberry32) so concurrent runs are reproducible.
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

// Rejects if `p` has not settled within `ms` (a deadlock shows up as a hang).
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
