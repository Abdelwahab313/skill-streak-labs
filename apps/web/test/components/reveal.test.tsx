// 014 FR-034: Show answer reveals only the answer; the self-grade is the card's Check; Why waits for the
// grade (the explanation is the verdict block's, not the input's).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Card } from 'core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { Reveal } from '../../src/components/Reveal';
import { RevealInput } from '../../src/components/RevealInput';

afterEach(cleanup);

const p = (t: string) => [{ p: [{ t }] }];
const reveal: Card = {
  id: 'go-L2-01-q02', track: 'go', level: 'L2', lesson: 1, q: 2, format: 'command-recall', input: 'reveal',
  stem: p('stem'), why: p('because'), answer: { reveal: p('go test') },
};
const typed: Card = { ...reveal, id: 'go-L2-01-q04', format: 'fill-blank', input: 'typed', answer: { accepted: ['type'] } };

describe('RevealInput (014 FR-034)', () => {
  it('before: the think-first note and Show answer, nothing of the answer', () => {
    const onReveal = vi.fn();
    render(<RevealInput card={reveal} revealed={false} checked={false} onReveal={onReveal} onSelfGrade={() => {}} />);
    expect(screen.getByText(t('card.thinkFirst'))).toBeTruthy();
    expect(screen.queryByText('go test')).toBeNull();
    fireEvent.click(screen.getByTestId('reveal'));
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('after: the answer alone with the grade question; each button is the Check', () => {
    const onSelfGrade = vi.fn();
    render(<RevealInput card={reveal} revealed checked={false} onReveal={() => {}} onSelfGrade={onSelfGrade} />);
    expect(screen.queryByTestId('reveal')).toBeNull();
    expect(screen.getByText(t('card.answerLabel'))).toBeTruthy();
    expect(screen.getByText('go test')).toBeTruthy();
    expect(screen.getByText(t('card.gradeAsk'))).toBeTruthy();
    expect(screen.queryByText('because')).toBeNull();
    fireEvent.click(screen.getByTestId('fail'));
    expect(onSelfGrade).toHaveBeenCalledWith('fail');
    fireEvent.click(screen.getByTestId('pass'));
    expect(onSelfGrade).toHaveBeenCalledWith('pass');
  });

  it('graded: the input steps aside for the verdict block', () => {
    const { container } = render(<RevealInput card={reveal} revealed checked onReveal={() => {}} onSelfGrade={() => {}} />);
    expect(container.textContent).toBe('');
  });
});

describe('Reveal, the verdict block', () => {
  it('a self-graded fail reads "Coming back sooner" in ink, never "Not quite"', () => {
    render(<Reveal card={reveal} verdict="fail" response="" />);
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.selfFail'));
    expect(screen.getByText('because')).toBeTruthy();
  });

  it('a typed fail shows the diff and the overrule action; an overruled pass reads "Counted as right"', () => {
    const onOverrule = vi.fn();
    const { rerender } = render(<Reveal card={typed} verdict="fail" response="struct" canOverrule onOverrule={onOverrule} />);
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.fail'));
    expect(screen.getByTestId('diff-chosen').textContent).toBe(`${t('glyph.diffMinus')} struct`);
    expect(screen.getByTestId('diff-correct').textContent).toBe(`${t('glyph.diffPlus')} type`);
    fireEvent.click(screen.getByTestId('overrule'));
    expect(onOverrule).toHaveBeenCalledTimes(1);
    rerender(<Reveal card={typed} verdict="pass" response="struct" overruled />);
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.overruled'));
    expect(screen.queryByTestId('diff-chosen')).toBeNull();
  });
});
