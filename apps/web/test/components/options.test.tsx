// 014 FR-020 option states: default with a letter badge; selected before Check; the answer; picked, not
// right; your pick and the answer; disabled after Check.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Card } from 'core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { OptionsInput } from '../../src/components/OptionsInput';

afterEach(cleanup);

const p = (t: string) => [{ p: [{ t }] }];
const card: Card = {
  id: 'go-L2-01-q01', track: 'go', level: 'L2', lesson: 1, q: 1, format: 'mcq', input: 'options',
  stem: p('stem'), why: p('because'), options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'C' },
};
const rows = () => ['A', 'B', 'C', 'D'].map((l) => screen.getByTestId(`option-${l}`) as HTMLButtonElement);
const tags = () => rows().map((r) => r.querySelector('.opt-tag')?.textContent ?? null);

describe('OptionsInput (014 FR-020)', () => {
  it('is a radiogroup; each row shows its letter badge and selecting calls onSelect', () => {
    const onSelect = vi.fn();
    render(<OptionsInput card={card} chosen="B" checked={false} onSelect={onSelect} />);
    expect(rows().every((r) => r.getAttribute('role') === 'radio' && screen.getByRole('radiogroup').contains(r))).toBe(true);
    expect(rows().map((r) => r.querySelector('.opt-badge')?.textContent)).toEqual(['A', 'B', 'C', 'D']);
    expect(rows().map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    expect(rows().map((r) => r.dataset.state)).toEqual(['idle', 'selected', 'idle', 'idle']);
    expect(tags()).toEqual([null, null, null, null]);
    fireEvent.click(rows()[2]!);
    expect(onSelect).toHaveBeenCalledWith('C');
  });

  it('a wrong pick: pen on the pick with "Your pick", highlighter on the answer with "Answer", all disabled', () => {
    render(<OptionsInput card={card} chosen="B" checked onSelect={() => {}} />);
    expect(rows().map((r) => r.dataset.state)).toEqual(['dimmed', 'wrong', 'correct', 'dimmed']);
    expect(tags()).toEqual([null, t('card.yourPick'), t('card.answerTag'), null]);
    expect(rows().every((r) => r.disabled)).toBe(true);
    expect(rows()[1]!.getAttribute('aria-checked')).toBe('true');
  });

  it('a right pick reads "Your pick · Answer"', () => {
    render(<OptionsInput card={card} chosen="C" checked onSelect={() => {}} />);
    expect(rows()[2]!.dataset.state).toBe('correct');
    expect(tags()[2]).toBe(t('card.yourPickAnswer'));
  });
});
