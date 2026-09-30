import { useCopy } from 'app';
import type { Block, Card, Verdict } from 'core';
import { Blocks } from './Blocks';
import { Button } from './Button';

export interface RevealProps {
  card: Card;
  verdict: Verdict;
  /** What the learner submitted, in the form the flow gave `grade`. */
  response: string;
  /** "I was right" (001 FR-005): shown while the flow allows it. */
  canOverrule?: boolean;
  onOverrule?: () => void;
}

function correctAnswer(card: Card): string {
  return card.input === 'typed' ? (card.answer.accepted?.[0] ?? '') : (card.answer.key ?? '');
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

// 001 FR-007 order, inline below the input: verdict, chosen/correct diff on a fail, Why, Why not,
// Handle, Deeper or Probe. Session owns the `aria-live` wrapper and the next button.
export function Reveal({ card, verdict, response, canOverrule, onOverrule }: RevealProps) {
  const { t } = useCopy();
  const showDiff = verdict === 'fail' && card.input !== 'reveal';
  return (
    <div className="reveal">
      <p data-testid="verdict" className="verdict t-verdict" data-verdict={verdict}>
        {t(verdict === 'pass' ? 'verdict.pass' : 'verdict.fail')}
      </p>
      {showDiff && (
        <pre className="diff t-meta">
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
