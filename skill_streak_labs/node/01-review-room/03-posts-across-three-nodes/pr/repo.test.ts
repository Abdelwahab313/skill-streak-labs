import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Repo } from './repo.ts';
import { MemNode } from './memnode.ts';

const base = Date.UTC(2026, 9, 1, 12, 0, 0);

test('repo: create and list by author', async () => {
  const repo = new Repo(new MemNode(), new MemNode(), new MemNode());
  for (let i = 0; i < 5; i++) {
    await repo.create({ authorId: 42, body: 'hi', createdAt: new Date(base + i * 60_000) });
  }

  const got = await repo.byAuthor(42, 10);
  assert.equal(got.length, 5);
  assert.ok(got[0]!.createdAt > got[4]!.createdAt, 'want newest first');
});

test('repo: recent first page', async () => {
  const repo = new Repo(new MemNode(), new MemNode(), new MemNode());
  for (let i = 0; i < 30; i++) {
    await repo.create({ authorId: i, body: '', createdAt: new Date(base + i * 1000) });
  }

  const got = await repo.recent(10, 0);
  assert.equal(got.length, 10);
  assert.equal(got[0]!.createdAt.getTime(), base + 29_000);
});
