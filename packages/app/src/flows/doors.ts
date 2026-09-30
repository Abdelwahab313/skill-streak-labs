// The two fake doors (006 spec FR-002–FR-008): a pure schedule over `kv` and a reducer for the card.
import type { CopyKey } from '../copy';
import type { Door, StoragePort } from '../ports';
import { daysBetween } from './email';

export const DOOR_FIRST_DAYS_DONE = 3;
export const DOOR_GAP_DAYS = 7;
export const DOOR_MAX_SHOWS = 3;
const DOORS: readonly Door[] = ['pro', 'team'];

export interface DoorSchedule {
  daysDone: number;
  lastShowDay: string | null;
  lastDoor: Door | null;
  tapped: boolean;
  shows: Record<Door, number>;
  retired: Record<Door, boolean>;
  hidden: boolean;
}

const isDoor = (v: string | null): v is Door => v === 'pro' || v === 'team';

/** Reads the `kv` keys of data-model.md and `localSummary().daysDone`. */
export function readDoorSchedule(storage: Pick<StoragePort, 'getKv' | 'localSummary'>): DoorSchedule {
  const flag = (key: string) => storage.getKv(key) === '1';
  const current = storage.getKv('door_current');
  return {
    daysDone: storage.localSummary().daysDone,
    lastShowDay: storage.getKv('door_day'),
    lastDoor: isDoor(current) ? current : null,
    tapped: flag('door_tapped'),
    shows: { pro: Number(storage.getKv('door_pro_shows') ?? 0), team: Number(storage.getKv('door_team_shows') ?? 0) },
    retired: { pro: flag('door_pro_retired'), team: flag('door_team_retired') },
    hidden: flag('doors_hidden'),
  };
}

/** FR-002 and FR-003, pure: the door for `day`, or null. */
export function decideDoor(s: DoorSchedule, day: string): Door | null {
  if (s.hidden) return null;
  if (s.lastShowDay === day) return s.lastDoor && !s.retired[s.lastDoor] ? s.lastDoor : null;
  if (s.daysDone < DOOR_FIRST_DAYS_DONE) return null;
  if (s.lastShowDay && daysBetween(s.lastShowDay, day) < DOOR_GAP_DAYS) return null;
  const candidates = DOORS.filter((d) => !s.retired[d] && s.shows[d] < DOOR_MAX_SHOWS);
  let best: Door | null = null;
  for (const d of candidates) if (best === null || s.shows[d] < s.shows[best]) best = d;
  return best;
}

export type DoorPhase = 'offer' | 'invite' | 'sent';

export interface DoorState {
  door: Door | null;
  phase: DoorPhase;
  email: string;
  error: CopyKey | null;
  sentTo: string | null;
}

export type DoorEvent =
  | { type: 'show'; door: Door | null; phase: DoorPhase }
  | { type: 'tapped' }
  | { type: 'setEmail'; text: string }
  | { type: 'invalid' }
  | { type: 'sent'; email: string }
  | { type: 'hidden' };

const IDLE: DoorState = { door: null, phase: 'offer', email: '', error: null, sentTo: null };

export function reduceDoors(state: DoorState, event: DoorEvent): DoorState {
  switch (event.type) {
    case 'show':
      return { ...IDLE, door: event.door, phase: event.phase };
    case 'tapped':
      return state.phase === 'offer' ? { ...state, phase: 'invite' } : state;
    case 'setEmail':
      return { ...state, email: event.text };
    case 'invalid':
      return { ...state, error: 'field.errEmail' };
    case 'sent':
      return { ...state, phase: 'sent', sentTo: event.email, error: null };
    case 'hidden':
      return { ...state, door: null };
  }
}
