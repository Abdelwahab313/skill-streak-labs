import type { Block, Card, Verdict } from 'core';
import { t } from '../app/copy';
import { Blocks } from './Blocks';
import { Button } from './Button';
import { InfoIcon } from './verdictIcons';
import './revealInput.css';

export interface RevealInputProps {
  card: Card;
  revealed: boolean;
  checked: boolean;
  onReveal: () => void;
  /** The self-grade click is this card's Check (011 FR-007). */
  onSelfGrade: (verdict: Verdict) => void;
}

/** A one-line answer with no code reads large, in the `answer` role; anything longer stays as blocks. */
function shortAnswer(blocks: Block[]): string | null {
  const only = blocks.length === 1 ? blocks[0] : undefined;
  if (!only || !('p' in only)) return null;
  const text = only.p.map((s) => ('t' in s ? s.t : s.c)).join('');
  return text.length <= 24 && !text.includes('\n') ? text : null;
}

/**
 * The reveal input (014 FR-034): think first, then the answer alone with the grade question. Once graded
 * it renders nothing; the verdict block below carries the answer's explanation.
 */
export function RevealInput({ card, revealed, checked, onReveal, onSelfGrade }: RevealInputProps) {
  if (checked) return null;
  if (!revealed) {
    return (
      <div className="rv">
        <p className="rv-think t-caption">
          <InfoIcon />
          <span>{t('card.thinkFirst')}</span>
        </p>
        <Button variant="primary" block testid="reveal" label={t('action.reveal')} onClick={onReveal} />
      </div>
    );
  }
  const blocks = card.answer.reveal ?? [];
  const short = shortAnswer(blocks);
  return (
    <div className="rv">
      <div className="rv-answer">
        <p className="t-label rv-label">{t('card.answerLabel')}</p>
        {short ? <p className="t-answer rv-short">{short}</p> : <Blocks blocks={blocks} />}
        <p className="t-body">{t('card.gradeAsk')}</p>
      </div>
      <div className="rv-grade">
        <Button variant="secondary" block testid="fail" label={t('action.fail')} onClick={() => onSelfGrade('fail')} />
        <Button variant="primary" block testid="pass" label={t('action.pass')} onClick={() => onSelfGrade('pass')} />
      </div>
    </div>
  );
}
