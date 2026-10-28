import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { refundHandler, withCaller } from './handler.ts';
import type { Charge, Store } from './handler.ts';
import { MemStore } from './memory.ts';

const fakePSP = { refund: async () => 'psp_re_1' };

async function post(store: Store, chargeId: string, body: string): Promise<{ status: number; text: string }> {
  const handler = refundHandler({ store, psp: fakePSP, newId: () => 're_1', now: () => new Date(1_700_000_000_000) });
  const server = createServer((req, res) => {
    withCaller(req, { agentId: 'agent_1', merchantId: 'm_1', roles: ['support'] });
    void handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/charges/${chargeId}/refunds`, { method: 'POST', body });
    return { status: res.status, text: await res.text() };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const captured = (over: Partial<Charge> = {}): Charge => ({
  id: 'ch_1', merchantId: 'm_1', pspRef: 'psp_ch_1', currency: 'EUR', captured: 100, refunded: 0, status: 'captured', ...over,
});

test('partial refund succeeds', async () => {
  const store = new MemStore(captured());
  const res = await post(store, 'ch_1', '{"amount":25,"currency":"EUR","reason":"damaged item"}');

  assert.equal(res.status, 201, res.text);
  assert.equal((await store.getCharge('ch_1')).refunded, 25);
  assert.equal(store.refunds.length, 1);
  assert.equal(store.refunds[0]!.status, 'succeeded');
});

test('over-refund rejected', async () => {
  const store = new MemStore(captured({ refunded: 90 }));
  const res = await post(store, 'ch_1', '{"amount":20,"currency":"EUR"}');
  assert.equal(res.status, 400);
});
