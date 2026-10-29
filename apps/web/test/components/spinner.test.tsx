import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Spinner } from '../../src/components/Spinner';

afterEach(cleanup);

describe('Spinner', () => {
  it('without a label is a hidden ring', () => {
    const { container } = render(<Spinner />);
    const ring = container.firstElementChild!;
    expect(ring.classList.contains('spinner')).toBe(true);
    expect(ring.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('with a label is a status line naming the work', () => {
    render(<Spinner testid="s" label="Deleting" />);
    const s = screen.getByRole('status');
    expect(s.textContent).toBe('Deleting');
    expect(s.querySelector('.spinner')).not.toBeNull();
  });
});
