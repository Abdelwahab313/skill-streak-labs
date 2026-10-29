import type { Card } from 'core';
import { Option, type OptionState } from './Option';

export interface OptionsInputProps {
  card: Card;
  /** The selected letter, or null. Selection is flow state (011 FR-007). */
  chosen: string | null;
  /** After Check the rows show the verdict and can no longer change (011 FR-011). */
  checked: boolean;
  onSelect: (letter: string) => void;
}

const letter = (i: number) => String.fromCharCode(65 + i);

function stateOf(l: string, chosen: string | null, key: string | undefined, checked: boolean): OptionState {
  if (checked) return l === key ? 'correct' : l === chosen ? 'wrong' : 'dimmed';
  return l === chosen ? 'selected' : 'idle';
}

/** The answer rows of an options card (014 FR-020); state changes follow the `select` motion. */
export function OptionsInput({ card, chosen, checked, onSelect }: OptionsInputProps) {
  return (
    <div role="radiogroup" className="opt-list">
      {(card.options ?? []).map((blocks, i) => {
        const l = letter(i);
        return (
          <Option
            key={l}
            letter={l}
            blocks={blocks}
            state={stateOf(l, chosen, card.answer.key, checked)}
            picked={chosen === l}
            onSelect={() => onSelect(l)}
            testid={`option-${l}`}
          />
        );
      })}
    </div>
  );
}
