import { setTimeout as sleep } from 'node:timers/promises';

/** What the Kafka client hands us for each record. */
export interface Message {
  topic: string;
  partition: number;
  offset: number;
  key: Buffer | null;
  value: Buffer;
}

/** The subset of the Kafka consumer-group client we use. */
export interface Reader {
  fetch(signal: AbortSignal): Promise<Message>;
  commit(m: Message): Promise<void>;
}

export type OrderStatus = 'created' | 'paid' | 'shipped' | 'cancelled';

export interface OrderEvent {
  order_id: string;
  status: OrderStatus;
  customer_id: string;
  email: string;
  total_cents: number;
}

export interface Mailer {
  sendOrderUpdate(email: string, orderId: string, status: OrderStatus): Promise<void>;
}

export interface Store {
  applyStatus(orderId: string, status: OrderStatus): Promise<void>;
}

export class Processor {
  backoffMs = 1000;

  private readonly reader: Reader;
  private readonly mailer: Mailer;
  private readonly store: Store;
  private readonly concurrency: number;
  private inFlight = 0;
  private readonly waiters: Array<() => void> = [];

  constructor(reader: Reader, mailer: Mailer, store: Store, concurrency: number) {
    this.reader = reader;
    this.mailer = mailer;
    this.store = store;
    this.concurrency = concurrency;
  }

  /**
   * Consumes until the signal aborts. Each pod runs one Processor; scale by
   * adding pods (one per partition) and by raising concurrency per pod.
   */
  async run(signal: AbortSignal): Promise<void> {
    while (true) {
      let msg: Message;
      try {
        msg = await this.reader.fetch(signal);
      } catch (err) {
        if (signal.aborted) return;
        console.error('fetch:', err);
        continue;
      }
      try {
        await this.reader.commit(msg);
      } catch (err) {
        console.error(`commit offset ${msg.offset}:`, err);
      }

      await this.acquire();
      this.process(msg).finally(() => this.release());
    }
  }

  private async process(m: Message): Promise<void> {
    for (let attempt = 1; ; attempt++) {
      try {
        await this.handle(m);
        return;
      } catch (err) {
        console.error(`order message offset=${m.offset} attempt=${attempt}:`, err);
        await sleep(this.backoffMs);
      }
    }
  }

  private async handle(m: Message): Promise<void> {
    const ev = JSON.parse(m.value.toString('utf8')) as OrderEvent;
    await this.store.applyStatus(ev.order_id, ev.status);
    await this.mailer.sendOrderUpdate(ev.email, ev.order_id, ev.status);
  }

  private async acquire(): Promise<void> {
    if (this.inFlight < this.concurrency) {
      this.inFlight++;
      return;
    }
    await new Promise<void>((resolve) => this.waiters.push(resolve));
  }

  private release(): void {
    const next = this.waiters.shift();
    if (next) next();
    else this.inFlight--;
  }
}
