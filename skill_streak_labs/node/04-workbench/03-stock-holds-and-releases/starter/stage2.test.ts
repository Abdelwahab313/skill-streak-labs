import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newService, wantState, wantStock } from './testkit.ts';
import { InvalidTransitionError, UnknownReservationError } from './types.ts';

test('stage 2: confirm moves reserved to sold', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  const id = await s.reserve('A', 3);
  await wantState(s, id, 'reserved');
  await s.confirm(id);
  await wantState(s, id, 'confirmed');
  await wantStock(s, 'A', { supplied: 10, available: 7, sold: 3 });
});

test('stage 2: cancel returns stock', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  const id = await s.reserve('A', 3);
  await s.cancel(id);
  await wantState(s, id, 'cancelled');
  await wantStock(s, 'A', { supplied: 10, available: 10 });
});

test('stage 2: repeated cancel is idempotent', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  const id = await s.reserve('A', 3);
  for (let i = 0; i < 3; i++) await s.cancel(id);
  await wantStock(s, 'A', { supplied: 10, available: 10 });
});

test('stage 2: repeated confirm is idempotent', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  const id = await s.reserve('A', 3);
  for (let i = 0; i < 3; i++) await s.confirm(id);
  await wantStock(s, 'A', { supplied: 10, available: 7, sold: 3 });
});

test('stage 2: illegal transitions rejected', async () => {
  const { s } = newService();
  await s.addStock('A', 10);
  const cancelled = await s.reserve('A', 2);
  const confirmed = await s.reserve('A', 3);
  await s.cancel(cancelled);
  await s.confirm(confirmed);
  await assert.rejects(s.confirm(cancelled), InvalidTransitionError);
  await assert.rejects(s.cancel(confirmed), InvalidTransitionError);
  await wantState(s, cancelled, 'cancelled');
  await wantState(s, confirmed, 'confirmed');
  await wantStock(s, 'A', { supplied: 10, available: 7, sold: 3 });
});

test('stage 2: unknown reservation', async () => {
  const { s } = newService();
  await assert.rejects(s.confirm('nope'), UnknownReservationError);
  await assert.rejects(s.cancel('nope'), UnknownReservationError);
  await assert.rejects(s.state('nope'), UnknownReservationError);
});
