import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../../src/app/copy';
import { StreakNumber } from '../../src/components/StreakNumber';

afterEach(cleanup);

describe('StreakNumber', () => {
  it('shows the count in the display role with the singular unit on day one', () => {
    render(<StreakNumber days={1} testid="n" />);
    const figure = screen.getByTestId('n').firstElementChild as HTMLElement;
    expect(figure.textContent).toBe('1');
    expect(figure.className).toContain('t-display');
    expect(figure.dataset.highlight).toBe('true');
    expect(screen.getByTestId('n').textContent).toBe(`1${t('done.dayInRow')}`);
  });

  it('uses the plural unit after day one', () => {
    render(<StreakNumber days={3} testid="n" />);
    expect(screen.getByTestId('n').textContent).toBe(`3${t('done.daysInRow')}`);
  });

  it('drops the highlighter and never seals when the day was already done (FR-046)', () => {
    render(<StreakNumber days={12} highlight={false} seal testid="n" />);
    const figure = screen.getByTestId('n').firstElementChild as HTMLElement;
    expect(figure.dataset.highlight).toBeUndefined();
    expect(figure.className).not.toContain('anim-seal');
  });

  it('carries the seal class only when sealing', () => {
    render(<StreakNumber days={3} seal testid="s" />);
    render(<StreakNumber days={3} testid="q" />);
    expect((screen.getByTestId('s').firstElementChild as HTMLElement).className).toContain('anim-seal');
    expect((screen.getByTestId('q').firstElementChild as HTMLElement).className).not.toContain('anim-seal');
  });
});
