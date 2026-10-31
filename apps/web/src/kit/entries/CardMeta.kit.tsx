import type { Card } from 'core';
import { CardMeta } from '../../components/CardMeta';
import type { KitEntry } from '../types';

const card: Card = { id: 'kit-meta', track: 'agentic-engineering', level: 'L2', lesson: 1, q: 1, format: 'cloze-config', input: 'typed', stem: [], why: [], answer: { accepted: ['system'] } };

export const kit: KitEntry = {
  name: 'CardMeta',
  states: [
    { label: 'review', render: () => <CardMeta card={card} isNew={false} /> },
    { label: 'new · order', render: () => <CardMeta card={{ ...card, track: 'first-aid', format: 'order-steps' }} isNew /> },
    // The longest track and format names: at 360 the line may break once, never leaving `New` alone.
    { label: 'new · longest names', render: () => <CardMeta card={{ ...card, track: 'data-intensive', format: 'predict-output' }} isNew /> },
  ],
};
