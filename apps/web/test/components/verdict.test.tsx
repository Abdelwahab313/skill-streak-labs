// 014 FR-020 verdict states: Right (highlighter mark), Not quite (pen squiggle), Counted as right, and
// the honest self-fail "Coming back sooner" in ink (FR-034).
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../../src/app/copy';
import { Verdict } from '../../src/components/Verdict';

afterEach(cleanup);

describe('Verdict (014 FR-020, FR-034)', () => {
  it('Right carries the highlighter mark and the answer letter', () => {
    render(<Verdict kind="pass" answer="B" />);
    const word = screen.getByTestId('verdict');
    expect(word.textContent).toBe(t('verdict.pass'));
    expect(word.dataset.verdict).toBe('pass');
    expect(word.closest('.vd')!.getAttribute('data-kind')).toBe('pass');
    expect(screen.getByText(t('card.answer', { option: 'B' }))).toBeTruthy();
  });

  it('the XP earned is last on the line, after the answer letter, and absent when not given (016 AC-47)', () => {
    const { rerender } = render(<Verdict kind="pass" answer="B" earned={3} />);
    const line = document.querySelector('.vd-line')!;
    expect(line.lastElementChild).toBe(screen.getByTestId('verdict-xp'));
    expect(line.lastElementChild!.textContent).toBe('+3 XP');
    expect(line.lastElementChild!.previousElementSibling!.textContent).toBe(t('card.answer', { option: 'B' }));
    rerender(<Verdict kind="pass" answer="B" />);
    expect(screen.queryByTestId('verdict-xp')).toBeNull();
  });

  it('Not quite draws the squiggle, which is decoration only', () => {
    render(<Verdict kind="fail" />);
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.fail'));
    const squiggle = document.querySelector('.vd-squiggle')!;
    expect(squiggle.getAttribute('aria-hidden')).toBe('true');
  });

  it('Counted as right and Coming back sooner read their own words; the self-fail adds its note', () => {
    const { rerender } = render(<Verdict kind="overruled" />);
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.overruled'));
    expect(screen.getByTestId('verdict').dataset.verdict).toBe('pass');
    rerender(<Verdict kind="selfFail" />);
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.selfFail'));
    expect(screen.getByTestId('verdict').dataset.verdict).toBe('fail');
    expect(screen.getByText(t('card.selfFailNote'))).toBeTruthy();
    expect(document.querySelector('.vd-squiggle')).toBeNull();
  });
});
