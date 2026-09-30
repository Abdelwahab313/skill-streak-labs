import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { SkinContext, useSkin } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Profile } from '../../src/screens/Profile';

afterEach(cleanup);

function Harness({ ports, email }: { ports: FakePorts; email: string | null }) {
  const { skin, setSkin } = useSkin(ports.storage);
  useEffect(() => {
    document.documentElement.dataset.skin = skin;
  }, [skin]);
  const router = createMemoryRouter(
    [
      { path: '/profile', element: <Profile /> },
      { path: '*', element: <p data-testid="elsewhere" /> },
    ],
    { initialEntries: ['/profile'] },
  );
  return (
    <SkinContext.Provider value={skin}>
      <AppContext.Provider value={{ ports, email, skin, setSkin } as unknown as AppCtx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    </SkinContext.Provider>
  );
}

function mount(email: string | null = null) {
  const ports = makePorts();
  render(<Harness ports={ports} email={email} />);
  return { ports, user: userEvent.setup() };
}

describe('Profile (US4 AS2, AS3; FR-024)', () => {
  it('rows are buttons: tracks, then account to sign-in when signed out', async () => {
    const { user } = mount();
    expect(screen.getByTestId('profile-tracks').tagName).toBe('BUTTON');
    await user.click(screen.getByTestId('profile-account'));
    expect(screen.getByTestId('elsewhere')).toBeTruthy();
  });

  it('signed in, the account row shows the email', () => {
    mount('ada@example.com');
    expect(screen.getByTestId('profile-account').textContent).toContain('ada@example.com');
  });

  it('the skin radiogroup starts on terminal; plain is stored and set on <html>', async () => {
    const { user, ports } = mount();
    expect(screen.getByRole('radiogroup').getAttribute('aria-label')).toBe('skin');
    expect(screen.getByTestId('skin-terminal').getAttribute('aria-checked')).toBe('true');
    await user.click(screen.getByTestId('skin-plain'));
    await act(async () => {});
    expect(ports.storage.getKv('skin')).toBe('plain');
    expect(document.documentElement.dataset.skin).toBe('plain');
    expect(screen.getByTestId('skin-plain').getAttribute('aria-checked')).toBe('true');
  });

  it('privacy opens the site page in a new tab', () => {
    mount();
    const a = screen.getByTestId('profile-privacy') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toMatch(/\/privacy$/);
    expect(a.target).toBe('_blank');
    expect(a.rel).toBe('noopener');
  });
});

describe('Profile streak (spec FR-026, US7 AS2, AS4)', () => {
  it('shows the streak line and a Monday-first week row with a label per cell, and no reminder row', () => {
    // Thursday 2027-01-07: Mon done, Tue missed (freeze), Wed done, Thu today not done.
    const ports = makePorts();
    ports.clock.at = Date.parse('2027-01-07T10:00:00Z');
    for (const d of ['2027-01-04', '2027-01-06']) ports.storage.sessions.set(d, { localDay: d, cardIds: ['x'], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
    render(<Harness ports={ports} email={null} />);
    expect(screen.getByTestId('profile-uptime').textContent).toBe('uptime 2d | longest 2d | 0 restarts | maintenance windows: 0');
    expect(screen.getByTestId('week-row').getAttribute('aria-label')).toBe('this week');
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => screen.getByTestId(`week-${i}`).querySelector('[role="img"]')!.getAttribute('aria-label'))).toEqual([
      'running', 'maintenance', 'running', 'pending', 'scheduled', 'scheduled', 'scheduled',
    ]);
    expect(screen.queryByTestId('reminder-row')).toBeNull();
    expect(document.body.textContent).not.toMatch(/remind/i);
  });

  it('with no days it says there is no streak yet', () => {
    mount();
    expect(screen.getByTestId('profile-uptime').textContent).toMatch(/^uptime 0d \| longest 0d/);
  });
});

describe('Profile streak against the 004 fixture (spec SC-013)', () => {
  interface Case {
    name: string;
    today: string;
    records: { day: string; status: 'done' | 'empty' }[];
    expected: { days: number; freezes: number; longest: number; restarts: number; week: string[] };
  }
  const cases = JSON.parse(readFileSync(join(__dirname, '../../../../api/testdata/streak.json'), 'utf8')) as Case[];

  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const ports = makePorts();
    ports.clock.at = Date.parse(`${c.today}T12:00:00Z`);
    ports.clock.zone = 'UTC';
    for (const r of c.records)
      ports.storage.sessions.set(r.day, { localDay: r.day, cardIds: r.status === 'done' ? ['x'] : [], createdAt: 0, doneAt: r.status === 'done' ? 1 : null, timeZone: 'UTC' });
    render(<Harness ports={ports} email={null} />);
    const e = c.expected;
    const first = e.days > 0 ? `uptime ${e.days}d` : 'uptime 0d';
    expect(screen.getByTestId('profile-uptime').textContent).toBe(
      `${first} | longest ${e.longest}d | ${e.restarts} restarts | maintenance windows: ${e.freezes}`,
    );
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => screen.getByTestId(`week-${i}`).getAttribute('data-cell'))).toEqual(e.week);
    cleanup();
  });
});
