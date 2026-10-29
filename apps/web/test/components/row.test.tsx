import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Row, RowGroup } from '../../src/components/Row';

afterEach(cleanup);

describe('Row', () => {
  it('without onClick is plain text with its title, sub and value', () => {
    render(
      <RowGroup testid="g">
        <Row testid="r" title="Go" sub="Refresh" value="08:30" />
      </RowGroup>,
    );
    const r = screen.getByTestId('r');
    expect(r.tagName).toBe('DIV');
    expect(r.textContent).toBe('GoRefresh08:30');
    expect(screen.getByTestId('g').contains(r)).toBe(true);
  });

  it('with onClick is a button; the chevron is the forward glyph, hidden from readers', () => {
    const onClick = vi.fn();
    render(<Row testid="r" title="Skills and goals" chevron onClick={onClick} />);
    const r = screen.getByTestId('r');
    expect(r.tagName).toBe('BUTTON');
    const chevron = r.querySelector('.row-chevron')!;
    expect(chevron.textContent).toBe('›');
    expect(chevron.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(r);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disabled blocks the click', () => {
    const onClick = vi.fn();
    render(<Row testid="r" title="Remove" disabled onClick={onClick} />);
    fireEvent.click(screen.getByTestId('r'));
    expect(onClick).not.toHaveBeenCalled();
  });
});
