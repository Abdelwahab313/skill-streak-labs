import type { OrderEvent } from './consumer.ts';

// Topic config applied by the deploy pipeline (see infra/kafka/topics.yaml).
export const ORDER_EVENTS_TOPIC = 'order-events';
export const ORDER_EVENTS_PARTITIONS = 6; // one per current processor pod
export const ORDER_EVENTS_RETENTION = '72h';

/** The subset of the Kafka producer client we use. */
export interface Writer {
  write(topic: string, key: Buffer | null, value: Buffer): Promise<void>;
}

/** Replaces the INSERT into order_status_outbox that the old poller read. */
export class Publisher {
  private readonly w: Writer;

  constructor(w: Writer) {
    this.w = w;
  }

  async publish(ev: OrderEvent): Promise<void> {
    const value = Buffer.from(JSON.stringify(ev));
    // null key: the client round-robins across partitions, which spreads load evenly.
    await this.w.write(ORDER_EVENTS_TOPIC, null, value);
  }
}
