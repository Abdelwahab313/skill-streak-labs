// OrderSlots: tap-to-slot ordering, ghosts, tap to return, Undo, per-slot marks (014 FR-035; T024).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useReducer } from 'react';
import { initSession, keyToEvent, reduceSession, shuffledOrder, type SessionEvent, type SessionState } from 'app';
import type { Card } from 'core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { OrderSlots, correctOrder } from '../../src/components/OrderSlots';

afterEach(cleanup);

const p = (text: string) => [{ p: [{ t: text }] }];
const order: Card = {
  id: 'go-L2-01-q03',
  track: 'go',
  level: 'L2',
  lesson: 1,
  q: 3,
  format: 'order-steps',
  input: 'order',
  stem: p('stem'),
  why: p('because'),
  steps: [p('s1'), p('s2'), p('s3'), p('s4')],
  answer: { key: 'B, D, C, A' },
};
const display = shuffledOrder(order.id, 4);
const letter = (i: number) => String.fromCharCode(65 + i);
const noop = () => {};

const slots = () => [...screen.getByTestId('placed').querySelectorAll('li')];

describe('OrderSlots', () => {
  it('reads the correct order from the answer key', () => {
    expect(correctOrder(order)).toEqual([1, 3, 2, 0]);
  });

  it('starts with every slot empty and numbered, the pool keyed 1 to n, nothing to undo', () => {
    render(<OrderSlots card={order} order={display} placed={[]} checked={false} onPlace={noop} onUnplace={noop} onUndo={noop} />);
    expect(slots().map((li) => li.dataset.state)).toEqual(['empty', 'empty', 'empty', 'empty']);
    expect(slots().map((li) => li.querySelector('.slot-n')!.textContent)).toEqual(['1', '2', '3', '4']);
    expect(display.map((i) => screen.getByTestId(`step-${letter(i)}`).querySelector('kbd')!.textContent)).toEqual(['1', '2', '3', '4']);
    expect(screen.getByTestId('place-left').textContent).toBe(t('card.placeLeft', { n: 4 }));
    expect(screen.getByText(t('card.placeHint'))).toBeTruthy();
    expect((screen.getByTestId('undo') as HTMLButtonElement).disabled).toBe(true);
  });

  it('fills slots in tap order and leaves a disabled ghost in the pool', () => {
    const onPlace = vi.fn();
    const placed = [display[2]!, display[0]!];
    render(<OrderSlots card={order} order={display} placed={placed} checked={false} onPlace={onPlace} onUnplace={noop} onUndo={noop} />);
    expect(slots().map((li) => li.dataset.state)).toEqual(['filled', 'filled', 'empty', 'empty']);
    expect(slots()[0]!.textContent).toBe(`1s${display[2]! + 1}`);
    const ghost = screen.getByTestId(`step-${letter(display[2]!)}`) as HTMLButtonElement;
    expect(ghost.disabled).toBe(true);
    expect(ghost.hasAttribute('data-used')).toBe(true);
    const free = screen.getByTestId(`step-${letter(display[1]!)}`) as HTMLButtonElement;
    fireEvent.click(free);
    expect(onPlace).toHaveBeenCalledWith(display[1]);
    expect(screen.getByTestId('place-left').textContent).toBe(t('card.placeLeft', { n: 2 }));
    expect((screen.getByTestId('undo') as HTMLButtonElement).disabled).toBe(false);
  });

  it('returns a placed step to the pool when its slot is tapped', () => {
    const onUnplace = vi.fn();
    render(<OrderSlots card={order} order={display} placed={[3, 1]} checked={false} onPlace={noop} onUnplace={onUnplace} onUndo={noop} />);
    fireEvent.click(screen.getByTestId('slot-2'));
    expect(onUnplace).toHaveBeenCalledWith(1);
  });

  it('after Check marks each slot on its own and says where a wrong step goes', () => {
    render(<OrderSlots card={order} order={display} placed={[1, 0, 2, 3]} checked onPlace={noop} onUnplace={noop} onUndo={noop} />);
    expect(slots().map((li) => li.dataset.state)).toEqual(['right', 'wrong', 'right', 'wrong']);
    expect(slots()[1]!.querySelector('.slot-should')!.textContent).toBe(t('card.shouldBe', { n: 4 }));
    expect(slots()[3]!.querySelector('.slot-should')!.textContent).toBe(t('card.shouldBe', { n: 2 }));
    expect(slots()[0]!.querySelector('.slot-should')).toBeNull();
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.queryByTestId('undo')).toBeNull();
    expect(screen.queryByTestId('slot-1')).toBeNull();
  });
});

/** The flow's reducer and key map, bound to the window the way Session binds them. */
function Harness() {
  const cards = new Map([[order.id, order]]);
  const [state, dispatch] = useReducer((s: SessionState, e: SessionEvent) => reduceSession(s, e, cards), initSession([order.id], [], cards, 0));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = keyToEvent(e.key, state, order);
      if (action && action.type !== 'check' && action.type !== 'next') dispatch(action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state]);
  const placed = state.response.input === 'order' ? state.response.placed : [];
  return (
    <OrderSlots
      card={order}
      order={display}
      placed={placed}
      checked={false}
      onPlace={(index) => dispatch({ type: 'place', index })}
      onUnplace={(index) => dispatch({ type: 'unplace', index })}
      onUndo={() => dispatch({ type: 'undo' })}
    />
  );
}

describe('OrderSlots keyboard (012 FR-008 map, kept)', () => {
  it('3 1 Backspace 1 2 4 places the steps shown at those positions', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.keyboard('31{Backspace}12');
    expect(slots().map((li) => li.dataset.testid)).toEqual([`placed-${letter(display[2]!)}`, `placed-${letter(display[0]!)}`, `placed-${letter(display[1]!)}`, undefined]);
    await user.keyboard('4');
    expect(slots().every((li) => li.dataset.state === 'filled')).toBe(true);
    expect(screen.getByTestId('place-left').textContent).toBe(t('card.placeLeft', { n: 0 }));
  });

  it('a digit for a placed step does nothing; tapping a slot frees it for its key again', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.keyboard('11');
    expect(slots().filter((li) => li.dataset.state === 'filled')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('slot-1'));
    expect(slots().every((li) => li.dataset.state === 'empty')).toBe(true);
    await user.keyboard('1');
    expect(slots()[0]!.dataset.testid).toBe(`placed-${letter(display[0]!)}`);
  });
});

describe('OrderSlots unplace motion (FR-037)', () => {
  it('a step sent back to the pool is marked returned for that render only', () => {
    const props = { card: order, order: display, checked: false, onPlace: noop, onUnplace: noop, onUndo: noop };
    const view = render(<OrderSlots {...props} placed={[1, 3]} />);
    expect(document.querySelector('[data-returned]')).toBeNull();
    view.rerender(<OrderSlots {...props} placed={[1]} />);
    expect(screen.getByTestId('step-D').hasAttribute('data-returned')).toBe(true);
    expect(screen.getByTestId('step-B').hasAttribute('data-returned')).toBe(false);
    view.rerender(<OrderSlots {...props} placed={[1, 2]} />);
    expect(document.querySelector('[data-returned]')).toBeNull();
  });
});
