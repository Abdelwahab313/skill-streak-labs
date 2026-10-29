import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { CapMessage, TrackPick, TrackRow } from '../../src/components/TrackRow';

afterEach(cleanup);

describe('TrackRow', () => {
  it('names the track, holds a goal radiogroup labelled with it, and reports a goal tap', () => {
    const onGoal = vi.fn();
    render(<TrackRow name="Go" goal="refresh" onGoal={onGoal} testid="row" />);
    const row = screen.getByTestId('row');
    expect(within(row).getByRole('heading').textContent).toBe('Go');
    expect(within(row).getByRole('radiogroup').getAttribute('aria-label')).toBe('Go');
    expect(within(row).getByTestId('goal-refresh').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(row).getByTestId('goal-polish'));
    expect(onGoal).toHaveBeenCalledWith('polish');
    expect(within(row).queryByText(t('action.remove'))).toBeNull();
  });

  it('removes on tap, and on the only track disables Remove with the reason under the card', () => {
    const onRemove = vi.fn();
    const { rerender } = render(<TrackRow name="Go" goal="learn" onGoal={() => {}} onRemove={onRemove} removeTestid="rm" />);
    fireEvent.click(screen.getByTestId('rm'));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(t('tracks.lastOne'))).toBeNull();
    rerender(<TrackRow name="Go" goal="learn" onGoal={() => {}} onRemove={onRemove} removeTestid="rm" lastOne />);
    expect((screen.getByTestId('rm') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(t('tracks.lastOne'))).toBeTruthy();
  });

  it('marks a missing goal with "Pick one"', () => {
    render(<TrackRow name="Postgres" goal={null} onGoal={() => {}} missing testid="row" />);
    expect(screen.getByTestId('row').dataset.missing).toBe('true');
    expect(within(screen.getByTestId('row')).getByText(t('onboarding.pickOne'))).toBeTruthy();
  });
});

describe('TrackPick', () => {
  it('is a checkbox row that reports a tap and shows its state', () => {
    const onToggle = vi.fn();
    const { rerender } = render(<TrackPick name="Linux" picked={false} onToggle={onToggle} testid="p" />);
    const pick = screen.getByTestId('p');
    expect(pick.getAttribute('role')).toBe('checkbox');
    expect(pick.getAttribute('aria-checked')).toBe('false');
    expect(pick.textContent).toBe('Linux');
    fireEvent.click(pick);
    expect(onToggle).toHaveBeenCalledTimes(1);
    rerender(<TrackPick name="Linux" picked onToggle={onToggle} testid="p" />);
    expect(screen.getByTestId('p').getAttribute('aria-checked')).toBe('true');
  });

  it('flags the refused fourth pick', () => {
    render(<TrackPick name="Linux" picked={false} refused onToggle={() => {}} testid="p" />);
    expect(screen.getByTestId('p').dataset.refused).toBe('true');
  });
});

describe('CapMessage', () => {
  it('is a status line with the given text', () => {
    render(<CapMessage text={t('onboarding.cap', { n: 3, track: 'Linux' })} testid="cap" />);
    expect(screen.getByTestId('cap').getAttribute('role')).toBe('status');
    expect(screen.getByTestId('cap').textContent).toBe(t('onboarding.cap', { n: 3, track: 'Linux' }));
  });
});
