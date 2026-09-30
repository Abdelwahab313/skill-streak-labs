// The four session inputs and the verdict block as DOM (spec FR-003; 011 FR-011 row states).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SkinContext, shuffledOrder } from 'app';
import type { Card } from 'core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OptionsInput } from '../../src/components/OptionsInput';
import { OrderInput } from '../../src/components/OrderInput';
import { Reveal } from '../../src/components/Reveal';
import { RevealInput } from '../../src/components/RevealInput';
import { TypedInput } from '../../src/components/TypedInput';

afterEach(cleanup);

const p = (t: string) => [{ p: [{ t }] }];
const base = { track: 'go', level: 'L2', lesson: 1, q: 1, stem: p('stem'), why: p('because') } satisfies Partial<Card>;
const options: Card = { ...base, id: 'go-L2-01-q01', format: 'mcq', input: 'options', options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'C' } };
const order: Card = { ...base, id: 'go-L2-01-q03', format: 'order-steps', input: 'order', steps: [p('s1'), p('s2'), p('s3'), p('s4')], answer: { key: 'A, B, C, D' } };
const typed: Card = { ...base, id: 'go-L2-01-q04', format: 'fill-blank', input: 'typed', answer: { accepted: ['type'] }, whyNot: p('not'), deeper: p('deep'), deeperKind: 'probe' };
const reveal: Card = { ...base, id: 'go-L2-01-q02', format: 'command-recall', input: 'reveal', answer: { reveal: p('go test') } };

describe('OptionsInput', () => {
  it('is a radiogroup of radio buttons; the chosen row is aria-checked and selected', () => {
    const onSelect = vi.fn();
    render(<OptionsInput card={options} chosen="B" checked={false} onSelect={onSelect} />);
    const group = screen.getByRole('radiogroup');
    const rows = ['A', 'B', 'C', 'D'].map((l) => screen.getByTestId(`option-${l}`));
    expect(rows.every((r) => r.tagName === 'BUTTON' && r.getAttribute('role') === 'radio' && group.contains(r))).toBe(true);
    expect(rows.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    expect(rows.map((r) => r.dataset.state)).toEqual(['idle', 'selected', 'idle', 'idle']);
    fireEvent.click(rows[2]!);
    expect(onSelect).toHaveBeenCalledWith('C');
  });

  it('after Check the rows carry correct, wrong and dimmed and are disabled (011 FR-011)', () => {
    render(<OptionsInput card={options} chosen="B" checked onSelect={() => {}} />);
    const rows = ['A', 'B', 'C', 'D'].map((l) => screen.getByTestId(`option-${l}`) as HTMLButtonElement);
    expect(rows.map((r) => r.dataset.state)).toEqual(['dimmed', 'wrong', 'correct', 'dimmed']);
    expect(rows.every((r) => r.disabled)).toBe(true);
  });
});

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

describe('RevealInput', () => {
  it('shows reveal, then the answer with pass and fail', () => {
    const onReveal = vi.fn();
    const onSelfGrade = vi.fn();
    const { rerender } = render(<RevealInput card={reveal} revealed={false} checked={false} onReveal={onReveal} onSelfGrade={onSelfGrade} />);
    fireEvent.click(screen.getByTestId('reveal'));
    expect(onReveal).toHaveBeenCalledTimes(1);
    rerender(<RevealInput card={reveal} revealed checked={false} onReveal={onReveal} onSelfGrade={onSelfGrade} />);
    expect(screen.queryByTestId('reveal')).toBeNull();
    expect(screen.getByText('go test')).toBeTruthy();
    fireEvent.click(screen.getByTestId('fail'));
    expect(onSelfGrade).toHaveBeenCalledWith('fail');
    rerender(<RevealInput card={reveal} revealed checked onReveal={onReveal} onSelfGrade={onSelfGrade} />);
    expect((screen.getByTestId('pass') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Reveal', () => {
  it('renders the verdict, the diff on a fail, one h2 per section and the overrule button', () => {
    const onOverrule = vi.fn();
    render(<Reveal card={typed} verdict="fail" response="struct" canOverrule onOverrule={onOverrule} />);
    const verdict = screen.getByTestId('verdict');
    expect(verdict.textContent).toBe('fail');
    expect(verdict.dataset.verdict).toBe('fail');
    expect(screen.getByTestId('diff-chosen').textContent).toBe('- struct');
    expect(screen.getByTestId('diff-correct').textContent).toBe('+ type');
    expect(screen.getByTestId('diff-chosen').tagName).toBe('DEL');
    expect(screen.getByTestId('diff-correct').tagName).toBe('INS');
    expect([...document.querySelectorAll('h2')].map((h) => h.textContent)).toEqual(['Why', 'Why not', 'Probe']);
    fireEvent.click(screen.getByTestId('overrule'));
    expect(onOverrule).toHaveBeenCalledTimes(1);
  });

  it('a pass shows no diff and no overrule, and Plain wording comes from the skin', () => {
    render(
      <SkinContext.Provider value="plain">
        <Reveal card={options} verdict="pass" response="C" />
      </SkinContext.Provider>,
    );
    expect(screen.getByTestId('verdict').textContent).toBe('correct');
    expect(screen.queryByTestId('diff-chosen')).toBeNull();
    expect(screen.queryByTestId('overrule')).toBeNull();
  });
});
