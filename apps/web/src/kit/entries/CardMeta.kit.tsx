import type { Card } from 'core';
import { CardMeta } from '../../components/CardMeta';
import type { KitEntry } from '../types';

const card: Card = { id: 'kit-meta', track: 'agentic-engineering', level: 'L2', lesson: 1, q: 1, format: 'cloze-config', input: 'typed', stem: [], why: [], answer: { accepted: ['system'] } };

export const kit: KitEntry = {
  name: 'CardMeta',
  states: [
    { label: 'review', render: () => <CardMeta card={card} isNew={false} /> },
    { label: 'new · order', render: () => <CardMeta card={{ ...card, track: 'first-aid', format: 'order-steps' }} isNew /> },
  ],
};
