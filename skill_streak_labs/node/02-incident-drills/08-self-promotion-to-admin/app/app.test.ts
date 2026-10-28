import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, patch } from './fixtures.ts';

test('updates the name only', async () => {
  const repo = fixture();
  assert.equal(await patch(repo, 'tok_ada', '{"name":"Ada L."}'), 200);
  const u = repo.get('usr_1');
  assert.equal(u?.name, 'Ada L.');
  assert.equal(u?.email, 'ada@example.com');
  assert.equal(u?.email_verified, true);
});

test('an email change resets verification', async () => {
  const repo = fixture();
  await patch(repo, 'tok_ada', '{"email":"ada@new.example"}');
  assert.equal(repo.get('usr_1')?.email_verified, false);
});

test('rejects an invalid email', async () => {
  assert.equal(await patch(fixture(), 'tok_ada', '{"email":"nope"}'), 422);
});

test('refuses role changes', async () => {
  const repo = fixture();
  assert.equal(await patch(repo, 'tok_ada', '{"role":"admin"}'), 403);
  assert.equal(repo.get('usr_1')?.role, 'user');
});

test('requires auth', async () => {
  assert.equal(await patch(fixture(), undefined, '{"name":"x"}'), 401);
});
