import type { Block, Card } from 'core';
import { Reveal } from '../../components/Reveal';
import { RevealInput } from '../../components/RevealInput';
import type { KitEntry } from '../types';

const noop = () => {};
const p = (t: string): Block[] => [{ p: [{ t }] }];
const card: Card = {
  id: 'kit-reveal', track: 'agentic-engineering', level: 'L2', lesson: 1, q: 1, format: 'predict-output', input: 'reveal',
  stem: p('stem'),
  why: p('Every input phase contains all previous history plus the new message, so the requests carry 1,000, 2,000, 3,000 and 4,000 tokens: 10,000 in total, not 4,000.'),
  answer: { reveal: p('10000') },
};
const command: Card = { ...card, id: 'kit-reveal-cmd', format: 'command-recall', answer: { reveal: [{ code: 'kubectl rollout undo deployment/api --to-revision=3', lang: 'sh' }] } };

export const kit: KitEntry = {
  name: 'Reveal',
  states: [
    { label: 'before', render: () => <RevealInput card={card} revealed={false} checked={false} onReveal={noop} onSelfGrade={noop} /> },
    { label: 'answer shown', render: () => <RevealInput card={card} revealed checked={false} onReveal={noop} onSelfGrade={noop} /> },
    { label: 'answer shown · command', render: () => <RevealInput card={command} revealed checked={false} onReveal={noop} onSelfGrade={noop} /> },
    { label: 'graded · I knew it', render: () => <Reveal card={card} verdict="pass" response="" /> },
    { label: "graded · I didn't", render: () => <Reveal card={card} verdict="fail" response="" /> },
  ],
};
