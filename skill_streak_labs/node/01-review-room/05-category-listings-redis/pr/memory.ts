import { CacheMissError } from './listing.ts';
import type { Cache } from './listing.ts';

interface Entry {
  value: string;
  expiresAt: number | null;
}

// MemCache stands in for Redis in tests. ttlMs <= 0 means no expiry, like SET without EX.
export class MemCache implements Cache {
  private readonly data = new Map<string, Entry>();
  now: () => number = Date.now;

  async get(key: string): Promise<string> {
    const e = this.data.get(key);
    if (!e || (e.expiresAt !== null && this.now() > e.expiresAt)) throw new CacheMissError();
    return e.value;
  }

  async set(key: string, value: string, ttlMs: number): Promise<void> {
    this.data.set(key, { value, expiresAt: ttlMs > 0 ? this.now() + ttlMs : null });
  }
}
