import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { SkinContext, type AppView } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { promptSignIn, returnRoute } from '../../src/app/signIn';
import { AuthCallback } from '../../src/screens/AuthCallback';
import { SignIn } from '../../src/screens/SignIn';

afterEach(cleanup);

const view = { reloadToday: vi.fn(), sync: vi.fn() } as unknown as AppView;

function mount(path: string, setup: (p: FakePorts) => void = () => {}) {
  const ports = makePorts();
  const reloadContent = vi.fn(async () => {});
  setup(ports);
  const router = createMemoryRouter(
    [
      { path: '/sign-in', element: <SignIn /> },
      { path: '/auth/callback', element: <AuthCallback /> },
      { path: '*', element: <p data-testid="elsewhere" /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <SkinContext.Provider value="terminal">
      <AppContext.Provider value={{ ports, view, reloadContent } as unknown as AppCtx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </SkinContext.Provider>,
  );
  const where = () => router.state.location.pathname + router.state.location.search;
  return { ports, where, reloadContent, user: userEvent.setup() };
}

describe('SignIn (US3 AS1–AS3; FR-015)', () => {
  it('lists the port methods in order; not now returns to from', async () => {
    const { user, where } = mount('/sign-in?from=/profile');
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('data-testid'))).toEqual(['signin-google', 'signin-send', 'signin-not-now']);
    await user.click(screen.getByTestId('signin-not-now'));
    expect(where()).toBe('/profile');
  });

  it('email: send the code, verify, link the install, then go to from', async () => {
    const { user, where, ports } = mount('/sign-in?from=/profile', (p) => ports0(p));
    await user.type(screen.getByTestId('signin-email'), 'ada@example.com{Enter}');
    expect(ports.auth.calls).toContain('sendEmailCode ada@example.com');
    await user.type(screen.getByTestId('signin-code'), '123456{Enter}');
    await act(async () => {});
    expect(ports.network.calls).toContain('putMe');
    expect(where()).toBe('/profile');
  });

  it('a failed code shows the error through the copy map', async () => {
    const { user } = mount('/sign-in', (p) => {
      p.auth.fail.verifyEmailCode = () => {
        throw new Error('bad');
      };
    });
    await user.type(screen.getByTestId('signin-email'), 'ada@example.com{Enter}');
    await user.type(screen.getByTestId('signin-code'), '000000{Enter}');
    expect(screen.getByTestId('signin-error').textContent).toBe('that code did not work, check it or send a new one');
  });

  it('google calls the port', async () => {
    const { user, ports } = mount('/sign-in');
    await user.click(screen.getByTestId('signin-google'));
    expect(ports.auth.calls).toContain('signInWithGoogle');
  });
});

// A learner with local data who has been asked the work email already, so after sign-in goes straight back.
function ports0(p: FakePorts) {
  p.storage.setKv('work_email_asked', '1');
}

describe('/auth/callback (US3 AS1–AS3)', () => {
  it('with a session: links, then opens the saved route and clears it', async () => {
    const { where, ports } = mount('/auth/callback', (p) => {
      p.auth.token = 'tok';
      p.storage.setKv('oauth_return', '/sign-in?from=/profile');
      ports0(p);
    });
    await act(async () => {});
    expect(ports.network.calls).toContain('putMe');
    expect(where()).toBe('/profile');
    expect(ports.storage.getKv('oauth_return')).toBe('');
  });

  it('keep_which: stores the choice and opens /sign-in/keep-which', async () => {
    const { where, ports } = mount('/auth/callback', (p) => {
      p.auth.token = 'tok';
      p.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
      p.network.me = { learner_id: 'L9', summary: { days_done: 4, active_tracks: ['linux'] } };
    });
    await act(async () => {});
    expect(where()).toBe('/sign-in/keep-which');
    expect(JSON.parse(ports.storage.getKv('keep_which_pending')!)).toMatchObject({ learner_id: 'L9' });
  });

  it('first sign-in with local data goes to the work-email step', async () => {
    const { where } = mount('/auth/callback', (p) => {
      p.auth.token = 'tok';
      p.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
    });
    await act(async () => {});
    expect(where()).toBe('/work-email');
  });

  it('restore: pulls the account, reloads content before today is built, then opens the route', async () => {
    const { where, ports, reloadContent } = mount('/auth/callback', (p) => {
      p.auth.token = 'tok';
      p.storage.setKv('work_email_asked', '1');
      p.network.me = { learner_id: 'L7', summary: { days_done: 9, active_tracks: ['go'] } };
    });
    await act(async () => {});
    expect(ports.network.calls).toContain('restore L7');
    expect(reloadContent).toHaveBeenCalledTimes(1);
    expect(view.reloadToday).not.toHaveBeenCalled();
    expect(where()).toBe('/');
  });

  it('without a session shows signin.errSocial', async () => {
    mount('/auth/callback');
    await act(async () => {});
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('sign-in failed, try again');
  });
});

describe('sign-in prompt (003 FR-002)', () => {
  it('asks a signed-out learner once per day', async () => {
    const ports = makePorts();
    expect(await promptSignIn(ports, '2026-09-30')).toBe(true);
    expect(await promptSignIn(ports, '2026-09-30')).toBe(false);
    expect(await promptSignIn(ports, '2026-10-01')).toBe(true);
    ports.auth.token = 'tok';
    expect(await promptSignIn(ports, '2026-10-02')).toBe(false);
  });

  it('returnRoute reads from out of a /sign-in URL', () => {
    expect([returnRoute(null), returnRoute(''), returnRoute('/sign-in?from=/profile'), returnRoute('/profile/tracks')]).toEqual(['/', '/', '/profile', '/profile/tracks']);
  });
});
