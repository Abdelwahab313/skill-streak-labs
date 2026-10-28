import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Checker } from './health.ts';
import type { HealthResponse } from './health.ts';
import { newRouter, requireToken } from './router.ts';
import type { Handler } from './router.ts';

const okPinger = { ping: async () => {} };
const okPSP = { getBalance: async () => 125_000 };

async function serve(handler: Handler) {
  const server = createServer((req, res) => { void handler(req, res); });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { url, close: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}

test('health: all up', async () => {
  const checker = new Checker(okPinger, okPSP, '1.42.0');
  const srv = await serve(checker.handle);
  try {
    const res = await fetch(`${srv.url}/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as HealthResponse;
    assert.equal(body.status, 'up');
    assert.equal(body.checks.length, 2);
  } finally {
    await srv.close();
  }
});

test('router: health with token', async () => {
  const checker = new Checker(okPinger, okPSP, '1.42.0');
  const charges: Handler = (_req, res) => { res.end(); };
  const tokens = new Set(['svc-token']);
  const router = newRouter(charges, checker.handle, requireToken({ verify: (t) => tokens.has(t) }));
  const srv = await serve(router);
  try {
    const res = await fetch(`${srv.url}/health`, { headers: { Authorization: 'Bearer svc-token' } });
    assert.equal(res.status, 200);
    await res.arrayBuffer();
  } finally {
    await srv.close();
  }
});
