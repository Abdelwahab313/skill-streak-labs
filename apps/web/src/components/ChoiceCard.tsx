import type { ReactNode } from 'react';
import './choiceCard.css';

export interface ChoiceCardProps {
  title: string;
  checked: boolean;
  disabled?: boolean;
  onClick: () => void;
  testid?: string;
  /** The lines under the title. */
  children?: ReactNode;
}

/** One radio of a radiogroup drawn as a card: title and radio mark on top, details below. */
export function ChoiceCard({ title, checked, disabled, onClick, testid, children }: ChoiceCardProps) {
  return (
    <button type="button" role="radio" aria-checked={checked} data-testid={testid} className="choice-card" disabled={disabled} onClick={onClick}>
      <span className="choice-card-head">
        <span className="t-row-title">{title}</span>
        <span className="choice-card-radio" aria-hidden="true" />
      </span>
      {children}
    </button>
  );
}
