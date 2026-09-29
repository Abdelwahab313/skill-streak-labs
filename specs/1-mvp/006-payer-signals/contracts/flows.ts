// 006 additions to `packages/app` (spec FR-013, FR-014). A contract, not code:
// the file extends 011's contracts/ports.ts and contracts/flows.ts. Every
// reducer and decision function is exported so tests run them with no
// renderer; hooks take only the ports they need.

import type { AuthPort, Ports, StoragePort } from '../../011-shared-layer/contracts/ports';
import type { CopyKey } from '../../011-shared-layer/contracts/flows';

// ------------------------------------------------------------ ports (006)

export type Door = 'pro' | 'team';

/** Added to 011's StoragePort. Mobile: the three 005 FR-022 functions in `apps/mobile/src/db.ts:592-603`. */
export interface StoragePort006 extends StoragePort {
  recordFakeDoorTap(door: Door): void;
  recordInvite(door: Door, email: string): void;
  recordWorkDomain(domain: string): void;
}

// ------------------------------------------------------------- shared

/** Trimmed and lower-cased. */
export function normalizeEmail(s: string): string;
/** 3–254 chars, exactly one `@`, at least one `.` after it (spec FR-006). Superset of the API rule (`api/install.go:44-46`). */
export function isValidEmail(normalized: string): boolean;
/** Civil-date difference in days between two `YYYY-MM-DD` strings; positive when `b` is later. */
export function daysBetween(a: string, b: string): number;

// -------------------------------------------------------------- doors

export const DOOR_FIRST_DAYS_DONE: 3;
export const DOOR_GAP_DAYS: 7;
export const DOOR_MAX_SHOWS: 3;

export interface DoorSchedule {
  daysDone: number;
  lastShowDay: string | null;
  lastDoor: Door | null;
  tapped: boolean;
  shows: Record<Door, number>;
  retired: Record<Door, boolean>;
  hidden: boolean;
}

/** Reads the `kv` keys of data-model.md and `localSummary().daysDone`. */
export function readDoorSchedule(storage: Pick<StoragePort006, 'getKv' | 'localSummary'>): DoorSchedule;

/** FR-002 and FR-003, pure. */
export function decideDoor(s: DoorSchedule, day: string): Door | null;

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

export function reduceDoors(state: DoorState, event: DoorEvent): DoorState;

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

export function useDoors(args: {
  ports: Pick<Ports, 'auth'> & { storage: StoragePort006 };
  /** The Done screen's local day (011 `Today.session.localDay`). */
  day: string;
}): DoorsFlow;

// --------------------------------------------------------- work email

export function domainOf(email: string): string | null;
export function isFreeMail(domain: string): boolean;
/** True until `kv.work_email_asked` is `1` (FR-009). The client checks it where the after-sign-in path ends. */
export function workEmailDue(storage: Pick<StoragePort006, 'getKv'>): boolean;

export interface WorkEmailState {
  email: string;
  error: CopyKey | null; // 'field.errEmail' | 'work.errFree'
  stored: string | null; // kv.work_domain at mount
}

export type WorkEmailEvent =
  | { type: 'setEmail'; text: string }
  | { type: 'invalid'; key: CopyKey }
  | { type: 'saved'; domain: string };

export function reduceWorkEmail(state: WorkEmailState, event: WorkEmailEvent): WorkEmailState;

export interface WorkEmailFlow {
  email: string;
  error: CopyKey | null;
  stored: string | null;
  setEmail(text: string): void;
  /** Records `work_domain`, stores `kv.work_domain`, marks asked, calls `onDone` (FR-011). */
  save(): void;
  /** Marks asked, calls `onDone`; records nothing (FR-009). */
  skip(): void;
}

export function useWorkEmail(args: {
  ports: { storage: StoragePort006; auth: Pick<AuthPort, 'currentEmail'> };
  onDone(): void;
}): WorkEmailFlow;
