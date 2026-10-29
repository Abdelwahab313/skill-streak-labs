import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { makePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { Onboarding } from '../../src/screens/Onboarding';

afterEach(cleanup);

function mount(initial = '/onboarding') {
  const ports = makePorts();
  const reloadContent = vi.fn(async () => {});
  const ctx = { ports, bundle: { version: 'v', tracks: ['go', 'linux', 'rust', 'sql'], cards: [] }, reloadContent } as unknown as AppCtx;
  const router = createMemoryRouter(
    [
      { path: '/onboarding', element: <Onboarding /> },
      { path: '/', element: <p data-testid="home" /> },
      { path: '/sign-in', element: <p data-testid="signin" /> },
    ],
    { initialEntries: [initial] },
  );
  render(
    <>
      <AppContext.Provider value={ctx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </>,
  );
  const where = () => router.state.location.pathname + router.state.location.search;
  return { ports, router, where, reloadContent, user: userEvent.setup() };
}

describe('Onboarding (US1 AS1, 002 FR-001–FR-004)', () => {
  it('tracks are checkbox buttons; a fourth pick is refused with the cap line', async () => {
    const { user } = mount();
    for (const t of ['go', 'linux', 'rust']) await user.click(screen.getByTestId(`track-${t}`));
    expect(screen.getByTestId('track-go').getAttribute('role')).toBe('checkbox');
    expect(screen.getByTestId('track-go').getAttribute('aria-checked')).toBe('true');
    await user.click(screen.getByTestId('track-sql'));
    expect(screen.getByTestId('track-sql').getAttribute('aria-checked')).toBe('false');
    expect(screen.getByTestId('cap').textContent).toBe(t('onboarding.cap', { n: 3, track: 'sql' }));
    expect(screen.getByTestId('track-sql').hasAttribute('data-refused')).toBe(true);
    expect(screen.getByTestId('track-go').hasAttribute('data-refused')).toBe(false);
    expect(screen.getByTestId('pick-count').textContent).toBe(t('onboarding.picked', { n: 3, max: 3 }));
  });

  it('the cap message sits above Continue, and unpicking one clears it and the refused row (FR-042)', async () => {
    const { user } = mount();
    for (const t of ['go', 'linux', 'rust', 'sql']) await user.click(screen.getByTestId(`track-${t}`));
    const cap = screen.getByTestId('cap');
    expect(cap.compareDocumentPosition(screen.getByTestId('continue')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(screen.getByTestId('track-go'));
    expect(screen.queryByTestId('cap')).toBeNull();
    expect(screen.getByTestId('track-sql').hasAttribute('data-refused')).toBe(false);
  });

  it('step 1 shows the step, the sub line and the empty hint until a pick', async () => {
    const { user } = mount();
    expect(screen.getByTestId('step').textContent).toBe(t('onboarding.step', { n: 1 }));
    expect(screen.getByText(t('onboarding.pickSub'))).toBeTruthy();
    expect(screen.getByTestId('pick-count').textContent).toBe(t('onboarding.pickNone'));
    await user.click(screen.getByTestId('track-go'));
    expect(screen.getByTestId('pick-count').textContent).toBe(t('onboarding.picked', { n: 1, max: 3 }));
  });

  it('step 2 says what a goal does, names the tracks still waiting, and marks them (FR-058)', async () => {
    const { user } = mount();
    await user.click(screen.getByTestId('track-go'));
    await user.click(screen.getByTestId('track-rust'));
    await user.click(screen.getByTestId('continue'));
    expect(screen.getByTestId('step').textContent).toBe(t('onboarding.step', { n: 2 }));
    expect(screen.getByText(t('onboarding.goalsSub'))).toBeTruthy();
    expect(t('onboarding.goalsSub')).toContain('where each track starts');
    expect(screen.getByTestId('confirm').textContent).toBe(t('onboarding.start'));
    expect(screen.getByTestId('goals-hint').textContent).toBe(t('onboarding.goalMissing', { tracks: 'go and rust' }));
    expect(screen.getByTestId('goals-go').hasAttribute('data-missing')).toBe(true);
    await user.click(within(screen.getByTestId('goals-go')).getByTestId('goal-learn'));
    expect(screen.getByTestId('goals-go').hasAttribute('data-missing')).toBe(false);
    expect(screen.getByTestId('goals-hint').textContent).toBe(t('onboarding.goalMissing', { tracks: 'rust' }));
    await user.click(within(screen.getByTestId('goals-rust')).getByTestId('goal-refresh'));
    expect(screen.getByTestId('goals-hint').textContent).toBe(t('onboarding.time'));
  });

  it('continue sets ?step=goals; browser back returns to the picks, kept', async () => {
    const { user, where, router } = mount();
    expect((screen.getByTestId('continue') as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByTestId('track-linux'));
    await user.click(screen.getByTestId('continue'));
    expect(where()).toBe('/onboarding?step=goals');
    expect(within(screen.getByTestId('goals-linux')).getByRole('radiogroup')).toBeTruthy();
    await act(async () => router.navigate(-1));
    expect(where()).toBe('/onboarding');
    expect(screen.getByTestId('track-linux').getAttribute('aria-checked')).toBe('true');
    await act(async () => router.navigate(1));
    expect(screen.getByTestId('goals-linux')).toBeTruthy();
  });

  it('a goals URL without picks returns to the tracks step', async () => {
    const { where } = mount('/onboarding?step=goals');
    await act(async () => {});
    expect(where()).toBe('/onboarding');
  });

  it('confirm stores the picks with their goals, reloads content, then opens /', async () => {
    const { user, ports, where, reloadContent } = mount();
    await user.click(screen.getByTestId('track-go'));
    await user.click(screen.getByTestId('track-rust'));
    await user.click(screen.getByTestId('continue'));
    expect((screen.getByTestId('confirm') as HTMLButtonElement).disabled).toBe(true);
    await user.click(within(screen.getByTestId('goals-go')).getByTestId('goal-learn'));
    await user.click(within(screen.getByTestId('goals-rust')).getByTestId('goal-polish'));
    expect(within(screen.getByTestId('goals-rust')).getByTestId('goal-polish').getAttribute('aria-checked')).toBe('true');
    await user.click(screen.getByTestId('confirm'));
    await act(async () => {});
    expect(ports.storage.events).toContain('completeOnboarding go:learn,rust:polish');
    expect(reloadContent).toHaveBeenCalledTimes(1);
    expect(where()).toBe('/');
  });

  it('have an account? opens /sign-in?from=/', async () => {
    const { user, where } = mount();
    await user.click(screen.getByTestId('onboarding-signin'));
    expect(where()).toBe('/sign-in?from=/');
  });

  it('one main, one h1 on each step', async () => {
    const { user } = mount();
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await user.click(screen.getByTestId('track-go'));
    await user.click(screen.getByTestId('continue'));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});
