import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChoiceCard } from '../../src/components/ChoiceCard';

afterEach(cleanup);

describe('ChoiceCard', () => {
  it('is a radio named by its title and details, checked from props', () => {
    const onClick = vi.fn();
    render(
      <ChoiceCard testid="c" title="This browser" checked={false} onClick={onClick}>
        <span>12 days done</span>
      </ChoiceCard>,
    );
    const radio = screen.getByRole('radio');
    expect(radio.getAttribute('aria-checked')).toBe('false');
    expect(radio.textContent).toContain('This browser');
    expect(radio.textContent).toContain('12 days done');
    fireEvent.click(radio);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('checked and disabled', () => {
    const { rerender } = render(<ChoiceCard title="a" checked onClick={() => {}} />);
    expect(screen.getByRole('radio').getAttribute('aria-checked')).toBe('true');
    const onClick = vi.fn();
    rerender(<ChoiceCard title="a" checked={false} disabled onClick={onClick} />);
    fireEvent.click(screen.getByRole('radio'));
    expect(onClick).not.toHaveBeenCalled();
  });
});
