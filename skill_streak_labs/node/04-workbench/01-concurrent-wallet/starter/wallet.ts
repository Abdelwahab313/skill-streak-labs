import type { Store } from './store.ts';
import type { Currency, Money } from './types.ts';

const notImplemented = () => new Error('not implemented');

// Implement this class. All wallet state must live in `store`: a second
// WalletService built on the same store must see the same balances.
export class WalletService {
  constructor(store: Store) {
    void store;
  }

  // Stage 1
  async create(id: string): Promise<void> { throw notImplemented(); }
  async deposit(id: string, amount: number): Promise<void> { throw notImplemented(); }
  async withdraw(id: string, amount: number): Promise<void> { throw notImplemented(); }
  async balance(id: string): Promise<number> { throw notImplemented(); }

  // Stage 2
  async transfer(from: string, to: string, amount: number): Promise<void> { throw notImplemented(); }

  // Stage 4
  async depositIn(id: string, m: Money): Promise<void> { throw notImplemented(); }
  async withdrawIn(id: string, m: Money): Promise<void> { throw notImplemented(); }
  async balanceIn(id: string, c: Currency): Promise<number> { throw notImplemented(); }
  async transferIn(from: string, to: string, m: Money): Promise<void> { throw notImplemented(); }
  // 1 unit of `from` = num/den units of `to`.
  async setRate(from: Currency, to: Currency, num: number, den: number): Promise<void> { throw notImplemented(); }
  async convert(id: string, m: Money, to: Currency): Promise<Money> { throw notImplemented(); }
}
