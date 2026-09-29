// Track settings (002 FR-005, FR-006): change a goal, add, remove. Writes only; today's built
// session is left alone. The cap and the minimum are enforced here against effective tracks.
import { useCallback, useState } from 'react';
import type { ActiveTrack, Goal } from 'core';
import type { Ports } from '../ports';
import { MAX_TRACKS } from './onboarding';

export interface TracksFlow {
  active: ActiveTrack[];
  inactive: string[];
  adding: string | null;
  atCap: boolean;
  lastOne: boolean;
  changeGoal(track: string, goal: Goal): void;
  remove(track: string): void;
  add(track: string, goal: Goal): void;
  toggleAdding(track: string): void;
}

export function useTracks({ bundleTracks, ports }: { bundleTracks: string[]; ports: Pick<Ports, 'storage' | 'clock'> }): TracksFlow {
  const read = useCallback(() => ports.storage.getActiveTracks().filter((t) => bundleTracks.includes(t.track)), [ports, bundleTracks]);
  const [active, setActive] = useState(read);
  const [adding, setAdding] = useState<string | null>(null);

  const atCap = active.length >= MAX_TRACKS;
  const lastOne = active.length <= 1;

  return {
    active,
    inactive: bundleTracks.filter((t) => !active.some((a) => a.track === t)),
    adding,
    atCap,
    lastOne,
    changeGoal: (track, goal) => {
      const current = active.find((t) => t.track === track);
      if (!current || current.goal === goal) return;
      ports.storage.setGoal(track, goal, ports.clock.now(), ports.clock.timeZone());
      setActive(read());
    },
    remove: (track) => {
      if (lastOne) return;
      ports.storage.removeTrack(track, ports.clock.now(), ports.clock.timeZone());
      setActive(read());
    },
    add: (track, goal) => {
      if (atCap || active.some((t) => t.track === track)) return;
      ports.storage.addTrack(track, goal, ports.clock.now(), ports.clock.timeZone());
      setAdding(null);
      setActive(read());
    },
    toggleAdding: (track) => setAdding((a) => (a === track ? null : track)),
  };
}
