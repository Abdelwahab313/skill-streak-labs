// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useKeepWhich } from '../src/flows/keepWhich';
import type { Me } from '../src/ports';
import { makePorts } from './fakes';

const me: Me = { learner_id: 'L2', summary: { days_done: 4, active_tracks: ['go', 'rust'], last_day: '2026-10-20' } };

function setup(account: Me = me) {
  const ports = makePorts();
  ports.storage.completeOnboarding([{ track: 'linux', goal: 'learn' }]);
  ports.storage.events = [];
  const kept: string[] = [];
  const hook = renderHook(() => useKeepWhich({ me: account, ports, onDone: (k) => kept.push(k) }));
  return { ports, hook, kept };
}

describe('useKeepWhich (003 FR-012)', () => {
  it('shows both sides', () => {
    const { hook } = setup();
    expect(hook.result.current.phone).toEqual({ daysDone: 0, activeTracks: ['linux'], lastDay: null });
    expect(hook.result.current.account).toEqual({ daysDone: 4, activeTracks: ['go', 'rust'], lastDay: '2026-10-20' });
  });

  it('shows no last day for an account whose server sends none (014 FR-051)', () => {
    const { hook } = setup({ learner_id: 'L2', summary: { days_done: 0, active_tracks: [] } });
    expect(hook.result.current.account.lastDay).toBeNull();
  });

  it('the phone side carries the latest answered day (014 FR-051)', () => {
    const ports = makePorts();
    const review = (id: number, localDay: string) =>
      ({ id, cardId: `c${id}`, localDay, answeredAt: 0, verdict: 'pass', overruled: false, selfGraded: false, msTaken: 0, cardBefore: null, xp: 2 }) as const;
    ports.storage.reviews.push(review(1, '2026-10-21'), review(2, '2026-10-19'));
    const hook = renderHook(() => useKeepWhich({ me, ports, onDone: () => {} }));
    expect(hook.result.current.phone.lastDay).toBe('2026-10-21');
  });

  it('keeping the phone deletes the account data, re-uploads everything and links the learner', async () => {
    const { ports, hook, kept } = setup();
    await act(async () => hook.result.current.choose('phone'));
    expect(ports.network.calls).toEqual(['deleteData', 'syncNow']);
    expect(ports.storage.events).toEqual(['markAllUnsynced', 'setKv learner_id L2']);
    expect(kept).toEqual(['phone']);
  });

  it('keeping the account restores', async () => {
    const { ports, hook, kept } = setup();
    await act(async () => hook.result.current.choose('account'));
    expect(ports.network.calls).toEqual(['restore L2']);
    expect(kept).toEqual(['account']);
  });

  it('a failure changes nothing and shows keep.err', async () => {
    const { ports, hook, kept } = setup();
    ports.network.fail.deleteData = () => {
      throw new Error('x');
    };
    await act(async () => hook.result.current.choose('phone'));
    expect(hook.result.current.error).toBe('keep.err');
    expect(ports.storage.events).toEqual([]);
    expect(kept).toEqual([]);
  });
});
