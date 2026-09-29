// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MAX_TRACKS, initOnboarding, onboardingReady, reduceOnboarding, useOnboarding, type OnboardingEvent, type OnboardingState } from '../src/flows/onboarding';
import { makePorts } from './fakes';

const run = (s: OnboardingState, ...events: OnboardingEvent[]) => events.reduce(reduceOnboarding, s);
const toggle = (track: string): OnboardingEvent => ({ type: 'toggle', track });

describe('reduceOnboarding (002 FR-003, FR-004, FR-008)', () => {
  it('starts on the track step with nothing picked', () => {
    const s = initOnboarding();
    expect(s).toEqual({ step: 'tracks', picked: [], atCap: false, goals: {} });
    expect(MAX_TRACKS).toBe(3);
  });

  it('refuses a 4th pick and marks the cap; untoggling clears it', () => {
    let s = run(initOnboarding(), toggle('go'), toggle('rust'), toggle('linux'), toggle('postgres'));
    expect(s.picked).toEqual(['go', 'rust', 'linux']);
    expect(s.atCap).toBe(true);
    s = run(s, toggle('rust'));
    expect(s.picked).toEqual(['go', 'linux']);
    expect(s.atCap).toBe(false);
  });

  it('continues only with a pick, and back returns', () => {
    const none = run(initOnboarding(), { type: 'continue' });
    expect(none.step).toBe('tracks');
    const s = run(initOnboarding(), toggle('go'), { type: 'continue' });
    expect(s.step).toBe('goals');
    expect(run(s, { type: 'back' }).step).toBe('tracks');
  });

  it('preselects no goal and is ready only when every pick has one', () => {
    let s = run(initOnboarding(), toggle('go'), toggle('kubernetes'), { type: 'continue' });
    expect(s.goals).toEqual({});
    expect(onboardingReady(s)).toBe(false);
    s = run(s, { type: 'setGoal', track: 'go', goal: 'polish' });
    expect(onboardingReady(s)).toBe(false);
    s = run(s, { type: 'setGoal', track: 'kubernetes', goal: 'learn' });
    expect(onboardingReady(s)).toBe(true);
  });
});

describe('useOnboarding', () => {
  it('writes nothing before confirm, then completeOnboarding in pick order and onConfirmed', () => {
    const ports = makePorts();
    let confirmed = 0;
    const hook = renderHook(() => useOnboarding({ ports, onConfirmed: () => confirmed++ }));
    act(() => hook.result.current.toggle('rust'));
    act(() => hook.result.current.toggle('go'));
    act(() => hook.result.current.next());
    act(() => hook.result.current.confirm());
    expect(ports.storage.events).toEqual([]);
    expect(confirmed).toBe(0);
    act(() => hook.result.current.setGoal('rust', 'learn'));
    act(() => hook.result.current.setGoal('go', 'refresh'));
    expect(hook.result.current.ready).toBe(true);
    act(() => hook.result.current.confirm());
    expect(ports.storage.events).toEqual(['completeOnboarding rust:learn,go:refresh']);
    expect(ports.storage.getActiveTracks()).toEqual([
      { track: 'rust', goal: 'learn', position: 0 },
      { track: 'go', goal: 'refresh', position: 1 },
    ]);
    expect(confirmed).toBe(1);
  });
});
