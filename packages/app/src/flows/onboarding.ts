// First-launch onboarding (002 FR-001, FR-003, FR-004, FR-008): pick 1 to 3 tracks, then a
// goal for each. Nothing is written before confirm (002 edge case "app killed during onboarding").
import { useCallback, useReducer } from 'react';
import type { Goal } from 'core';
import type { Ports } from '../ports';

export const MAX_TRACKS = 3;

export interface OnboardingState {
  step: 'tracks' | 'goals';
  picked: string[];
  atCap: boolean;
  goals: Record<string, Goal>;
}

export type OnboardingEvent =
  | { type: 'toggle'; track: string }
  | { type: 'continue' }
  | { type: 'back' }
  | { type: 'setGoal'; track: string; goal: Goal };

export function initOnboarding(): OnboardingState {
  return { step: 'tracks', picked: [], atCap: false, goals: {} };
}

export function reduceOnboarding(state: OnboardingState, event: OnboardingEvent): OnboardingState {
  switch (event.type) {
    case 'toggle':
      if (state.picked.includes(event.track)) return { ...state, picked: state.picked.filter((t) => t !== event.track), atCap: false };
      if (state.picked.length >= MAX_TRACKS) return { ...state, atCap: true };
      return { ...state, picked: [...state.picked, event.track] };
    case 'continue':
      return state.picked.length === 0 ? state : { ...state, step: 'goals' };
    case 'back':
      return { ...state, step: 'tracks' };
    case 'setGoal':
      return { ...state, goals: { ...state.goals, [event.track]: event.goal } };
  }
}

/** Every pick has a goal (002 FR-003). */
export function onboardingReady(state: OnboardingState): boolean {
  return state.picked.length > 0 && state.picked.every((t) => state.goals[t] !== undefined);
}

export interface OnboardingFlow {
  state: OnboardingState;
  ready: boolean;
  toggle(track: string): void;
  next(): void;
  back(): void;
  setGoal(track: string, goal: Goal): void;
  confirm(): void;
}

export function useOnboarding({ ports, onConfirmed }: { ports: Pick<Ports, 'storage' | 'clock'>; onConfirmed(): void }): OnboardingFlow {
  const [state, dispatch] = useReducer(reduceOnboarding, undefined, initOnboarding);
  const ready = onboardingReady(state);
  const confirm = useCallback(() => {
    if (!ready) return;
    ports.storage.completeOnboarding(
      state.picked.map((track) => ({ track, goal: state.goals[track]! })),
      ports.clock.now(),
      ports.clock.timeZone(),
    );
    onConfirmed();
  }, [ready, state, ports, onConfirmed]);
  return {
    state,
    ready,
    toggle: (track) => dispatch({ type: 'toggle', track }),
    next: () => dispatch({ type: 'continue' }),
    back: () => dispatch({ type: 'back' }),
    setGoal: (track, goal) => dispatch({ type: 'setGoal', track, goal }),
    confirm,
  };
}
