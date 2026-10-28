import type { Logger } from './logger.ts';
import { Counter } from './metrics.ts';

export interface Address {
  line1: string;
  city: string;
  postal_code: string;
  country: string;
}

export interface Item {
  sku: string;
  quantity: number;
}

export interface Order {
  id: string;
  customer_id: string;
  email: string;
  phone: string;
  shipping: Address;
  card_last4: string;
  card_bin: string;
  total_cents: number;
  items: Item[];
}

export interface Inventory {
  reserve(o: Order): Promise<void>;
}

export interface Payments {
  capture(o: Order): Promise<void>;
}

export interface Notifier {
  orderConfirmed(o: Order): Promise<void>;
}

export class Processor {
  readonly processed: Counter;
  private readonly inv: Inventory;
  private readonly pay: Payments;
  private readonly notify: Notifier;
  private readonly log: Logger;

  constructor(inv: Inventory, pay: Payments, notify: Notifier, log: Logger) {
    this.inv = inv;
    this.pay = pay;
    this.notify = notify;
    this.log = log;
    this.processed = new Counter({
      name: 'orders_processed_total',
      help: 'Orders processed by the order processor.',
      labelNames: ['order_id', 'customer_id'],
    });
  }

  /** Runs one order through reserve → capture → notify. */
  async process(o: Order): Promise<void> {
    this.processed.inc({ order_id: o.id, customer_id: o.customer_id });
    this.log.info('processing order', { order: o });
    this.log.debug('order payload', { json: JSON.stringify(o, null, 2) });

    this.log.info(`reserving inventory for order ${o.id} (${o.items.length} items)`);
    try {
      await this.inv.reserve(o);
    } catch (err) {
      this.log.error(`reserve failed for order ${o.id}: ${err}`);
      throw new Error(`reserve order ${o.id}`, { cause: err });
    }
    this.log.info(`inventory reserved for order ${o.id}`);

    this.log.info(`capturing payment for order ${o.id}`);
    try {
      await this.pay.capture(o);
    } catch (err) {
      this.log.error(`capture failed for order ${o.id}: ${err}`);
      throw new Error(`capture order ${o.id}`, { cause: err });
    }
    this.log.info(`payment captured for order ${o.id}`);

    try {
      await this.notify.orderConfirmed(o);
    } catch (err) {
      this.log.warn('could not send confirmation', { order_id: o.id, err: String(err) });
    }
    this.log.info('order processed', { order_id: o.id });
  }
}
