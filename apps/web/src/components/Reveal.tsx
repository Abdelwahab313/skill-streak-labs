import type { Card, Verdict as Graded } from 'core';
import { AnswerPair } from './AnswerPair';
import { Explanation } from './Explanation';
import { Verdict, type VerdictKind } from './Verdict';
import './reveal.css';

export interface RevealProps {
  card: Card;
  verdict: Graded;
  /** What the learner submitted, in the form the flow gave `grade`. */
  response: string;
  /** The learner counted a typed answer as right (014 FR-032): the verdict reads "Counted as right". */
  overruled?: boolean;
  /** XP the answer earned, for the verdict line (016). */
  earned?: number;
  /** Sends a problem report for this card (FR-057); the screen binds it to the report port. */
  onSendReport?: (note: string) => Promise<void>;
}

function correctAnswer(card: Card): string {
  return card.input === 'typed' ? (card.answer.accepted?.[0] ?? '') : (card.answer.key ?? '');
}

function kindOf(card: Card, verdict: Graded, overruled?: boolean): VerdictKind {
  if (verdict === 'pass') return overruled ? 'overruled' : 'pass';
  return card.input === 'reveal' ? 'selfFail' : 'fail';
}

/** The verdict block under the input: the verdict line, both answers on a typed miss, then the explanation. */
export function Reveal({ card, verdict, response, overruled, earned, onSendReport }: RevealProps) {
  const kind = kindOf(card, verdict, overruled);
  const showPair = card.input === 'typed' && (kind === 'fail' || kind === 'overruled');
  return (
    <div className="verdict-panel" data-kind={kind}>
      <Verdict kind={kind} answer={card.input === 'options' ? card.answer.key : undefined} earned={earned} />
      {showPair && <AnswerPair typed={response} accepted={correctAnswer(card)} />}
      <Explanation key={card.id} card={card} pick={card.input === 'options' ? response : null} onSendReport={onSendReport} />
    </div>
  );
}
