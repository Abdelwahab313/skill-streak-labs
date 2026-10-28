import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { Processor, type Mailer, type Message, type OrderStatus, type Reader, type Store } from './consumer.ts';
import { Publisher, type Writer } from './producer.ts';

class FakeBroker implements Reader, Writer {
  msgs: Message[] = [];
  next = 0;
  committed: number[] = [];

  async write(topic: string, key: Buffer | null, value: Buffer): Promise<void> {
    this.msgs.push({ topic, partition: 0, offset: this.msgs.length, key, value });
  }

  async fetch(signal: AbortSignal): Promise<Message> {
    while (true) {
      if (this.next < this.msgs.length) return this.msgs[this.next++];
      await sleep(5, undefined, { signal });
    }
  }

  async commit(m: Message): Promise<void> {
    this.committed.push(m.offset);
  }
}

class FakeMailer implements Mailer {
  sent: string[] = [];
  async sendOrderUpdate(_email: string, orderId: string, status: OrderStatus): Promise<void> {
    this.sent.push(`${orderId}:${status}`);
  }
}

class FakeStore implements Store {
  status = new Map<string, OrderStatus>();
  async applyStatus(id: string, status: OrderStatus): Promise<void> {
    this.status.set(id, status);
  }
}

test('processes published orders', async () => {
  const broker = new FakeBroker();
  const mailer = new FakeMailer();
  const store = new FakeStore();
  const pub = new Publisher(broker);

  for (const id of ['o1', 'o2', 'o3']) {
    await pub.publish({ order_id: id, status: 'created', customer_id: 'c1', email: `${id}@example.com`, total_cents: 1000 });
  }

  const ac = new AbortController();
  const done = new Processor(broker, mailer, store, 4).run(ac.signal);

  const deadline = Date.now() + 2000;
  while (mailer.sent.length < 3 && Date.now() < deadline) await sleep(10);
  ac.abort();
  await done;

  assert.equal(mailer.sent.length, 3);
  assert.equal(store.status.get('o2'), 'created');
});
