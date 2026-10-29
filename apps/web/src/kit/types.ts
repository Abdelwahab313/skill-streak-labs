import type { ReactNode } from 'react';

/** One labelled state of a component or screen in /kit (014 FR-020, FR-021). */
export interface KitState {
  label: string;
  render: () => ReactNode;
}

/** One file under src/kit/entries (`export const kit`) or src/kit/screens (`export const screen`). */
export interface KitEntry {
  name: string;
  states: KitState[];
}
