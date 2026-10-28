import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { Counter, MemorySink } from './clicks.ts';

test('sequential increments and flush', async () => {
  const sink = new MemorySink();
  const c = new Counter(sink);
  for (let i = 0; i < 5; i++) c.inc('spring-sale');
  c.inc('newsletter');

  assert.equal(c.snapshot().get('spring-sale'), 5);
  await c.flush();
  assert.equal(sink.total('spring-sale'), 5);
  assert.equal(c.snapshot().size, 0);
});

async function post(c: Counter, path: string): Promise<number> {
  const srv = c.server();
  await new Promise<void>((resolve) => srv.listen(0, resolve));
  try {
    const { port } = srv.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST' });
    return res.status;
  } finally {
    srv.close();
  }
}

test('handler accepts a click', async () => {
  const c = new Counter(new MemorySink());
  assert.equal(await post(c, '/click?campaign=spring-sale'), 202);
  assert.equal(c.snapshot().get('spring-sale'), 1);
});

test('handler rejects a missing campaign', async () => {
  const c = new Counter(new MemorySink());
  assert.equal(await post(c, '/click'), 400);
});
