import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { currentBuild, healthz } from './healthz.ts';
import { newInternalServer } from './server.ts';

async function withServer(handler: ReturnType<typeof healthz>, fn: (base: string) => Promise<void>) {
  const server = newInternalServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await fn(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('healthz returns build and uptime', async () => {
  await withServer(healthz({ version: '1.8.3', commit: 'abc123' }, () => 90_400), async (base) => {
    const res = await fetch(`${base}/healthz`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await res.json(), { status: 'ok', version: '1.8.3', commit: 'abc123', uptimeSeconds: 90 });
  });
});

test('healthz supports HEAD', async () => {
  await withServer(healthz({ version: '1.8.3', commit: 'abc123' }), async (base) => {
    const res = await fetch(`${base}/healthz`, { method: 'HEAD' });
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '');
  });
});

test('healthz rejects other methods', async () => {
  await withServer(healthz(currentBuild()), async (base) => {
    const res = await fetch(`${base}/healthz`, { method: 'POST' });
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('allow'), 'GET, HEAD');
    await res.arrayBuffer();
  });
});

test('currentBuild never has an empty commit', () => {
  assert.equal(currentBuild({}).commit, 'unknown');
  assert.equal(currentBuild({ GIT_SHA: '', APP_VERSION: '' }).version, 'dev');
  assert.deepEqual(currentBuild({ GIT_SHA: 'abc', APP_VERSION: '1.8.3' }), { version: '1.8.3', commit: 'abc' });
});
