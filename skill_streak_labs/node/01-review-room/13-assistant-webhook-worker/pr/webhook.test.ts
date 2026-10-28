import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebhookReceiver, sign, type WebhookEvent } from './webhook.ts';
import { WorkerPool } from './worker.ts';

async function post(receiver: WebhookReceiver, body: string, headers: Record<string, string>): Promise<number> {
  const server = createServer(receiver.handle);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/webhooks/provider`, { method: 'POST', body, headers });
    await res.text();
    return res.status;
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('webhook is processed', async () => {
  const got: string[] = [];
  let processed!: () => void;
  const done = new Promise<void>((r) => (processed = r));

  const pool = new WorkerPool(2, async (e: WebhookEvent) => {
    got.push(e.id);
    processed();
  });
  pool.start();

  process.env.WEBHOOK_SECRET = 'test-secret';
  const receiver = new WebhookReceiver(pool);

  const body = JSON.stringify({ id: 'evt_1', type: 'charge.succeeded', created_at: 1700000000, data: { amount: 1200 } });
  const { timestamp, signature } = sign('test-secret', new Date(), body);

  const status = await post(receiver, body, {
    'x-provider-timestamp': timestamp,
    'x-provider-signature': signature,
  });
  assert.equal(status, 200);

  await Promise.race([done, new Promise((_, reject) => setTimeout(() => reject(new Error('event not processed')), 2000).unref())]);
  pool.stop();
  assert.deepEqual(got, ['evt_1']);
});

test('invalid signature rejected', async () => {
  const pool = new WorkerPool(1, async () => {});
  process.env.WEBHOOK_SECRET = 'test-secret';
  const receiver = new WebhookReceiver(pool);

  const status = await post(receiver, '{"id":"evt_2","type":"charge.failed"}', {
    'x-provider-timestamp': '1700000000',
    'x-provider-signature': 'deadbeef',
  });
  assert.equal(status, 401);
});
