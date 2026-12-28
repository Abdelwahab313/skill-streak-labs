import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter, useLocation } from 'react-router';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { Profile } from '../../src/screens/Profile';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('../../src/app/features', () => ({
  get TRACK_MAP() {
    return flag.on;
  },
}));

const BUNDLE = { version: 'v', tracks: ['go', 'kubernetes', 'linux', 'postgres'], cards: [] };

afterEach(() => {
  cleanup();
  flag.on = true;
  localStorage.clear();
  delete document.documentElement.dataset.appearance;
});

const Elsewhere = () => <p data-testid="elsewhere">{useLocation().pathname}</p>;

function Harness({ ports, email }: { ports: FakePorts; email: string | null }) {
  const router = createMemoryRouter(
    [
      { path: '/profile', element: <Profile /> },
      { path: '*', element: <Elsewhere /> },
    ],
    { initialEntries: ['/profile'] },
  );
  return (
    <AppContext.Provider value={{ ports, email, bundle: BUNDLE } as unknown as AppCtx}>
      <RouterProvider router={router} />
    </AppContext.Provider>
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

  it('has no skin control and no reminder row (FR-055)', () => {
    mount();
    expect(screen.queryByTestId('skin')).toBeNull();
    expect(document.body.textContent).not.toMatch(/terminal|plain|remind/i);
  });

  it('Appearance offers System, Dark and Light, on System by default (FR-005)', () => {
    mount();
    const group = screen.getByRole('radiogroup', { name: t('profile.appearance') });
    expect(within(group).getAllByRole('radio').map((r) => r.textContent)).toEqual([
      t('profile.appearanceSystem'),
      t('profile.appearanceDark'),
      t('profile.appearanceLight'),
    ]);
    expect(screen.getByTestId('appearance-system').getAttribute('aria-checked')).toBe('true');
  });

  it('picking Light sets data-appearance, kv.appearance and localStorage (FR-005)', async () => {
    const { user, ports } = mount();
    await user.click(screen.getByTestId('appearance-light'));
    expect(document.documentElement.getAttribute('data-appearance')).toBe('light');
    expect(ports.storage.kv.get('appearance')).toBe('light');
    expect(localStorage.getItem('ss.appearance')).toBe('light');
    expect(screen.getByTestId('appearance-light').getAttribute('aria-checked')).toBe('true');
  });

  it('opens on the stored appearance', () => {
    const ports = makePorts();
    ports.storage.kv.set('appearance', 'dark');
    render(<Harness ports={ports} email={null} />);
    expect(screen.getByTestId('appearance-dark').getAttribute('aria-checked')).toBe('true');
    expect(document.documentElement.getAttribute('data-appearance')).toBe('dark');
  });

  it('privacy opens the site page in a new tab', () => {
    mount();
    const a = screen.getByTestId('profile-privacy') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toMatch(/\/privacy$/);
    expect(a.target).toBe('_blank');
    expect(a.rel).toBe('noopener');
  });
});

describe('Profile XP (016 US4)', () => {
  let card = 0;
  const answer = (ports: FakePorts, track: string, difficulty: number) =>
    ports.storage.answer({
      cardId: `${track}-${++card}`, track, localDay: '2026-09-27', timeZone: 'UTC', now: ports.clock.now(), verdict: 'pass', selfGraded: false, msTaken: 1, bundleVersion: 'v', difficulty,
    });
  const sub = (testid: string) => screen.getByTestId(testid).querySelector('.t-caption')!.textContent;

  function learner() {
    const ports = makePorts();
    ports.storage.completeOnboarding([
      { track: 'kubernetes', goal: 'refresh' },
      { track: 'go', goal: 'learn' },
    ]);
    answer(ports, 'kubernetes', 4);
    answer(ports, 'kubernetes', 3);
    answer(ports, 'go', 2);
    return ports;
  }

  it('AC-25 All tracks sits directly above Tracks in the same group and opens /tracks', async () => {
    render(<Harness ports={learner()} email={null} />);
    const row = screen.getByTestId('profile-all-tracks');
    expect(within(row).getByText('All tracks')).toBeTruthy();
    expect(row.nextElementSibling).toBe(screen.getByTestId('profile-tracks'));
    expect(row.parentElement!.className).toBe('row-group');
    await userEvent.setup().click(row);
    expect(screen.getByTestId('elsewhere').textContent).toBe('/tracks');
  });

  it('AC-26 shows the total XP and the XP of each active track', () => {
    render(<Harness ports={learner()} email={null} />);
    expect(sub('profile-all-tracks')).toBe('9 XP in total');
    expect(sub('profile-tracks')).toBe('Kubernetes · Refresh (7 XP), Go · Learn (2 XP)');
  });

  it('writes XP with a thousands separator', () => {
    const ports = learner();
    ports.storage.setKv('xp_floor', JSON.stringify({ upTo: 99, byTrack: { kubernetes: 1907, go: 939 } }));
    render(<Harness ports={ports} email={null} />);
    expect(sub('profile-all-tracks')).toBe('2,846 XP in total');
    expect(sub('profile-tracks')).toBe('Kubernetes · Refresh (1,907 XP), Go · Learn (939 XP)');
  });

  it('a retired active track is left out of the Tracks row; its XP stays in the total', () => {
    const ports = learner();
    ports.storage.addTrack('retired', 'polish');
    answer(ports, 'retired', 5);
    render(<Harness ports={ports} email={null} />);
    expect(sub('profile-all-tracks')).toBe('14 XP in total');
    expect(sub('profile-tracks')).toBe('Kubernetes · Refresh (7 XP), Go · Learn (2 XP)');
  });

  it('AC-06 the total is the same after a track is removed', () => {
    const ports = learner();
    ports.storage.removeTrack('go');
    render(<Harness ports={ports} email={null} />);
    expect(sub('profile-all-tracks')).toBe('9 XP in total');
    expect(sub('profile-tracks')).toBe('Kubernetes · Refresh (7 XP)');
  });

  it('a new learner has 0 XP in total', () => {
    mount();
    expect(sub('profile-all-tracks')).toBe('0 XP in total');
    expect(sub('profile-tracks')).toBe(t('profile.tracksSub'));
  });

  it('with TRACK_MAP off: no row, no XP, no filter', () => {
    flag.on = false;
    const ports = learner();
    ports.storage.addTrack('retired', 'polish');
    render(<Harness ports={ports} email={null} />);
    expect(screen.queryByTestId('profile-all-tracks')).toBeNull();
    expect(document.body.textContent).not.toContain('XP');
    expect(sub('profile-tracks')).toBe('Kubernetes · Refresh, Go · Learn, Retired · Polish');
  });
});

