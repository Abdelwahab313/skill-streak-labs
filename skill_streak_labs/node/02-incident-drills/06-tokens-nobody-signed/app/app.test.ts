import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sign } from './jwt.ts';
import { call, claims, fixedNow, testKey } from './fixtures.ts';

test('GET /me with a valid token', async () => {
  assert.equal(await call('GET', '/me', sign(testKey, claims('user'))), 200);
});

test('GET /me without a token', async () => {
  assert.equal(await call('GET', '/me'), 401);
});

test('admin route forbids the user role', async () => {
  assert.equal(await call('POST', '/admin/users/usr_7/ban', sign(testKey, claims('user'))), 403);
});

test('admin route allows the admin role', async () => {
  assert.equal(await call('POST', '/admin/users/usr_7/ban', sign(testKey, claims('admin'))), 200);
});

test('rejects a token signed with the wrong key', async () => {
  const tok = sign(Buffer.from('attacker-guess'), claims('admin'));
  assert.equal(await call('POST', '/admin/users/usr_7/ban', tok), 401);
});

test('rejects a tampered payload', async () => {
  const user = sign(testKey, claims('user')).split('.');
  const admin = sign(testKey, claims('admin')).split('.');
  const forged = `${user[0]}.${admin[1]}.${user[2]}`;
  assert.equal(await call('POST', '/admin/users/usr_7/ban', forged), 401);
});

test('rejects expired tokens and the wrong issuer', async () => {
  const expired = { ...claims('user'), exp: fixedNow.getTime() / 1000 - 60 };
  const issuer = { ...claims('user'), iss: 'evil.example' };
  assert.equal(await call('GET', '/me', sign(testKey, expired)), 401);
  assert.equal(await call('GET', '/me', sign(testKey, issuer)), 401);
});
