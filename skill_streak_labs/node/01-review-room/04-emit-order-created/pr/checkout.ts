export interface LineItem {
  sku: string;
  qty: number;
  priceCents: number;
}

export interface Order {
  id: string;
  customerId: string;
  customerEmail: string;
  shippingAddress: string;
  cardLast4: string;
  fraudScore: number;
  items: LineItem[];
  totalCents: number;
  status: string;
  createdAt: Date;
}

export interface Tx {
  insertOrder(o: Order): Promise<void>;
  reserveStock(items: LineItem[]): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
}

export interface DB {
  begin(): Promise<Tx>;
}

export interface Publisher {
  publish(topic: string, key: Buffer | null, value: Buffer): Promise<void>;
}

export interface Logger {
  error(msg: string, fields: Record<string, unknown>): void;
}

export class CheckoutService {
  private readonly db: DB;
  private readonly publisher: Publisher;
  private readonly log: Logger;

  constructor(db: DB, publisher: Publisher, log: Logger) {
    this.db = db;
    this.publisher = publisher;
    this.log = log;
  }

  async checkout(input: Order): Promise<Order> {
    const tx = await this.db.begin();
    const order: Order = { ...input, status: 'placed' };
    try {
      await tx.insertOrder(order);
      await tx.reserveStock(order.items);
    } catch (err) {
      await tx.rollback();
      throw err;
    }
    await tx.commit();

    const payload = Buffer.from(JSON.stringify(order));
    try {
      await this.publisher.publish('order.created', null, payload);
    } catch (err) {
      this.log.error('publish order.created failed', { orderId: order.id, err });
    }
    return order;
  }
}
