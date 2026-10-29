import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InventoryService } from './inventory.ts';
import { assertInvariant, FakeClock, GatedStore, newService, range, rng, wantState, wantStock, within } from './testkit.ts';
import { InsufficientStockError, InvalidQuantityError, InvalidTransitionError, UnknownSKUError } from './types.ts';

test('stage 3: no oversell on a hot SKU', async () => {
  const { s } = newService();
  await s.addStock('hot', 100);
  let ok = 0, insufficient = 0;
  const other: unknown[] = [];
  await Promise.all(range(1000).map(async () => {
    try {
      await s.reserve('hot', 1);
      ok++;
    } catch (e) {
      if (e instanceof InsufficientStockError) insufficient++;
      else other.push(e);
    }
  }));
  assert.deepEqual({ ok, insufficient, other: other.length }, { ok: 100, insufficient: 900, other: 0 },
    `other error: ${other[0]}`);
  await wantStock(s, 'hot', { supplied: 100, reserved: 100 });
});

test('stage 3: confirm racing cancel has exactly one winner', async () => {
  const { s } = newService();
  await s.addStock('A', 1000);
  const ids: string[] = [];
  for (let i = 0; i < 1000; i++) ids.push(await s.reserve('A', 1));
  const results = await Promise.all(ids.map(async (id) => {
    const [c, x] = await Promise.allSettled([s.confirm(id), s.cancel(id)]);
    const loser = [c, x].find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
    return { id, confirmed: c.status === 'fulfilled', cancelled: x.status === 'fulfilled', loser: loser?.reason };
  }));
  let sold = 0;
  for (const r of results) {
    assert.notEqual(r.confirmed, r.cancelled, `${r.id}: confirm ok=${r.confirmed} cancel ok=${r.cancelled}`);
    assert.ok(r.loser instanceof InvalidTransitionError, `${r.id}: losing call got ${r.loser}, want InvalidTransitionError`);
    if (r.confirmed) sold++;
    await wantState(s, r.id, r.confirmed ? 'confirmed' : 'cancelled');
  }
  const st = await assertInvariant(s, 'A');
  assert.equal(st.sold, sold);
  assert.equal(st.reserved, 0);
});

test('stage 3: random concurrent ops keep the invariant', async () => {
  const { s } = newService();
  const skus = ['A', 'B', 'C'];
  for (const k of skus) await s.addStock(k, 500);
  const sold = [0, 0, 0];
  await Promise.all(range(100).map(async (g) => {
    const r = rng(g + 7);
    for (let i = 0; i < 50; i++) {
      const k = r(3);
      const qty = 1 + r(5);
      let id: string;
      try { id = await s.reserve(skus[k]!, qty); } catch { continue; }
      const ok = () => { sold[k]! += qty; };
      switch (r(4)) {
        case 0: await s.confirm(id).then(ok, () => {}); break;
        case 1: await s.cancel(id).catch(() => {}); break;
        case 2: await s.cancel(id).catch(() => {}); await s.cancel(id).catch(() => {}); break;
        case 3: await s.confirm(id).then(ok, () => {}); await s.confirm(id).catch(() => {}); break;
      }
    }
  }));
  for (const [k, name] of skus.entries()) {
    const st = await assertInvariant(s, name);
    assert.equal(st.sold, sold[k], `${name} sold`);
    assert.equal(st.reserved, 0, `${name} reserved`);
  }
});

test('stage 3: reserveMany is all-or-nothing', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  await s.addStock('B', 1);
  await assert.rejects(s.reserveMany([{ sku: 'A', qty: 5 }, { sku: 'B', qty: 2 }]), InsufficientStockError);
  await wantStock(s, 'A', { supplied: 10, available: 10 });
  await assert.rejects(s.reserveMany([{ sku: 'A', qty: 1 }, { sku: 'Z', qty: 1 }]), UnknownSKUError);
  await assert.rejects(s.reserveMany([{ sku: 'A', qty: 6 }, { sku: 'A', qty: 6 }]), InsufficientStockError,
    'the same SKU twice counts as 12');
  await assert.rejects(s.reserveMany([]), InvalidQuantityError);

  const id = await s.reserveMany([{ sku: 'A', qty: 5 }, { sku: 'B', qty: 1 }]);
  await s.confirm(id);
  await wantStock(s, 'A', { supplied: 10, available: 5, sold: 5 });
  await wantStock(s, 'B', { supplied: 1, sold: 1 });
});

test('stage 3: a reservation on one SKU does not wait for another SKU', async () => {
  const store = new GatedStore();
  const s = new InventoryService(store, new FakeClock());
  await s.addStock('A', 10);
  await s.addStock('B', 10);

  // Pause reserve(A) inside its first store call, then reserve B meanwhile.
  store.arm();
  const a = s.reserve('A', 1);
  await within(store.entered, 5_000, 'reserve(A) reaching the store');
  try {
    await within(s.reserve('B', 1), 2_000, 'reserve(B) while reserve(A) is paused (one lock serializes every SKU?)');
  } finally {
    store.release();
    await a.catch(() => {});
  }
  await a;
  await wantStock(s, 'A', { supplied: 10, available: 9, reserved: 1 });
  await wantStock(s, 'B', { supplied: 10, available: 9, reserved: 1 });
});

test('stage 3: opposite-order multi-SKU orders do not deadlock', async () => {
  const { s } = newService();
  await s.addStock('A', 1_000_000);
  await s.addStock('B', 1_000_000);
  const work = Promise.all(range(100).map(async (g) => {
    const items = g % 2 === 0
      ? [{ sku: 'A', qty: 1 }, { sku: 'B', qty: 1 }]
      : [{ sku: 'B', qty: 1 }, { sku: 'A', qty: 1 }];
    for (let i = 0; i < 50; i++) {
      const id = await s.reserveMany(items).catch(() => undefined);
      if (id) await s.cancel(id).catch(() => {});
    }
  }));
  await within(work, 10_000, 'multi-SKU reservations');
  await wantStock(s, 'A', { supplied: 1_000_000, available: 1_000_000 });
  await wantStock(s, 'B', { supplied: 1_000_000, available: 1_000_000 });
});
