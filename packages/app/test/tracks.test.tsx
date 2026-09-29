// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useTracks } from '../src/flows/tracks';
import { makePorts } from './fakes';

const BUNDLE_TRACKS = ['go', 'rust', 'linux', 'postgres'];

function setup(active: { track: string; goal: 'learn' | 'refresh' | 'polish' }[]) {
  const ports = makePorts();
  ports.storage.completeOnboarding(active);
  ports.storage.events = [];
  // A retired track's row is kept but never listed (002 data-model "effective tracks").
  ports.storage.tracks.push({ track: 'retired-track', goal: 'learn', position: 9 });
  const hook = renderHook(() => useTracks({ bundleTracks: BUNDLE_TRACKS, ports }));
  return { ports, hook };
}

describe('useTracks (002 FR-005)', () => {
  it('lists effective tracks, the inactive ones, and refuses remove at one', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }]);
    expect(hook.result.current.active.map((t) => t.track)).toEqual(['go']);
    expect(hook.result.current.inactive).toEqual(['rust', 'linux', 'postgres']);
    expect(hook.result.current.lastOne).toBe(true);
    act(() => hook.result.current.remove('go'));
    expect(ports.storage.events).toEqual([]);
  });

  it('changes a goal through storage and re-reads', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }]);
    act(() => hook.result.current.changeGoal('go', 'refresh'));
    expect(ports.storage.events).toEqual([]);
    act(() => hook.result.current.changeGoal('go', 'polish'));
    expect(ports.storage.events).toEqual(['setGoal go polish']);
    expect(hook.result.current.active[0]?.goal).toBe('polish');
  });

  it('adds through the adding state, and refuses at the cap', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }, { track: 'rust', goal: 'learn' }]);
    act(() => hook.result.current.toggleAdding('linux'));
    expect(hook.result.current.adding).toBe('linux');
    act(() => hook.result.current.toggleAdding('linux'));
    expect(hook.result.current.adding).toBeNull();
    act(() => hook.result.current.add('linux', 'polish'));
    expect(ports.storage.events).toEqual(['addTrack linux polish']);
    expect(hook.result.current.atCap).toBe(true);
    expect(hook.result.current.adding).toBeNull();
    act(() => hook.result.current.add('postgres', 'learn'));
    expect(ports.storage.events).toEqual(['addTrack linux polish']);
  });

  it('removes when more than one is active', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }, { track: 'rust', goal: 'learn' }]);
    act(() => hook.result.current.remove('rust'));
    expect(ports.storage.events).toEqual(['removeTrack rust']);
    expect(hook.result.current.active.map((t) => t.track)).toEqual(['go']);
  });
});
