import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProgressSegments } from '../../src/components/ProgressSegments';

afterEach(cleanup);

describe('ProgressSegments', () => {
  it('one segment per card: answered done, the current one marked, the count in copy', () => {
    render(<ProgressSegments testid="p" current={3} total={12} />);
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('3');
    expect(bar.getAttribute('aria-valuetext')).toBe('3 / 12');
    const states = [...bar.children].map((s) => (s as HTMLElement).dataset.state ?? '');
    expect(states).toEqual(['done', 'done', 'current', '', '', '', '', '', '', '', '', '']);
    expect(screen.getByTestId('p').querySelector('.progress-count')!.textContent).toBe('3 / 12');
  });
});
