import type { Block } from 'core';
import { t } from '../app/copy';
import { Blocks } from './Blocks';
import { CrossIcon, TickIcon } from './verdictIcons';
import './option.css';

/** idle and selected before Check; correct, wrong and dimmed after it (014 FR-020). */
export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dimmed';

export interface OptionProps {
  letter: string;
  blocks: Block[];
  state: OptionState;
  /** The learner's pick; after Check it adds "Your pick" to the row's tag. */
  picked: boolean;
  onSelect: () => void;
  /** Holds the pressed look, for /kit only. */
  pressed?: boolean;
  testid?: string;
}

function tag(state: OptionState, picked: boolean): string | null {
  if (state === 'correct') return t(picked ? 'card.yourPickAnswer' : 'card.answerTag');
  if (state === 'wrong') return t('card.yourPick');
  return null;
}

/** One answer row: letter badge, the option's blocks and, after Check, its tag. */
export function Option({ letter, blocks, state, picked, onSelect, pressed, testid }: OptionProps) {
  const checked = state === 'correct' || state === 'wrong' || state === 'dimmed';
  const label = tag(state, picked);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={picked}
      data-testid={testid}
      data-state={state}
      data-pressed={pressed || undefined}
      className="opt"
      disabled={checked}
      onClick={onSelect}
    >
      <span className="opt-badge t-label" aria-hidden={state === 'correct' || state === 'wrong' || undefined}>
        {state === 'correct' ? <TickIcon /> : state === 'wrong' ? <CrossIcon /> : letter}
      </span>
      {(state === 'correct' || state === 'wrong') && <span className="visually-hidden">{letter}</span>}
      <span className="opt-body t-option">
        <Blocks blocks={blocks} />
        {label && <span className="opt-tag t-label">{label}</span>}
      </span>
    </button>
  );
}
