import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { SkinContext } from 'app';
import { makePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Tracks } from '../../src/screens/Tracks';

afterEach(cleanup);

function mount(tracks: string[], pending: string[] = []) {
  const ports = makePorts();
  ports.storage.completeOnboarding(tracks.map((track) => ({ track, goal: 'refresh' as const })));
  const reloadContent = vi.fn(async () => {});
  const ctx = { ports, bundle: { version: 'v', tracks: ['go', 'linux', 'rust', 'sql'], cards: [] }, content: { state: 'ready', pending }, reloadContent } as unknown as AppCtx;
  const router = createMemoryRouter([{ path: '/profile/tracks', element: <Tracks /> }], { initialEntries: ['/profile/tracks'] });
  render(
    <SkinContext.Provider value="terminal">
      <AppContext.Provider value={ctx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </SkinContext.Provider>,
  );
  return { ports, reloadContent, user: userEvent.setup() };
}

describe('Tracks (002 FR-005)', () => {
  it('changes a goal', async () => {
    const { user, ports } = mount(['go', 'linux']);
    await user.click(within(screen.getByTestId('active-go')).getByTestId('goal-polish'));
    expect(ports.storage.events).toContain('setGoal go polish');
  });

  it('refuses to remove the last track', async () => {
    const { user, ports } = mount(['go']);
    expect((screen.getByTestId('remove-go') as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByTestId('remove-go'));
    expect(ports.storage.events.filter((e) => e.startsWith('removeTrack'))).toEqual([]);
  });

  it('adds a track with its goal and fetches its content', async () => {
    const { user, ports, reloadContent } = mount(['go']);
    await user.click(screen.getByTestId('add-rust'));
    await user.click(within(screen.getByTestId('add-goal-rust')).getByTestId('goal-learn'));
    expect(ports.storage.events).toContain('addTrack rust learn');
    expect(reloadContent).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('active-rust')).toBeTruthy();
  });

  it('at three tracks, adding is refused with the cap line', () => {
    mount(['go', 'linux', 'rust']);
    expect(screen.getByTestId('tracks-cap').textContent).toBe('3 / 3 active — remove one to add another');
    expect(screen.queryByTestId('add-sql')).toBeNull();
  });

  it('a track without cached content says so', () => {
    mount(['go', 'linux'], ['linux']);
    expect(screen.getByTestId('pending-linux').textContent).toBe('content pending');
    expect(screen.queryByTestId('pending-go')).toBeNull();
  });
});
