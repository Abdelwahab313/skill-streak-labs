import { useState } from 'react';
import { useT } from '../app/copy';
import type { Card } from 'core';
import { Blocks } from './Blocks';
import { Button } from './Button';
import './orderSlots.css';

export interface OrderSlotsProps {
  card: Card;
  /** Original step indices in display order (`shuffledOrder` from the flow). */
  order: number[];
  /** Original step indices in the order the learner placed them. */
  placed: number[];
  checked: boolean;
  onPlace: (index: number) => void;
  /** Returns a placed step to the pool. */
  onUnplace: (index: number) => void;
  onUndo: () => void;
}

const letter = (i: number) => String.fromCharCode(65 + i);

/** The correct step index for each slot, from the answer key ("B, D, C, A"). */
export function correctOrder(card: Card): number[] {
  return (card.answer.key ?? '')
    .split(',')
    .map((l) => l.trim().charCodeAt(0) - 65)
    .filter((i) => i >= 0);
}

type SlotState = 'empty' | 'filled' | 'right' | 'wrong';

/**
 * Tap-to-slot ordering (014 FR-035): numbered slots fill in tap order; a placed step leaves a
 * dashed ghost in the pool and goes back when its slot is tapped; Undo takes back the last one.
 * After Check each slot is marked on its own and a wrong one says where it goes. Keys 1–9 and
 * Backspace stay Session's binding; the pool shows each step's key.
 */
export function OrderSlots({ card, order, placed, checked, onPlace, onUnplace, onUndo }: OrderSlotsProps) {
  const t = useT();
  const steps = card.steps ?? [];
  const correct = correctOrder(card);
  const left = steps.length - placed.length;
  // unplace (FR-037): a step that left its slot since the last render plays its way back into the pool.
  const [seen, setSeen] = useState(placed);
  const [returned, setReturned] = useState<number[]>([]);
  if (seen !== placed) {
    setSeen(placed);
    setReturned(seen.filter((i) => !placed.includes(i)));
  }

  const stateOf = (rank: number): SlotState => {
    const index = placed[rank];
    if (index === undefined) return 'empty';
    if (!checked) return 'filled';
    return correct[rank] === index ? 'right' : 'wrong';
  };

  return (
    <div className="order-slots">
      <ol data-testid="placed" className="slots">
        {steps.map((_, rank) => {
          const index = placed[rank];
          const state = stateOf(rank);
          return (
            <li key={rank} className="slot" data-state={state} data-testid={index === undefined ? undefined : `placed-${letter(index)}`}>
              <span className="slot-n t-label" aria-hidden="true">
                {rank + 1}
              </span>
              {index === undefined ? (
                <span className="slot-empty" aria-hidden="true">
                  {t('glyph.rankEmpty')}
                </span>
              ) : checked ? (
                <div className="slot-step">
                  <Blocks blocks={steps[index]!} />
                </div>
              ) : (
                <button type="button" className="slot-step" data-testid={`slot-${rank + 1}`} onClick={() => onUnplace(index)}>
                  <Blocks blocks={steps[index]!} />
                </button>
              )}
              {state === 'wrong' && index !== undefined && (
                <span className="slot-should t-label">{t('card.shouldBe', { n: correct.indexOf(index) + 1 })}</span>
              )}
            </li>
          );
        })}
      </ol>
      {!checked && (
        <>
          <div className="pool-head">
            <span className="t-caption pool-hint">{t('card.placeHint')}</span>
            <span className="t-label pool-left" data-testid="place-left">
              {t('card.placeLeft', { n: left })}
            </span>
          </div>
          <div role="group" className="pool">
            {order.map((i, pos) => {
              const used = placed.includes(i);
              return (
                <button
                  key={i}
                  type="button"
                  data-testid={`step-${letter(i)}`}
                  data-used={used || undefined}
                  data-returned={returned.includes(i) || undefined}
                  className="pool-chip"
                  disabled={used}
                  onClick={() => onPlace(i)}
                >
                  <kbd className="pool-key t-label" aria-hidden="true">
                    {pos + 1}
                  </kbd>
                  <Blocks blocks={steps[i]!} muted={used} />
                </button>
              );
            })}
          </div>
          <div className="pool-undo">
            <Button testid="undo" variant="quiet" label={t('action.undo')} disabled={placed.length === 0} onClick={onUndo} />
          </div>
        </>
      )}
    </div>
  );
}
