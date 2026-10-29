// The order and typed inputs as DOM (spec FR-003). Options, reveal and the verdict block: options, reveal and verdict tests.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { shuffledOrder } from 'app';
import type { Card } from 'core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrderInput } from '../../src/components/OrderInput';
import { TypedInput } from '../../src/components/TypedInput';
import { t } from '../../src/app/copy';

afterEach(cleanup);

const p = (t: string) => [{ p: [{ t }] }];
const base = { track: 'go', level: 'L2', lesson: 1, q: 1, stem: p('stem'), why: p('because') } satisfies Partial<Card>;
const order: Card = { ...base, id: 'go-L2-01-q03', format: 'order-steps', input: 'order', steps: [p('s1'), p('s2'), p('s3'), p('s4')], answer: { key: 'A, B, C, D' } };
const typed: Card = { ...base, id: 'go-L2-01-q04', format: 'fill-blank', input: 'typed', answer: { accepted: ['type'] }, whyNot: p('not'), deeper: p('deep'), deeperKind: 'probe' };

describe('OrderInput', () => {
  const display = shuffledOrder(order.id, 4);
  const letter = (i: number) => String.fromCharCode(65 + i);

  it('lists placed steps in an <ol> with ranks and disables a placed step button', () => {
    const onPlace = vi.fn();
    const placed = [display[2]!, display[0]!];
    render(<OrderInput card={order} order={display} placed={placed} checked={false} onPlace={onPlace} onUndo={() => {}} />);
    const list = screen.getByTestId('placed');
    expect(list.tagName).toBe('OL');
    expect([...list.querySelectorAll('li')].map((li) => li.textContent)).toEqual([`1s${display[2]! + 1}`, `2s${display[0]! + 1}`]);
    expect(screen.getByRole('group')).toBeTruthy();
    expect((screen.getByTestId(`step-${letter(display[2]!)}`) as HTMLButtonElement).disabled).toBe(true);
    const free = screen.getByTestId(`step-${letter(display[1]!)}`) as HTMLButtonElement;
    expect(free.disabled).toBe(false);
    fireEvent.click(free);
    expect(onPlace).toHaveBeenCalledWith(display[1]);
    expect((screen.getByTestId('undo') as HTMLButtonElement).disabled).toBe(false);
  });

  it('undo is disabled with nothing placed and everything is disabled once checked', () => {
    const { rerender } = render(<OrderInput card={order} order={display} placed={[]} checked={false} onPlace={() => {}} onUndo={() => {}} />);
    expect((screen.getByTestId('undo') as HTMLButtonElement).disabled).toBe(true);
    rerender(<OrderInput card={order} order={display} placed={display} checked onPlace={() => {}} onUndo={() => {}} />);
    expect([...screen.getByRole('group').querySelectorAll('button')].every((b) => b.disabled)).toBe(true);
    expect((screen.getByTestId('undo') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('TypedInput', () => {
  it('is a text input inside a form whose submit is Check; read-only once checked', () => {
    const onType = vi.fn();
    const onSubmit = vi.fn();
    const { rerender } = render(<TypedInput text="str" checked={false} onType={onType} onSubmit={onSubmit} />);
    const field = screen.getByTestId('typed') as HTMLInputElement;
    expect(field.tagName).toBe('INPUT');
    expect(field.type).toBe('text');
    expect(field.getAttribute('autocomplete')).toBe('off');
    expect(field.getAttribute('spellcheck')).toBe('false');
    expect(field.value).toBe('str');
    fireEvent.change(field, { target: { value: 'struct' } });
    expect(onType).toHaveBeenCalledWith('struct');
    fireEvent.submit(field.closest('form')!);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    rerender(<TypedInput text="struct" checked onType={onType} onSubmit={onSubmit} />);
    expect(field.readOnly).toBe(true);
  });
});

