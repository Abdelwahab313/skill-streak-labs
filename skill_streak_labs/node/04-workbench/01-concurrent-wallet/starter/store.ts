import { setImmediate as yieldToLoop } from 'node:timers/promises';

// Async key-value store standing in for Redis/Postgres. Provided: do not edit.
// Every call yields to the event loop before it touches data, like a network
// round trip would, so other requests run between your read and your write.
export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  entries<T>(prefix: string): Promise<Array<[string, T]>>;
}

export class MemoryStore implements Store {
  #data = new Map<string, unknown>();

  async get<T>(key: string): Promise<T | undefined> {
    await yieldToLoop();
    const v = this.#data.get(key);
    return v === undefined ? undefined : (structuredClone(v) as T);
  }

  async set<T>(key: string, value: T): Promise<void> {
    await yieldToLoop();
    this.#data.set(key, structuredClone(value));
  }

  async delete(key: string): Promise<void> {
    await yieldToLoop();
    this.#data.delete(key);
  }

  async entries<T>(prefix: string): Promise<Array<[string, T]>> {
    await yieldToLoop();
    const out: Array<[string, T]> = [];
    for (const [k, v] of this.#data) {
      if (k.startsWith(prefix)) out.push([k, structuredClone(v) as T]);
    }
    return out;
  }
}
