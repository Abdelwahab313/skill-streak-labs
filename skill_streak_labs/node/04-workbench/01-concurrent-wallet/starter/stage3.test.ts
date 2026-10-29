import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create, newService, range, rng, wantBalance, within } from './testkit.ts';
import { InsufficientFundsError, SameWalletError } from './types.ts';
import { WalletService } from './wallet.ts';

test('stage 3: concurrent deposits lose no updates', async () => {
  const { s } = newService();
  await create(s, 'a');
  const failures: unknown[] = [];
  await Promise.all(range(100).map(async () => {
    for (let i = 0; i < 100; i++) {
      try { await s.deposit('a', 1); } catch (e) { failures.push(e); }
    }
  }));
  assert.equal(failures.length, 0, `deposits failed: ${failures[0]}`);
  await wantBalance(s, 'a', 10_000);
});

test('stage 3: concurrent withdraws never overdraw', async () => {
  const { s } = newService();
  await create(s, 'a');
  await s.deposit('a', 1000);
  let ok = 0, insufficient = 0;
  const other: unknown[] = [];
  await Promise.all(range(200).map(async () => {
    try {
      await s.withdraw('a', 10);
      ok++;
    } catch (e) {
      if (e instanceof InsufficientFundsError) insufficient++;
      else other.push(e);
    }
  }));
  assert.deepEqual({ ok, insufficient, other: other.length }, { ok: 100, insufficient: 100, other: 0 },
    `other error: ${other[0]}`);
  await wantBalance(s, 'a', 0);
});

test('stage 3: random concurrent transfers conserve the total', async () => {
  const { s, store } = newService();
  const ids = range(10).map((i) => `w${i}`);
  for (const id of ids) {
    await s.create(id);
    await s.deposit(id, 1000);
  }
  let ok = 0;
  const unexpected: unknown[] = [];
  await Promise.all(range(100).map(async (g) => {
    const r = rng(g + 1);
    for (let i = 0; i < 100; i++) {
      try {
        await s.transfer(ids[r(ids.length)]!, ids[r(ids.length)]!, 1 + r(50));
        ok++;
      } catch (e) {
        if (!(e instanceof InsufficientFundsError || e instanceof SameWalletError)) unexpected.push(e);
      }
    }
  }));
  assert.equal(unexpected.length, 0,
    `transfer failed with ${unexpected[0]}; only InsufficientFundsError or SameWalletError are expected`);
  assert.ok(ok >= 5000, `only ${ok} of 10000 transfers succeeded; transfers must not fail under contention`);
  const fresh = new WalletService(store);
  let total = 0;
  for (const id of ids) {
    const b = await fresh.balance(id);
    assert.ok(b >= 0, `${id} went negative: ${b}`);
    total += b;
  }
  assert.equal(total, 10_000, 'money created or destroyed');
});

test('stage 3: opposite-direction transfers do not deadlock', async () => {
  const { s } = newService();
  await create(s, 'a', 'b');
  await s.deposit('a', 1_000_000);
  await s.deposit('b', 1_000_000);
  const work = Promise.all(range(100).map(async (g) => {
    const [from, to] = g % 2 === 0 ? ['a', 'b'] : ['b', 'a'];
    for (let i = 0; i < 100; i++) await s.transfer(from!, to!, 1);
  }));
  await within(work, 10_000, 'opposite transfers');
  assert.equal((await s.balance('a')) + (await s.balance('b')), 2_000_000);
});
