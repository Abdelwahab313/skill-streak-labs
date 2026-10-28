import type { DB, LineItem, Order, Publisher, Tx } from './checkout.ts';

export class MemDB implements DB {
  readonly orders = new Map<string, Order>();

  async begin(): Promise<Tx> {
    return new MemTx(this);
  }
}

class MemTx implements Tx {
  private readonly db: MemDB;
  private pending = new Map<string, Order>();

  constructor(db: MemDB) {
    this.db = db;
  }

  async insertOrder(o: Order): Promise<void> {
    this.pending.set(o.id, o);
  }

  async reserveStock(_items: LineItem[]): Promise<void> {}

  async commit(): Promise<void> {
    for (const [id, o] of this.pending) this.db.orders.set(id, o);
  }

  async rollback(): Promise<void> {
    this.pending = new Map();
  }
}

export interface Message {
  topic: string;
  key: Buffer | null;
  value: Buffer;
}

export class MemPublisher implements Publisher {
  readonly messages: Message[] = [];

  async publish(topic: string, key: Buffer | null, value: Buffer): Promise<void> {
    this.messages.push({ topic, key, value });
  }
}
