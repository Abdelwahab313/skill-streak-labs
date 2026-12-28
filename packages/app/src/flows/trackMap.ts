// The Track map (016 US3, US5): one track's outline, goal and XP, and the goal pick that adds it.
import { useState } from 'react';
import { outline, type Bundle, type Goal, type OutlineLevel } from 'core';
import type { Ports } from '../ports';
import { useTracks } from './tracks';

export interface TrackMapFlow {
  levels: OutlineLevel[];
  /** Null while the track is not active. */
  goal: Goal | null;
  xp: number;
  /** How many tracks are active. */
  active: number;
  atCap: boolean;
  /** The track was not active on arrival; fixed for the visit, also after the add. */
  slotOpen: boolean;
  /** Adds the track, or changes its goal once it is active. */
  pick(goal: Goal): void;
}

export interface UseTrackMapArgs {
  /** Holds the track's cards; `tracks` must be every listed track, or the cap miscounts. */
  bundle: Bundle;
  slug: string;
  ports: Pick<Ports, 'storage' | 'clock'>;
}

export function useTrackMap({ bundle, slug, ports }: UseTrackMapArgs): TrackMapFlow {
  const { active, atCap, add, changeGoal } = useTracks({ bundleTracks: bundle.tracks, ports });
  const goal = active.find((t) => t.track === slug)?.goal ?? null;
  const [slotOpen] = useState(goal === null);

  return {
    levels: outline(bundle, slug, goal, new Set(ports.storage.getCardStates().keys())),
    goal,
    xp: ports.storage.xpShown().byTrack[slug] ?? 0,
    active: active.length,
    atCap,
    slotOpen,
    pick: (next) => (goal === null ? add(slug, next) : changeGoal(slug, next)),
  };
}
