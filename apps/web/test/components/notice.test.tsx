import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Notice } from '../../src/components/Notice';

afterEach(cleanup);

describe('Notice', () => {
  it('is one status panel with text, a second line and a quiet action', () => {
    const onClick = vi.fn();
    render(<Notice testid="n" text="A new version is ready." sub="Reload to keep backing up." action={{ label: 'Reload', onClick, testid: 'reload' }} />);
    const n = screen.getByTestId('n');
    expect(n.getAttribute('role')).toBe('status');
    expect(n.dataset.tone).toBe('plain');
    expect(n.textContent).toBe('A new version is ready.Reload to keep backing up.Reload');
    expect(screen.getByTestId('reload').dataset.variant).toBe('quiet');
    fireEvent.click(screen.getByTestId('reload'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('takes the error tone and renders no button without an action', () => {
    render(<Notice testid="n" text="We couldn't load the cards" tone="error" />);
    const n = screen.getByTestId('n');
    expect(n.dataset.tone).toBe('error');
    expect(n.querySelector('button')).toBeNull();
  });
});
