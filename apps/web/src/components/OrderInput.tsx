import { useCopy } from 'app';
import type { Card } from 'core';
import { Blocks } from './Blocks';
import { Button } from './Button';

export interface OrderInputProps {
  card: Card;
  /** Original step indices in display order (`shuffledOrder` from the flow). */
  order: number[];
  /** Original step indices in the order the learner placed them. */
  placed: number[];
  checked: boolean;
  onPlace: (index: number) => void;
  onUndo: () => void;
}

const letter = (i: number) => String.fromCharCode(65 + i);

// The placed steps are an ordered list (FR-003); below it the steps in their seeded shuffle, each a
// button that places it. Check lives in Session; `Backspace` outside a field is Session's undo.
export function OrderInput({ card, order, placed, checked, onPlace, onUndo }: OrderInputProps) {
  const steps = card.steps ?? [];
  const { t } = useCopy();
  return (
    <div className="order">
      <ol data-testid="placed" className="placed">
        {placed.map((i, rank) => (
          <li key={i} data-testid={`placed-${letter(i)}`}>
            <span className="rank t-meta">{rank + 1}</span>
            <Blocks blocks={steps[i]!} />
          </li>
        ))}
      </ol>
      <div role="group" className="steps">
        {order.map((i, pos) => {
          const rank = placed.indexOf(i);
          return (
            <button
              key={i}
              type="button"
              data-testid={`step-${letter(i)}`}
              data-placed={rank >= 0 || undefined}
              className="step ring"
              disabled={checked || rank >= 0}
              onClick={() => onPlace(i)}
            >
              <kbd className="keycap t-meta" aria-hidden="true">
                {pos + 1}
              </kbd>
              <span className="rank t-meta">{rank >= 0 ? String(rank + 1) : t('glyph.rankEmpty')}</span>
              <Blocks blocks={steps[i]!} />
            </button>
          );
        })}
      </div>
      <Button testid="undo" label={t('action.undo')} disabled={checked || placed.length === 0} onClick={onUndo} />
    </div>
  );
}
