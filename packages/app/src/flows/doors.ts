// The two fake doors (006 spec FR-002–FR-008): a pure schedule over `kv`, a reducer for the card,
// and the hook that owns the `kv` writes and the two payer-signal records.
import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { CopyKey } from '../copy';
import type { Door, Ports, StoragePort } from '../ports';
import { daysBetween, isValidEmail, normalizeEmail } from './email';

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

export interface DoorsFlow {
  door: Door | null;
  phase: DoorPhase;
  email: string;
  error: CopyKey | null;
  sentTo: string | null;
  /** First tap on a show records `fake_door_tap`; later taps are no-ops (FR-005). */
  tap(): void;
  setEmail(text: string): void;
  /** Records `fake_door_invite`, retires the door, ends the show (FR-006, FR-007). */
  sendInvite(): void;
  /** Sets `doors_hidden`; records nothing (FR-008). */
  hide(): void;
}

export function useDoors({ ports, day }: { ports: Pick<Ports, 'storage' | 'auth'>; day: string }): DoorsFlow {
  const { storage, auth } = ports;
  const [state, dispatch] = useReducer(reduceDoors, IDLE);
  const emailRef = useRef(state.email);
  emailRef.current = state.email;

  // A new local day re-decides; a show starts once and is written to kv before it renders.
  useEffect(() => {
    const s = readDoorSchedule(storage);
    const door = decideDoor(s, day);
    if (door && s.lastShowDay !== day) {
      storage.setKv('door_day', day);
      storage.setKv('door_current', door);
      storage.setKv('door_tapped', '0');
      storage.setKv(`door_${door}_shows`, String(s.shows[door] + 1));
    }
    dispatch({ type: 'show', door, phase: door && s.lastShowDay === day && s.tapped ? 'invite' : 'offer' });
  }, [storage, day]);

  // Prefill the invite field from the account once, only while it is still empty (FR-006).
  useEffect(() => {
    if (state.door === null || state.phase !== 'invite') return;
    let live = true;
    auth.currentEmail().then(
      (email) => {
        if (live && email && emailRef.current === '') dispatch({ type: 'setEmail', text: email });
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [auth, state.door, state.phase]);

  const tap = useCallback(() => {
    if (state.door === null || storage.getKv('door_tapped') === '1') return;
    storage.recordFakeDoorTap(state.door);
    storage.setKv('door_tapped', '1');
    dispatch({ type: 'tapped' });
  }, [storage, state.door]);

  const sendInvite = useCallback(() => {
    if (state.door === null || state.phase !== 'invite') return;
    const email = normalizeEmail(state.email);
    if (email === '') return;
    if (!isValidEmail(email)) {
      dispatch({ type: 'invalid' });
      return;
    }
    storage.recordInvite(state.door, email);
    storage.setKv(`door_${state.door}_retired`, '1');
    dispatch({ type: 'sent', email });
  }, [storage, state.door, state.phase, state.email]);

  const hide = useCallback(() => {
    storage.setKv('doors_hidden', '1');
    dispatch({ type: 'hidden' });
  }, [storage]);

  return {
    door: state.door,
    phase: state.phase,
    email: state.email,
    error: state.error,
    sentTo: state.sentTo,
    tap,
    setEmail: (text) => dispatch({ type: 'setEmail', text }),
    sendInvite,
    hide,
  };
}
