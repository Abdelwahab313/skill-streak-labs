import type { Store } from './store.ts';
import type { Clock, Item, State, Stock } from './types.ts';

const notImplemented = () => new Error('not implemented');

// Implement this class. All state must live in `store`. Reservations expire
// ttlMs after creation (stage 4); ttlMs 0 means never.
export class InventoryService {
  constructor(store: Store, clock: Clock, ttlMs = 0) {
    void store; void clock; void ttlMs;
  }

  // Stage 1
  async addStock(sku: string, qty: number): Promise<void> { throw notImplemented(); }
  async stock(sku: string): Promise<Stock> { throw notImplemented(); }
  async reserve(sku: string, qty: number): Promise<string> { throw notImplemented(); }

  // Stage 2
  async confirm(id: string): Promise<void> { throw notImplemented(); }
  async cancel(id: string): Promise<void> { throw notImplemented(); }
  async state(id: string): Promise<State> { throw notImplemented(); }

  // Stage 3
  async reserveMany(items: Item[]): Promise<string> { throw notImplemented(); }

  // Stage 4: expire every due reservation; returns how many it expired.
  async expireDue(): Promise<number> { throw notImplemented(); }
}
