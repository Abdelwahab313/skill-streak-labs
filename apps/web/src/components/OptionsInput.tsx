import type { Card } from 'core';
import { Blocks } from './Blocks';

export interface OptionsInputProps {
  card: Card;
  /** The selected letter, or null. Selection is flow state (011 FR-007). */
  chosen: string | null;
  /** After Check the rows show the verdict and can no longer change (011 FR-011). */
  checked: boolean;
  onSelect: (letter: string) => void;
}

const letter = (i: number) => String.fromCharCode(65 + i);

type RowState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dimmed';

// Row states (011 FR-011) as `data-state`; app.css maps them to the ring and tint. All instant.
export function OptionsInput({ card, chosen, checked, onSelect }: OptionsInputProps) {
  const key = card.answer.key;
  return (
    <div role="radiogroup" className="options">
      {(card.options ?? []).map((blocks, i) => {
        const l = letter(i);
        const selected = chosen === l;
        let state: RowState = 'idle';
        if (checked) state = l === key ? 'correct' : selected ? 'wrong' : 'dimmed';
        else if (selected) state = 'selected';
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={selected}
            data-testid={`option-${l}`}
            data-state={state}
            className="option ring"
            disabled={checked}
            onClick={() => onSelect(l)}
          >
            <kbd className="keycap t-meta" aria-hidden="true">
              {i + 1}
            </kbd>
            <span className="letter t-meta">{l}</span>
            <Blocks blocks={blocks} muted={state === 'dimmed'} />
          </button>
        );
      })}
    </div>
  );
}
