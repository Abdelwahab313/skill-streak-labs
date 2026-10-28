import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from './logger.ts';
import { Processor, type Order } from './processor.ts';

const ok = {
  reserve: async () => {},
  capture: async () => {},
  orderConfirmed: async () => {},
};

function order(id: string): Order {
  return {
    id,
    customer_id: 'c1',
    email: '',
    phone: '',
    shipping: { line1: '', city: '', postal_code: '', country: '' },
    card_last4: '',
    card_bin: '',
    total_cents: 4999,
    items: [],
  };
}

test('process counts and logs', async () => {
  const lines: string[] = [];
  const logger = createLogger({ level: 'info', sink: { write: (l) => lines.push(l) } });
  const p = new Processor(ok, ok, ok, logger);

  for (const id of ['o1', 'o2']) {
    await p.process(order(id));
  }

  assert.equal(p.processed.total(), 2);
  assert.ok(lines.some((l) => l.includes('"msg":"order processed"')), `missing completion log:\n${lines.join('')}`);
});
