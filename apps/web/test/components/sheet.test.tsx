// 014 FR-020, FR-031: the sheet sits over the whole page. An opened explanation animates with a
// transform, which would trap a fixed descendant under the fixed action bar, so the sheet renders
// into document.body. In /kit (`contained`) it stays in its specimen.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Sheet } from '../../src/components/Sheet';

afterEach(cleanup);

describe('Sheet', () => {
  it('renders over the page, outside the tree that opened it', () => {
    render(
      <div data-testid="host">
        <Sheet open onClose={() => {}} title="T" testid="s">
          <p />
        </Sheet>
      </div>,
    );
    expect(screen.getByTestId('host').contains(screen.getByTestId('s'))).toBe(false);
    expect(screen.getByTestId('s').closest('.sheet-root')?.parentElement).toBe(document.body);
  });

  it('stays in its parent when contained', () => {
    render(
      <div data-testid="host">
        <Sheet open contained onClose={() => {}} title="T" testid="s">
          <p />
        </Sheet>
      </div>,
    );
    expect(screen.getByTestId('host').contains(screen.getByTestId('s'))).toBe(true);
  });
});

describe('Sheet closing (FR-037 sheet-out)', () => {
  function Host({ open }: { open: boolean }) {
    return (
      <>
        <button data-testid="opener" />
        <Sheet open={open} onClose={() => {}} title="T" testid="s">
          <button />
        </Sheet>
      </>
    );
  }

  it('without the Web Animations API it is gone at once', () => {
    const view = render(<Host open={false} />);
    view.rerender(<Host open />);
    view.rerender(<Host open={false} />);
    expect(document.querySelector('.sheet-root')).toBeNull();
  });

  it('leaves as an inert copy while sheet-out runs; focus is back on the opener at once', async () => {
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    const proto = Element.prototype as unknown as { getAnimations?: () => unknown[] };
    proto.getAnimations = () => [{ finished }];
    try {
      const view = render(<Host open={false} />);
      screen.getByTestId('opener').focus();
      view.rerender(<Host open />);
      expect(document.activeElement).not.toBe(screen.getByTestId('opener'));
      view.rerender(<Host open={false} />);
      const leaving = document.querySelector<HTMLElement>('.sheet-root[data-leaving]');
      expect(leaving).not.toBeNull();
      expect(leaving!.getAttribute('aria-hidden')).toBe('true');
      expect(leaving!.inert).toBe(true);
      expect(screen.queryByTestId('s')).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.activeElement).toBe(screen.getByTestId('opener'));
      await act(async () => finish());
      expect(document.querySelector('.sheet-root')).toBeNull();
    } finally {
      delete proto.getAnimations;
    }
  });
});
