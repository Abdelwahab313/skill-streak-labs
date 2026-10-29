import type { Card } from 'core';
import { OrderSlots } from '../../components/OrderSlots';
import type { KitEntry } from '../types';

const p = (text: string) => [{ p: [{ t: text }] }];
const noop = () => {};

const firstAid: Card = {
  id: 'first-aid-kit-q01',
  track: 'first-aid',
  level: 'L1',
  lesson: 1,
  q: 1,
  format: 'order-steps',
  input: 'order',
  stem: p('An adult has collapsed in front of you. Put the first steps in order.'),
  why: p(''),
  steps: [
    p('Start chest compressions, hard and fast in the centre of the chest'),
    p('Check the area is safe for you to approach'),
    p('Call the emergency number and send someone for an AED'),
    p('Check for a response and for normal breathing'),
  ],
  answer: { key: 'B, D, C, A' },
};
const pool = [2, 0, 3, 1];

const agentic: Card = {
  ...firstAid,
  id: 'agentic-kit-q02',
  steps: [
    p('Write a first draft prompt'),
    p('Define the success criteria for the use case'),
    p('Iterate on the prompt, measuring each change against the tests'),
    p('Build a way to test outputs empirically against those criteria'),
  ],
  answer: { key: 'B, D, A, C' },
};

const at = (card: Card, placed: number[], checked = false) => () => (
  <OrderSlots card={card} order={pool} placed={placed} checked={checked} onPlace={noop} onUnplace={noop} onUndo={noop} />
);

export const kit: KitEntry = {
  name: 'OrderSlots',
  states: [
    { label: 'nothing placed · Check disabled', render: at(firstAid, []) },
    { label: 'two placed · ghosts in the pool', render: at(agentic, [1, 3]) },
    { label: 'all placed', render: at(firstAid, [1, 3, 2, 0]) },
    { label: 'checked · right', render: at(firstAid, [1, 3, 2, 0], true) },
    { label: 'checked · wrong · per-slot marks', render: at(agentic, [1, 0, 3, 2], true) },
  ],
};
