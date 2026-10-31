import type { ReactNode } from 'react';

/** One labelled state of a component or screen in /kit (014 FR-020, FR-021). */
export interface KitState {
  label: string;
  render: () => ReactNode;
}

/** One file under src/kit/entries (`export const kit`). */
export interface KitEntry {
  name: string;
  states: KitState[];
}

/**
 * One scripted input, by CSS selector. A step waits until its target exists and is enabled.
 * `notice` raises the update notice the layout shows above a day screen.
 */
export type KitStep = { click: string } | { fill: [selector: string, text: string] } | { press: string } | { notice: true };

/** A change inside one screen state the reviewer measures anchors and layout shift across (plan.md Reviewer step 4). */
export interface KitTransition {
  name: string;
  steps: KitStep[];
}

export interface ScreenState extends KitState {
  transitions?: KitTransition[];
}

/** FR-028 sibling group; null for a screen outside the groups, which shares only the header. */
export type ScreenGroup = 'day' | 'form' | 'list' | null;

/** One file under src/kit/screens (`export const screen`), named as its `docs/design/states.md` section. */
export interface KitScreen {
  name: string;
  group: ScreenGroup;
  states: ScreenState[];
}