/** The streak line (014 FR-043, board § Profile): uptime, then best and freezes, never the restart count. */
function streakLine(days: number, longest: number, freezes: number): [string, string] {
  const first = days > 0 ? t('streak.uptime', { days }) : t('streak.none');
  // A learner who never finished a day sees only the first line (board § New learner).
  if (longest === 0) return [first, ''];
  const meta = [longest === 1 ? t('streak.longestOne') : t('streak.longest', { days: longest }), ...(freezes === 1 ? [t('streak.freezeOne')] : freezes > 1 ? [t('streak.freezes', { n: freezes })] : [])];
  return [first, meta.join(' · ')];
}

function readStreakLine(): [string, string] {
  return [screen.getByTestId('profile-uptime').textContent!, screen.queryByTestId('profile-best')?.textContent ?? ''];
}

describe('Profile streak (spec FR-026, US7 AS2, AS4)', () => {
  it('shows the streak line and a Monday-first week row with a label per cell, and no reminder row', () => {
    // Thursday 2027-01-07: Mon done, Tue missed (freeze), Wed done, Thu today not done.
    const ports = makePorts();
    ports.clock.at = Date.parse('2027-01-07T10:00:00Z');
    for (const d of ['2027-01-04', '2027-01-06']) ports.storage.sessions.set(d, { localDay: d, cardIds: ['x'], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
    render(<Harness ports={ports} email={null} />);
    expect(readStreakLine()).toEqual(streakLine(2, 2, 0));
    expect(screen.getByTestId('week-row').getAttribute('aria-label')).toBe(t('streak.week'));
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => screen.getByTestId(`week-${i}`).getAttribute('aria-label'))).toEqual(
      (['done', 'freeze', 'done', 'today', 'future', 'future', 'future'] as const).map((c) => t(`streak.cell.${c}`)),
    );
    expect(screen.queryByTestId('reminder-row')).toBeNull();
    expect(document.body.textContent).not.toMatch(/remind/i);
  });

  it('with no days it says there is no streak yet, and nothing else on the line', () => {
    mount();
    expect(readStreakLine()).toEqual([t('streak.none'), '']);
  });

  it('never renders the restart count (FR-043)', () => {
    // Done Mon 4, missed Tue 5 and Wed 6 with no freeze, done Thu 7: restarted once.
    const ports = makePorts();
    ports.clock.at = Date.parse('2027-01-07T10:00:00Z');
    for (const d of ['2027-01-04', '2027-01-07']) ports.storage.sessions.set(d, { localDay: d, cardIds: ['x'], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
    render(<Harness ports={ports} email={null} />);
    const prefix = t('streak.restarts', { n: 0 }).split('0')[0];
    expect(document.body.textContent).not.toContain(prefix);
  });

  it('one freeze reads in the singular', () => {
    // Two days in a row, holding the starting freeze.
    const ports = makePorts();
    ports.clock.at = Date.parse('2027-01-05T10:00:00Z');
    for (const d of ['2027-01-04', '2027-01-05']) ports.storage.sessions.set(d, { localDay: d, cardIds: ['x'], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
    render(<Harness ports={ports} email={null} />);
    expect(screen.getByTestId('profile-best').textContent).toBe(`${t('streak.longest', { days: 2 })} · ${t('streak.freezeOne')}`);
  });

  it('a best streak of one day reads in the singular', () => {
    const ports = makePorts();
    ports.clock.at = Date.parse('2027-01-05T10:00:00Z');
    ports.storage.sessions.set('2027-01-05', { localDay: '2027-01-05', cardIds: ['x'], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
    render(<Harness ports={ports} email={null} />);
    expect(screen.getByTestId('profile-best').textContent).toBe(`${t('streak.longestOne')} · ${t('streak.freezeOne')}`);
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
    expect(readStreakLine()).toEqual(streakLine(e.days, e.longest, e.freezes));
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => screen.getByTestId(`week-${i}`).getAttribute('data-cell'))).toEqual(e.week);
    cleanup();
  });
});
