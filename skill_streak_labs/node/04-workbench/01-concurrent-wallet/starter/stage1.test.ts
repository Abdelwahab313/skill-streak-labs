import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create, newService, wantBalance } from './testkit.ts';
import { InsufficientFundsError, InvalidAmountError, WalletExistsError, WalletNotFoundError } from './types.ts';
import { WalletService } from './wallet.ts';

test('stage 1: create and balance', async () => {
  const { s } = newService();
  await create(s, 'alice');
  await wantBalance(s, 'alice', 0);
  await assert.rejects(s.create('alice'), WalletExistsError);
  await assert.rejects(s.balance('nobody'), WalletNotFoundError);
});

test('stage 1: deposit and withdraw', async () => {
  const { s } = newService();
  await create(s, 'alice');
  await s.deposit('alice', 1000);
  await s.withdraw('alice', 300);
  await wantBalance(s, 'alice', 700);
});

test('stage 1: overdraft rejected', async () => {
  const { s } = newService();
  await create(s, 'alice');
  await s.deposit('alice', 100);
  await assert.rejects(s.withdraw('alice', 101), InsufficientFundsError);
  await wantBalance(s, 'alice', 100);
});

test('stage 1: non-positive or fractional amount rejected', async () => {
  const { s } = newService();
  await create(s, 'alice');
  await s.deposit('alice', 50);
  for (const amount of [0, -1, -500, 1.5, Number.NaN]) {
    await assert.rejects(s.deposit('alice', amount), InvalidAmountError, `deposit ${amount}`);
    await assert.rejects(s.withdraw('alice', amount), InvalidAmountError, `withdraw ${amount}`);
  }
  await wantBalance(s, 'alice', 50);
});

test('stage 1: unknown wallet', async () => {
  const { s } = newService();
  await assert.rejects(s.deposit('ghost', 10), WalletNotFoundError);
  await assert.rejects(s.withdraw('ghost', 10), WalletNotFoundError);
});

test('stage 1: state lives in the store (a restarted service sees it)', async () => {
  const { s, store } = newService();
  await create(s, 'alice');
  await s.deposit('alice', 42);
  const restarted = new WalletService(store);
  await wantBalance(restarted, 'alice', 42);
  await assert.rejects(restarted.create('alice'), WalletExistsError);
});
