import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create, newService, range, rng, wantBalanceIn } from './testkit.ts';
import {
  EUR, GBP, InsufficientFundsError, InvalidAmountError, InvalidCurrencyError, SameWalletError, UnknownRateError, USD,
} from './types.ts';

test('stage 4: currencies are isolated', async () => {
  const { s } = newService();
  await create(s, 'a');
  await s.depositIn('a', { amount: 100, currency: USD });
  await s.depositIn('a', { amount: 50, currency: EUR });
  await wantBalanceIn(s, 'a', USD, 100);
  await wantBalanceIn(s, 'a', EUR, 50);
  await wantBalanceIn(s, 'a', GBP, 0);
  await assert.rejects(s.withdrawIn('a', { amount: 60, currency: EUR }), InsufficientFundsError);
  await wantBalanceIn(s, 'a', EUR, 50);
  await assert.rejects(s.depositIn('a', { amount: 10, currency: '' }), InvalidCurrencyError);
});

test('stage 4: single-currency API is USD', async () => {
  const { s } = newService();
  await create(s, 'a');
  await s.deposit('a', 70);
  await wantBalanceIn(s, 'a', USD, 70);
  await wantBalanceIn(s, 'a', EUR, 0);
});

test('stage 4: transferIn moves only that currency', async () => {
  const { s } = newService();
  await create(s, 'a', 'b');
  await s.depositIn('a', { amount: 100, currency: USD });
  await s.depositIn('a', { amount: 100, currency: EUR });
  await s.transferIn('a', 'b', { amount: 40, currency: EUR });
  await wantBalanceIn(s, 'a', EUR, 60);
  await wantBalanceIn(s, 'b', EUR, 40);
  await wantBalanceIn(s, 'a', USD, 100);
  await wantBalanceIn(s, 'b', USD, 0);
  await assert.rejects(s.transferIn('a', 'b', { amount: 1, currency: GBP }), InsufficientFundsError);
});

test('stage 4: convert floors and rejects dust', async () => {
  const { s } = newService();
  await create(s, 'a');
  await s.depositIn('a', { amount: 1016, currency: USD });
  await s.setRate(USD, EUR, 9, 10);

  assert.deepEqual(await s.convert('a', { amount: 1000, currency: USD }, EUR), { amount: 900, currency: EUR });
  assert.deepEqual(await s.convert('a', { amount: 15, currency: USD }, EUR), { amount: 13, currency: EUR },
    '13.5 must floor to 13');
  await assert.rejects(s.convert('a', { amount: 1, currency: USD }, EUR), InvalidAmountError);

  await wantBalanceIn(s, 'a', USD, 1);
  await wantBalanceIn(s, 'a', EUR, 913);

  await assert.rejects(s.convert('a', { amount: 1, currency: USD }, GBP), UnknownRateError);
  await assert.rejects(s.convert('a', { amount: 100, currency: USD }, EUR), InsufficientFundsError);
  await assert.rejects(s.setRate(USD, GBP, 0, 1), InvalidAmountError);
});

test('stage 4: concurrent multi-currency transfers conserve each currency', async () => {
  const { s } = newService();
  const ids = range(5).map((i) => `w${i}`);
  for (const id of ids) {
    await s.create(id);
    await s.depositIn(id, { amount: 1000, currency: USD });
    await s.depositIn(id, { amount: 1000, currency: EUR });
  }
  const currencies = [USD, EUR];
  let ok = 0;
  const unexpected: unknown[] = [];
  await Promise.all(range(100).map(async (g) => {
    const r = rng(1000 + g);
    for (let i = 0; i < 50; i++) {
      try {
        await s.transferIn(ids[r(ids.length)]!, ids[r(ids.length)]!, {
          amount: 1 + r(30), currency: currencies[r(2)]!,
        });
        ok++;
      } catch (e) {
        if (!(e instanceof InsufficientFundsError || e instanceof SameWalletError)) unexpected.push(e);
      }
    }
  }));
  assert.equal(unexpected.length, 0,
    `transfer failed with ${unexpected[0]}; only InsufficientFundsError or SameWalletError are expected`);
  assert.ok(ok >= 2500, `only ${ok} of 5000 transfers succeeded; transfers must not fail under contention`);
  for (const c of currencies) {
    let total = 0;
    for (const id of ids) {
      const b = await s.balanceIn(id, c);
      assert.ok(b >= 0, `${id} ${c} negative: ${b}`);
      total += b;
    }
    assert.equal(total, 5000, `${c} total`);
  }
});
