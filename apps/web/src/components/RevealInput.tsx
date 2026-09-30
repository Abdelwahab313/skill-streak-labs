import { useCopy } from 'app';
import type { Card, Verdict } from 'core';
import { Blocks } from './Blocks';
import { Button } from './Button';

export interface RevealInputProps {
  card: Card;
  revealed: boolean;
  checked: boolean;
  onReveal: () => void;
  /** The self-grade click is this card's Check (011 FR-007). */
  onSelfGrade: (verdict: Verdict) => void;
}

export function RevealInput({ card, revealed, checked, onReveal, onSelfGrade }: RevealInputProps) {
  const { t } = useCopy();
  if (!revealed) return <Button testid="reveal" label={t('action.reveal')} onClick={onReveal} />;
  return (
    <div className="reveal-input">
      <Blocks blocks={card.answer.reveal ?? []} />
      <div className="actions">
        <Button testid="pass" label={t('action.pass')} tone="pass" disabled={checked} onClick={() => onSelfGrade('pass')} />
        <Button testid="fail" label={t('action.fail')} tone="fail" disabled={checked} onClick={() => onSelfGrade('fail')} />
      </div>
    </div>
  );
}
