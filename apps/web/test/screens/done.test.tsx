import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatElapsed, summary } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { Done, NothingDue } from '../../src/screens/Done';
import { weekdayName } from '../../src/screens/streakView';

const DAY = '2026-09-27'; // a Sunday: index 6 of its week row
let reduced = false;

beforeEach(() => {
  reduced = false;
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce') && reduced,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function seedReviews(ports: FakePorts) {
  const t0 = Date.parse('2026-09-27T10:00:00Z');
  ports.storage.reviews.push(
    {
      id: 1,
      cardId: 'a',
      localDay: DAY,
      answeredAt: t0 + 5_000,
      verdict: 'pass',
      overruled: false,
      selfGraded: false,
      msTaken: 5_000,
    } as never,
    {
      id: 2,
      cardId: 'b',
      localDay: DAY,
      answeredAt: t0 + 65_000,
      verdict: 'fail',
      overruled: false,
      selfGraded: false,
      msTaken: 60_000,
    } as never,
  );
}

function render_(ports: FakePorts, ui: React.ReactNode) {
  render(<AppContext.Provider value={{ ports } as unknown as AppCtx}>{ui}</AppContext.Provider>);
}

function mountDays(days: string[], ports = makePorts()) {
  seedReviews(ports);
  for (const d of days)
    ports.storage.sessions.set(d, {
      localDay: d,
      cardIds: ['x'],
      createdAt: 0,
      doneAt: 1,
      timeZone: 'UTC',
    });
  render_(ports, <Done localDay={DAY} timeZone="Europe/Berlin" />);
  return ports;
}

const animated = () => document.querySelectorAll('.anim-seal, .anim-tick, .anim-mark');

describe('Done (014 FR-041–FR-047, FR-054)', () => {
  it('first done day: Day one, its sub, the summary and the 04:00 opening', () => {
    reduced = true;
    const ports = mountDays([DAY]);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('done.first'));
    expect(screen.getByText(t('done.firstSub'))).toBeTruthy();
    const s = summary(ports.storage.getReviews(DAY));
    expect(screen.getByTestId('summary').textContent).toBe(
      t('done.summary', {
        time: formatElapsed(s.elapsedSeconds),
        right: 1,
        total: 2,
      }),
    );
    expect(screen.getByTestId('next-session').textContent).toBe(t('done.next', { time: '04:00' }));
    expect(screen.getByRole('main').getAttribute('aria-label')).toBe(t('done.seal'));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it("extended today: the seal plays on today's cell and the number, once", () => {
    const ports = mountDays(['2026-09-25', '2026-09-26', DAY]);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('done.today'));
    expect(screen.getByTestId('week-6').className).toContain('anim-seal');
    expect(screen.getByTestId('streak-number').querySelector('[data-highlight]')!.className).toContain('anim-seal');
    expect(screen.getByTestId('streak-number').textContent).toContain('3');
    expect(ports.storage.getKv('streak_ticked')).toBe(DAY);
  });

  it('FR-046 already done today: no seal, no tick, no highlighter, done.again', () => {
    const ports = mountDays(['2026-09-25', '2026-09-26', DAY]);
    cleanup();
    render_(ports, <Done localDay={DAY} timeZone="UTC" />);
    expect(animated()).toHaveLength(0);
    expect(screen.getByTestId('streak-number').querySelector('[data-highlight]')).toBeNull();
    expect(screen.getByTestId('again').textContent).toContain(t('done.again', { days: 3 }));
  });

  it('FR-043, FR-054 restarted: leads with the new streak and the best one, no restart count, no door', () => {
    reduced = true;
    mountDays(['2026-09-01', '2026-09-02', '2026-09-03', '2026-09-20', '2026-09-21', DAY]);
    expect(screen.getByTestId('streak-number').textContent).toBe('1' + t('streak.restarted'));
    expect(screen.getByTestId('restarted').textContent).toBe(t('streak.restartedSub', { days: 3 }));
    expect(screen.queryByText(t('streak.restarts', { n: 2 }))).toBeNull();
    expect(screen.queryByTestId('door-pro')).toBeNull();
    expect(screen.queryByTestId('door-team')).toBeNull();
  });

  it('FR-044 a freeze covered a day since the last Done: named, and hatched in the week row', () => {
    reduced = true;
    mountDays(['2026-09-25', DAY]);
    expect(screen.getByTestId('freeze-used').textContent).toContain(t('streak.used', { day: weekdayName('2026-09-26') }));
    expect(screen.getByTestId('week-5').getAttribute('data-cell')).toBe('freeze');
  });

  it('a freeze earned today states the rule', () => {
    reduced = true;
    mountDays(['2026-09-21', '2026-09-22', '2026-09-23', '2026-09-24', '2026-09-25', '2026-09-26', DAY]);
    const earned = screen.getByTestId('freeze-earned').textContent!;
    expect(earned).toContain(t('streak.earned'));
    expect(earned).toContain(t('streak.earnRule'));
  });

  it('FR-045 an empty day in the week renders dotted', () => {
    reduced = true;
    const ports = makePorts();
    ports.storage.sessions.set('2026-09-26', {
      localDay: '2026-09-26',
      cardIds: [],
      createdAt: 0,
      doneAt: null,
      timeZone: 'UTC',
    });
    mountDays(['2026-09-25', DAY], ports);
    expect(screen.getByTestId('week-5').getAttribute('data-cell')).toBe('empty');
    expect(screen.queryByTestId('freeze-used')).toBeNull();
  });
});

describe('NothingDue (FR-047)', () => {
  it('says nothing is due, why, that the streak is safe, and the 04:00 opening', () => {
    reduced = true;
    const ports = makePorts();
    ports.storage.sessions.set(DAY, {
      localDay: DAY,
      cardIds: [],
      createdAt: 0,
      doneAt: null,
      timeZone: 'UTC',
    });
    render_(ports, <NothingDue localDay={DAY} timeZone="Asia/Tokyo" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('done.nothing'));
    expect(screen.getByText(t('done.nothingSub'))).toBeTruthy();
    expect(screen.getByText(t('done.nothingStreak'))).toBeTruthy();
    expect(screen.getByTestId('next-session').textContent).toBe(t('done.next', { time: '04:00' }));
    expect(screen.getByTestId('week-6').getAttribute('data-cell')).toBe('empty');
  });
});
