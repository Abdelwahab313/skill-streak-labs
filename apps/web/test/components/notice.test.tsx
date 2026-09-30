import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Notice } from '../../src/components/Notice';

afterEach(cleanup);

describe('Notice', () => {
  it('is one status line in the given tone with an optional action button', () => {
    const onClick = vi.fn();
    render(<Notice testid="n" text="reload to keep your progress backed up" tone="amber" action={{ label: 'reload', onClick, testid: 'reload' }} />);
    const p = screen.getByTestId('n');
    expect(p.tagName).toBe('P');
    expect(p.getAttribute('role')).toBe('status');
    expect(p.dataset.tone).toBe('amber');
    expect(p.textContent).toBe('reload to keep your progress backed up reload');
    fireEvent.click(screen.getByTestId('reload'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('defaults to the muted tone and renders no button without an action', () => {
    render(<Notice testid="n" text="content pending" />);
    const p = screen.getByTestId('n');
    expect(p.dataset.tone).toBe('muted');
    expect(p.querySelector('button')).toBeNull();
  });
});
