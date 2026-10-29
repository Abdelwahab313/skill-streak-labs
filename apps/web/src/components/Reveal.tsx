import type { Block, Card, Verdict as Graded } from 'core';
import { t } from '../app/copy';
import { Blocks } from './Blocks';
import { Button } from './Button';
import { Verdict, type VerdictKind } from './Verdict';
import './reveal.css';

export interface RevealProps {
  card: Card;
  verdict: Graded;
  /** What the learner submitted, in the form the flow gave `grade`. */
  response: string;
  /** The learner counted a typed answer as right (014 FR-032): the verdict reads "Counted as right". */
  overruled?: boolean;
  /** "Count mine as right": shown while the flow allows it. */
  canOverrule?: boolean;
  onOverrule?: () => void;
}

function correctAnswer(card: Card): string {
  return card.input === 'typed' ? (card.answer.accepted?.[0] ?? '') : (card.answer.key ?? '');
}

function kindOf(card: Card, verdict: Graded, overruled?: boolean): VerdictKind {
  if (verdict === 'pass') return overruled ? 'overruled' : 'pass';
  return card.input === 'reveal' ? 'selfFail' : 'fail';
}

function Section({ title, blocks }: { title: string; blocks?: Block[] }) {
  if (!blocks || blocks.length === 0) return null;
  return (
    <div className="reveal-section">
      <h2 className="t-label">{title}</h2>
      <Blocks blocks={blocks} />
    </div>
  );
}

/** The verdict block under the input: the verdict line, the typed diff on a fail, then the explanation. */
export function Reveal({ card, verdict, response, overruled, canOverrule, onOverrule }: RevealProps) {
  const kind = kindOf(card, verdict, overruled);
  const showDiff = kind === 'fail' && card.input === 'typed';
  return (
    <div className="verdict-panel" data-kind={kind}>
      <Verdict kind={kind} answer={card.input === 'options' ? card.answer.key : undefined} />
      {showDiff && (
        <pre className="diff t-code">
          <del data-testid="diff-chosen">{`${t('glyph.diffMinus')} ${response}`}</del>
          {'\n'}
          <ins data-testid="diff-correct">{`${t('glyph.diffPlus')} ${correctAnswer(card)}`}</ins>
        </pre>
      )}
      <Section title={t('section.why')} blocks={card.why} />
      <Section title={t('section.whyNot')} blocks={card.whyNot} />
      <Section title={t('section.handle')} blocks={card.handle} />
      <Section title={t(card.deeperKind === 'probe' ? 'section.probe' : 'section.deeper')} blocks={card.deeper} />
      {canOverrule && onOverrule && <Button testid="overrule" label={t('action.overrule')} onClick={onOverrule} />}
    </div>
  );
}
