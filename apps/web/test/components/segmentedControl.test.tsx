import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SegmentedControl } from '../../src/components/SegmentedControl';

afterEach(cleanup);

const OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
] as const;

describe('SegmentedControl', () => {
  it('is a named radio group with exactly the current value checked', () => {
    render(<SegmentedControl testid="a" label="Appearance" options={OPTIONS} value="dark" onChange={() => {}} />);
    expect(screen.getByRole('radiogroup', { name: 'Appearance' })).toBe(screen.getByTestId('a'));
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['System', 'Dark', 'Light']);
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
  });

  it('reports the tapped value', () => {
    const onChange = vi.fn();
    render(<SegmentedControl testid="a" label="Appearance" options={OPTIONS} value="system" onChange={onChange} />);
    fireEvent.click(screen.getByTestId('a-light'));
    expect(onChange).toHaveBeenCalledWith('light');
  });
});
