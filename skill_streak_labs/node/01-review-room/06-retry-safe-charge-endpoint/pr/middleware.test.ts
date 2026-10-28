import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { HEADER, MemoryStore, idempotency } from './middleware.ts';
import type { Handler } from './middleware.ts';

function chargeHandler(counter: { calls: number }): Handler {
  return async (_req, res) => {
    counter.calls++;
    res.setHeader('Content-Type', 'application/json');
    res.statusCode = 201;
    res.end(JSON.stringify({ charge_id: `ch_${counter.calls}`, status: 'succeeded' }));
  };
}

async function withServer(handler: Handler, fn: (post: (key?: string) => Promise<Response>) => Promise<void>) {
  const server = createServer((req, res) => { void handler(req, res); });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/charges`;
  const post = (key?: string) =>
    fetch(url, {
      method: 'POST',
      headers: key ? { [HEADER]: key } : {},
      body: JSON.stringify({ amount: 1999, currency: 'usd' }),
    });
  try {
    await fn(post);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('retry with same key replays first response', async () => {
  const counter = { calls: 0 };
  await withServer(idempotency(new MemoryStore())(chargeHandler(counter)), async (post) => {
    const first = await post('key-abc');
    const firstBody = await first.text();
    const second = await post('key-abc');
    const secondBody = await second.text();

    assert.equal(counter.calls, 1);
    assert.equal(secondBody, firstBody);
    assert.equal(second.headers.get('idempotent-replayed'), 'true');
  });
});

test('no key passes through', async () => {
  const counter = { calls: 0 };
  await withServer(idempotency(new MemoryStore())(chargeHandler(counter)), async (post) => {
    await (await post()).text();
    await (await post()).text();
    assert.equal(counter.calls, 2);
  });
});
