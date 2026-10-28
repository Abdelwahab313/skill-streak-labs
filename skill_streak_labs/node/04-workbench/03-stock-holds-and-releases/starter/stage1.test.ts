import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InventoryService } from './inventory.ts';
import { assertInvariant, newService, wantStock } from './testkit.ts';
import { InsufficientStockError, InvalidQuantityError, UnknownSKUError } from './types.ts';

test('stage 1: reserve within stock', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  await s.reserve('A', 3);
  await wantStock(s, 'A', { supplied: 10, available: 7, reserved: 3 });
});

test('stage 1: reserve beyond stock is rejected with no partial hold', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  await s.reserve('A', 4);
  await assert.rejects(s.reserve('A', 7), InsufficientStockError);
  await wantStock(s, 'A', { supplied: 10, available: 6, reserved: 4 });
});

test('stage 1: addStock accumulates; state lives in the store', async () => {
  const { s, store, clock } = newService();
  await s.addStock('A', 5);
  await s.reserve('A', 5);
  await s.addStock('A', 5);
  await wantStock(new InventoryService(store, clock), 'A', { supplied: 10, available: 5, reserved: 5 });
});

test('stage 1: invalid quantity', async () => {
  const { s } = newService();
  await assert.rejects(s.addStock('A', 0), InvalidQuantityError);
  await assert.rejects(s.addStock('A', -3), InvalidQuantityError);
  await s.addStock('A', 5);
  for (const q of [0, -1, 1.5]) await assert.rejects(s.reserve('A', q), InvalidQuantityError, `qty ${q}`);
  await wantStock(s, 'A', { supplied: 5, available: 5 });
});

test('stage 1: unknown sku', async () => {
  const { s } = newService();
  await assert.rejects(s.reserve('Z', 1), UnknownSKUError);
  await assert.rejects(s.stock('Z'), UnknownSKUError);
});

test('stage 1: reservation IDs are unique', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) {
    const id = await s.reserve('A', 1);
    assert.ok(id, 'empty reservation ID');
    assert.ok(!seen.has(id), `duplicate reservation ID ${id}`);
    seen.add(id);
  }
  await assertInvariant(s, 'A');
});
