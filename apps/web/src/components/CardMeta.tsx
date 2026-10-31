import type { Card } from 'core';
import { trackName, useT } from '../app/copy';
import type { EnKey } from '../app/copy';
import './cardMeta.css';

const FORMAT: Record<Card['format'], EnKey> = {
  mcq: 'format.mcq',
  'what-breaks': 'format.whatBreaks',
  'predict-output': 'format.predictOutput',
  'fill-blank': 'format.fillBlank',
  'debug-snippet': 'format.debugSnippet',
  'order-steps': 'format.orderSteps',
  'cloze-config': 'format.clozeConfig',
  'command-recall': 'format.commandRecall',
};

/** The line above a card's prompt: its track, its format, and whether it is new or a review. */
export function CardMeta({ card, isNew }: { card: Card; isNew: boolean }) {
  const t = useT();
  return (
    <ul className="card-meta t-label" data-testid="card-meta">
      <li className="card-meta-track">{trackName(card.track)}</li>
      <li>{t(FORMAT[card.format])}</li>
      <li>{t(isNew ? 'card.new' : 'card.review')}</li>
    </ul>
  );
}
