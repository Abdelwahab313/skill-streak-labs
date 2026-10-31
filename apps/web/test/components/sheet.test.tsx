// 014 FR-020, FR-031: the sheet sits over the whole page. An opened explanation animates with a
// transform, which would trap a fixed descendant under the fixed action bar, so the sheet renders
// into document.body. In /kit (`contained`) it stays in its specimen.
import { cleanup, render, screen } from '@testing-library/react';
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
