import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../src/components/Button';

afterEach(cleanup);

describe('Button', () => {
  it('is a <button type=button> in the button role with its variant, secondary by default', () => {
    const onClick = vi.fn();
    render(<Button testid="b" label="Check" onClick={onClick} />);
    const b = screen.getByTestId('b') as HTMLButtonElement;
    expect(b.tagName).toBe('BUTTON');
    expect(b.type).toBe('button');
    expect(b.dataset.variant).toBe('secondary');
    expect(b.classList.contains('t-button')).toBe(true);
    expect(b.textContent).toBe('Check');
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each(['primary', 'destructive', 'quiet'] as const)('carries the %s variant', (variant) => {
    render(<Button testid="b" label="x" variant={variant} block onClick={() => {}} />);
    const b = screen.getByTestId('b');
    expect(b.dataset.variant).toBe(variant);
    expect(b.hasAttribute('data-block')).toBe(true);
  });

  it('a quiet button can carry the pen tone; no tone by default', () => {
    render(
      <>
        <Button testid="pen" label="Delete account" variant="quiet" tone="pen" onClick={() => {}} />
        <Button testid="plain" label="Not now" variant="quiet" onClick={() => {}} />
      </>,
    );
    expect(screen.getByTestId('pen').dataset.tone).toBe('pen');
    expect(screen.getByTestId('plain').hasAttribute('data-tone')).toBe(false);
  });

  it('disabled blocks clicks', () => {
    const onClick = vi.fn();
    render(<Button testid="b" label="x" variant="primary" disabled onClick={onClick} />);
    const b = screen.getByTestId('b') as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('busy shows the ring before the label, sets aria-busy and blocks clicks', () => {
    const onClick = vi.fn();
    render(<Button testid="b" label="Keeping your progress" variant="primary" busy onClick={onClick} />);
    const b = screen.getByTestId('b') as HTMLButtonElement;
    expect(b.getAttribute('aria-busy')).toBe('true');
    expect(b.firstElementChild?.classList.contains('spinner')).toBe(true);
    expect(b.textContent).toBe('Keeping your progress');
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('pressed holds the pressed look; a submit button submits', () => {
    render(<Button testid="b" label="x" type="submit" pressed onClick={() => {}} />);
    const b = screen.getByTestId('b') as HTMLButtonElement;
    expect(b.hasAttribute('data-pressed')).toBe(true);
    expect(b.type).toBe('submit');
  });
});
