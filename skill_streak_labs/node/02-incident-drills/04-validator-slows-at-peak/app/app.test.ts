import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { DEFAULT_RULES, Validator } from './validate.ts';
import { disposableDomains, validPayload } from './fixtures.ts';

const newValidator = () => new Validator(DEFAULT_RULES, disposableDomains(100));

test('accepts a valid payload', () => {
  assert.deepEqual(newValidator().validate(validPayload()), []);
});

test('flags bad email and missing country', () => {
  const p: Record<string, string> = { ...validPayload(), email: 'not-an-email' };
  delete p.country;
  assert.equal(newValidator().validate(p).length, 2);
});

test('rejects disposable email domains', () => {
  const errors = newValidator().validate({ ...validPayload(), email: 'x@Mailinator.com' });
  assert.deepEqual(errors, [{ field: 'email', reason: 'disposable domain' }]);
});

test('counts stats', () => {
  const v = newValidator();
  v.validate(validPayload());
  v.validate({});
  assert.deepEqual(v.getStats(), { validated: 2, rejected: 1 });
});

test('handler returns 422 on invalid input', async () => {
  const srv = newValidator().server();
  await new Promise<void>((resolve) => srv.listen(0, resolve));
  try {
    const { port } = srv.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/validate`, { method: 'POST', body: '{"email":"x"}' });
    assert.equal(res.status, 422);
  } finally {
    srv.close();
  }
});
