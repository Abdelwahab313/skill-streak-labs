import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './fixtures.ts';

test('a retry with the same key replays the response', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const body = '{"amount_cents":5000,"currency":"USD"}';
  const first = await s.post('sk_acme', '4f1c-retry', body);
  const second = await s.post('sk_acme', '4f1c-retry', body);

  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(second.text, first.text);
  assert.equal(second.replayed, true);
  assert.equal(second.location, first.location);
  assert.match(String(first.location), /^\/charges\/ch_/);
  assert.equal(s.api.count('tn_acme'), 1);
});

test('requests without a key always charge', async (t) => {
  const s = await startServer();
  t.after(s.close);
  await s.post('sk_acme', undefined, '{"amount_cents":100,"currency":"USD"}');
  await s.post('sk_acme', undefined, '{"amount_cents":100,"currency":"USD"}');
  assert.equal(s.api.count('tn_acme'), 2);
});

test('tenant comes from the API key', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const r = await s.post('sk_globex', 'k-1', '{"amount_cents":700,"currency":"EUR"}');
  assert.equal(r.json.tenant_id, 'tn_globex');
});

test('rejects an unknown API key', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const r = await s.post('sk_nope', 'k-1', '{"amount_cents":1,"currency":"USD"}');
  assert.equal(r.status, 401);
});
