import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { patchUserHandler, withCaller } from './patch.ts';
import type { User } from './patch.ts';
import { MemRepo } from './memory.ts';

const sam: User = {
  id: 7, name: 'Sam', email: 'sam@example.com', emailVerified: true,
  avatarUrl: 'https://cdn.example.com/a/7.png', role: 'member', createdAt: '2025-01-01T00:00:00Z',
};

async function withServer(repo: MemRepo, caller: number | undefined, fn: (base: string) => Promise<void>) {
  const handler = patchUserHandler(repo);
  const server = createServer((req, res) => {
    if (caller !== undefined) withCaller(req, caller);
    void handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  try {
    await fn(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('patch updates only name', async () => {
  const repo = new MemRepo(sam);
  await withServer(repo, 7, async (base) => {
    const res = await fetch(`${base}/users/7`, { method: 'PATCH', body: '{"name":"Samira"}' });
    assert.equal(res.status, 200, await res.text());
  });
  const u = await repo.get(7);
  assert.equal(u.name, 'Samira');
  assert.equal(u.email, 'sam@example.com');
  assert.ok(u.avatarUrl);
});

test('patch unauthenticated', async () => {
  await withServer(new MemRepo(), undefined, async (base) => {
    const res = await fetch(`${base}/users/7`, { method: 'PATCH', body: '{}' });
    assert.equal(res.status, 401);
    await res.arrayBuffer();
  });
});

test('patch unknown user', async () => {
  await withServer(new MemRepo(), 7, async (base) => {
    const res = await fetch(`${base}/users/99`, { method: 'PATCH', body: '{"name":"x"}' });
    assert.equal(res.status, 404);
    await res.arrayBuffer();
  });
});
