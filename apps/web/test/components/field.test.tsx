import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field } from '../../src/components/Field';

afterEach(cleanup);

describe('Field', () => {
  it('labels the input, hidden unless asked, and reports each change', () => {
    const onChange = vi.fn();
    render(<Field testid="f" label="Email" value="" placeholder="you@example.com" type="email" onChange={onChange} />);
    const input = screen.getByLabelText('Email') as HTMLInputElement;
    expect(input).toBe(screen.getByTestId('f'));
    expect(input.placeholder).toBe('you@example.com');
    expect(input.type).toBe('email');
    expect(screen.getByText('Email').classList.contains('visually-hidden')).toBe(true);
    fireEvent.change(input, { target: { value: 'ana@' } });
    expect(onChange).toHaveBeenCalledWith('ana@');
  });

  it('shows the label when asked', () => {
    render(<Field label="Email" showLabel value="" onChange={() => {}} />);
    expect(screen.getByText('Email').classList.contains('t-label')).toBe(true);
  });

  it('an error marks the input invalid and describes it with the message', () => {
    render(<Field testid="f" label="Email" value="ana@" error="That doesn't look like an email address" onChange={() => {}} />);
    const input = screen.getByTestId('f');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const message = document.getElementById(input.getAttribute('aria-describedby')!)!;
    expect(message.textContent).toBe("That doesn't look like an email address");
  });

  it('disabled disables the input', () => {
    render(<Field testid="f" label="Email" value="" disabled onChange={() => {}} />);
    expect((screen.getByTestId('f') as HTMLInputElement).disabled).toBe(true);
  });
});
