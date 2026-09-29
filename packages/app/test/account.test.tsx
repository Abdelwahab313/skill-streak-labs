// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAccount } from '../src/flows/account';
import { makePorts } from './fakes';

function setup() {
  const ports = makePorts();
  ports.storage.setKv('install_id', 'inst');
  ports.storage.setKv('learner_id', 'L1');
  ports.storage.events = [];
  const calls: string[] = [];
  const hook = renderHook(() => useAccount({ ports, onSignedOut: () => calls.push('onSignedOut'), onDeleted: () => calls.push('onDeleted') }));
  return { ports, hook, calls };
}

describe('useAccount (003 FR-006, US4)', () => {
  it('syncs, then signs out when nothing is left unsynced', async () => {
    const { ports, hook, calls } = setup();
    await act(async () => hook.result.current.signOut());
    expect(ports.network.calls).toEqual(['syncNow']);
    expect(ports.auth.calls).toEqual(['signOut']);
    expect(calls).toEqual(['onSignedOut']);
    expect(ports.storage.tracks).toEqual([]);
    expect(ports.storage.getKv('learner_id')).toBe('L1');
  });

  it('shows the unsynced count instead, and signs out anyway on request', async () => {
    const { ports, hook, calls } = setup();
    ports.storage.unsynced = 3;
    await act(async () => hook.result.current.signOut());
    expect(hook.result.current.unsynced).toBe(3);
    expect(ports.auth.calls).toEqual([]);
    await act(async () => hook.result.current.signOutAnyway());
    expect(ports.auth.calls).toEqual(['signOut']);
    expect(calls).toEqual(['onSignedOut']);
  });

  it('deletes in the 005 FR-028 order and returns to onboarding', async () => {
    const { ports, hook, calls } = setup();
    act(() => hook.result.current.askDelete());
    expect(hook.result.current.confirmDelete).toBe(true);
    act(() => hook.result.current.cancelDelete());
    expect(hook.result.current.confirmDelete).toBe(false);
    await act(async () => hook.result.current.deleteForGood());
    expect(ports.analytics.calls).toEqual(['flushAnalytics', 'dropQueuedEvents']);
    expect(ports.network.calls).toEqual(['deleteAccount']);
    expect(ports.auth.calls).toEqual(['signOut']);
    expect(ports.storage.events).toEqual(['wipeLocal']);
    expect(ports.storage.getKv('install_id')).toBe('inst');
    expect(ports.storage.getKv('learner_id')).toBeNull();
    expect(calls).toEqual(['onDeleted']);
  });

  it('a failed deletion drops nothing and shows the error', async () => {
    const { ports, hook, calls } = setup();
    ports.network.fail.deleteAccount = () => {
      throw new Error('502');
    };
    await act(async () => hook.result.current.deleteForGood());
    expect(ports.analytics.calls).toEqual(['flushAnalytics']);
    expect(ports.storage.events).toEqual([]);
    expect(hook.result.current.error).toBe('account.errDelete');
    expect(calls).toEqual([]);
  });

  it('a failed sign-out shows the error', async () => {
    const { ports, hook } = setup();
    ports.auth.fail.signOut = () => {
      throw new Error('x');
    };
    await act(async () => hook.result.current.signOut());
    expect(hook.result.current.error).toBe('account.errSignOut');
  });
});
