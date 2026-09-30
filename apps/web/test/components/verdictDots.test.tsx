import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { VerdictDots } from '../../src/components/VerdictDots';

afterEach(cleanup);

describe('VerdictDots', () => {
  it('is an <ol> of dot-<i> items with data-state and the current step marked', () => {
    render(<VerdictDots verdicts={['pass', 'fail', null]} current={2} />);
    const list = screen.getByTestId('verdict-dots');
    expect(list.tagName).toBe('OL');
    expect(list.getAttribute('aria-label')).toBe('progress');
    const dots = [0, 1, 2].map((i) => screen.getByTestId(`dot-${i}`));
    expect(dots.map((d) => d.tagName)).toEqual(['LI', 'LI', 'LI']);
    expect(dots.map((d) => d.dataset.state)).toEqual(['pass', 'fail', 'pending']);
    expect(dots.map((d) => d.getAttribute('aria-current'))).toEqual([null, null, 'step']);
  });
});
