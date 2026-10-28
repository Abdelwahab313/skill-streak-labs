import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create, newService, wantBalance } from './testkit.ts';
import { InsufficientFundsError, InvalidAmountError, SameWalletError, WalletNotFoundError } from './types.ts';

test('stage 2: transfer', async () => {
  const { s } = newService();
  await create(s, 'a', 'b');
  await s.deposit('a', 500);
  await s.transfer('a', 'b', 200);
  await wantBalance(s, 'a', 300);
  await wantBalance(s, 'b', 200);
});

test('stage 2: unknown destination leaves source untouched', async () => {
  const { s } = newService();
  await create(s, 'a');
  await s.deposit('a', 500);
  await assert.rejects(s.transfer('a', 'ghost', 200), WalletNotFoundError);
  await wantBalance(s, 'a', 500);
});

test('stage 2: unknown source', async () => {
  const { s } = newService();
  await create(s, 'b');
  await assert.rejects(s.transfer('ghost', 'b', 1), WalletNotFoundError);
  await wantBalance(s, 'b', 0);
});

test('stage 2: insufficient funds changes nothing', async () => {
  const { s } = newService();
  await create(s, 'a', 'b');
  await s.deposit('a', 100);
  await s.deposit('b', 7);
  await assert.rejects(s.transfer('a', 'b', 101), InsufficientFundsError);
  await wantBalance(s, 'a', 100);
  await wantBalance(s, 'b', 7);
});

test('stage 2: self transfer rejected', async () => {
  const { s } = newService();
  await create(s, 'a');
  await s.deposit('a', 100);
  await assert.rejects(s.transfer('a', 'a', 10), SameWalletError);
  await wantBalance(s, 'a', 100);
});

test('stage 2: non-positive transfer rejected', async () => {
  const { s } = newService();
  await create(s, 'a', 'b');
  await s.deposit('a', 100);
  await assert.rejects(s.transfer('a', 'b', 0), InvalidAmountError);
  await assert.rejects(s.transfer('a', 'b', -5), InvalidAmountError);
  await wantBalance(s, 'a', 100);
  await wantBalance(s, 'b', 0);
});
