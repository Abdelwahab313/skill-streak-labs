import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../src/components/Button';

afterEach(cleanup);

describe('Button', () => {
  it('is a <button> with data-primary, the ring and the label font class', () => {
    const onClick = vi.fn();
    render(<Button testid="check" label="check" primary block onClick={onClick} />);
    const b = screen.getByTestId('check') as HTMLButtonElement;
    expect(b.tagName).toBe('BUTTON');
    expect(b.type).toBe('button');
    expect(b.hasAttribute('data-primary')).toBe(true);
    expect(b.classList.contains('ring')).toBe(true);
    expect(b.classList.contains('t-button')).toBe(true);
    expect(b.textContent).toBe('check');
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disabled state blocks clicks and keeps the attributes', () => {
    const onClick = vi.fn();
    render(<Button testid="check" label="check" primary block disabled onClick={onClick} />);
    const b = screen.getByTestId('check') as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('an in-loop action uses the action role, no primary, and carries its tone', () => {
    render(<Button testid="fail" label="fail" tone="fail" onClick={() => {}} />);
    const b = screen.getByTestId('fail');
    expect(b.classList.contains('btn-action')).toBe(true);
    expect(b.hasAttribute('data-primary')).toBe(false);
    expect(b.hasAttribute('data-block')).toBe(false);
    expect(b.dataset.tone).toBe('fail');
  });
});
