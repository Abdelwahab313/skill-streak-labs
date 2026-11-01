import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppView } from 'app';
import type { Bundle } from 'core';
import { makePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { Today } from '../../src/screens/Today';

vi.mock('../../src/screens/Session', () => ({
  Session: () => <main data-testid="card" />,
}));

afterEach(cleanup);

const DAY = '2026-09-27';
const bundle: Bundle = { version: 't.1', tracks: ['go'], cards: [] };

function mount(answered: number, total = 12) {
  const ports = makePorts();
  const cardIds = Array.from({ length: total }, (_, i) => `go-q${i}`);
  for (let i = 0; i < answered; i++)
    ports.storage.reviews.push({
      id: i + 1,
      cardId: cardIds[i],
      localDay: DAY,
      answeredAt: i,
      verdict: 'pass',
      overruled: false,
      selfGraded: false,
      msTaken: 1,
    } as never);
  const session = {
    localDay: DAY,
    cardIds,
    createdAt: 0,
    doneAt: null,
    timeZone: 'UTC',
  };
  const view = {
    today: { session, timeZone: 'UTC' },
    doneDay: null,
    updateRequired: false,
    playable: (s: unknown) => s,
    effectiveTracks: () => [{ track: 'go', goal: 'refresh', position: 0 }],
  } as unknown as AppView;
  render(
    <MemoryRouter>
      <AppContext.Provider value={{ ports, view, bundle } as unknown as AppCtx}>
        <Today />
      </AppContext.Provider>
    </MemoryRouter>,
  );
}

describe('Today (014 FR-041)', () => {
  it('a return mid-session lands on the card with the answered count above it', () => {
    mount(5);
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.getByTestId('resumed').textContent).toBe(t('today.resumed', { done: 5, total: 12 }));
  });

  it('renders the resume line and the session without a duplicate React key', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    mount(5);
    expect(error.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
    error.mockRestore();
  });

  it('a fresh day lands on the first card with no resume line', () => {
    mount(0);
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.queryByTestId('resumed')).toBeNull();
  });
});
