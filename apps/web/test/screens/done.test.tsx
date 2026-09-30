import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SkinContext, formatElapsed, payoffTimeline, summary } from 'app';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Done, NothingDue } from '../../src/screens/Done';

const DAY = '2026-09-27';
let reduced = false;

beforeEach(() => {
  reduced = false;
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') && reduced, media: q, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function seed(ports: FakePorts) {
  const t0 = Date.parse('2026-09-27T10:00:00Z');
  ports.storage.reviews.push(
    { id: 1, cardId: 'a', localDay: DAY, answeredAt: t0 + 5_000, verdict: 'pass', overruled: false, selfGraded: false, msTaken: 5_000 } as never,
    { id: 2, cardId: 'b', localDay: DAY, answeredAt: t0 + 65_000, verdict: 'fail', overruled: false, selfGraded: false, msTaken: 60_000 } as never,
  );
}

function mount(ui: React.ReactNode) {
  const ports = makePorts();
  seed(ports);
  render(
    <SkinContext.Provider value="terminal">
      <AppContext.Provider value={{ ports } as unknown as AppCtx}>{ui}</AppContext.Provider>
    </SkinContext.Provider>,
  );
  return ports;
}

describe('Done (FR-006, US1 AS7)', () => {
  it('reduced motion: the seal, summary, done.today and done.next are final at once', () => {
    reduced = true;
    const ports = mount(<Done localDay={DAY} timeZone="Europe/Berlin" />);
    expect(screen.getByTestId('seal').textContent).toBe('✔ exit 0');
    const s = summary(ports.storage.getReviews(DAY));
    expect(screen.getByTestId('summary').textContent).toBe(`real ${formatElapsed(s.elapsedSeconds)} · ${s.accuracyPct}% first-attempt`);
    expect(screen.getByText('done for today')).toBeTruthy();
    expect(screen.getByTestId('next-session').textContent).toMatch(/^next session opens at [A-Z][a-z]{2} 00:00$/);
    expect(screen.getAllByTestId(/^seal-dot-/).map((d) => d.getAttribute('data-state'))).toEqual(['pass', 'fail']);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('with motion the seal types on along payoffTimeline', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'Date', 'setTimeout'] });
    mount(<Done localDay={DAY} timeZone="UTC" />);
    const seal = () => screen.getByTestId('seal').textContent ?? '';
    expect(seal()).toBe('');
    await act(async () => vi.advanceTimersByTime(payoffTimeline.durationMs * payoffTimeline.typeStart - 20));
    expect(seal()).toBe('');
    await act(async () => vi.advanceTimersByTime(payoffTimeline.durationMs * (1 - payoffTimeline.typeStart) * 0.5));
    expect(seal().length).toBeGreaterThan(0);
    expect(seal().length).toBeLessThan('✔ exit 0'.length);
    await act(async () => vi.advanceTimersByTime(payoffTimeline.durationMs));
    expect(seal()).toBe('✔ exit 0');
  });

  it('NothingDue says nothing is due and when the next session opens', () => {
    reduced = true;
    mount(<NothingDue timeZone="UTC" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('nothing due today');
    expect(screen.getByTestId('next-session')).toBeTruthy();
  });
});
