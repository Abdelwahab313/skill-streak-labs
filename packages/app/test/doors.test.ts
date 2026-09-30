import { describe, expect, it } from 'vitest';
import {
  DOOR_FIRST_DAYS_DONE, DOOR_GAP_DAYS, DOOR_MAX_SHOWS, decideDoor, readDoorSchedule, reduceDoors,
  type DoorSchedule, type DoorState,
} from '../src/flows/doors';
import type { Door } from '../src/ports';
import { FakeStorage } from './fakes';

const DAY_MS = 86_400_000;
/** Day `n` of the simulation, 1-based from 2027-01-01. */
const dayN = (n: number) => new Date(Date.UTC(2027, 0, 1) + (n - 1) * DAY_MS).toISOString().slice(0, 10);

const fresh = (over: Partial<DoorSchedule> = {}): DoorSchedule => ({
  daysDone: 0,
  lastShowDay: null,
  lastDoor: null,
  tapped: false,
  shows: { pro: 0, team: 0 },
  retired: { pro: false, team: false },
  hidden: false,
  ...over,
});

/** SC-001 loop: one done session a day, no tap; the hook's `kv` writes applied when a show starts. */
function simulate(days: number, s: DoorSchedule, opts: { fixedDaysDone?: number; after?: (s: DoorSchedule, n: number) => void } = {}) {
  const shown = new Map<number, Door>();
  for (let n = 1; n <= days; n++) {
    s.daysDone = opts.fixedDaysDone ?? s.daysDone + 1;
    const day = dayN(n);
    const door = decideDoor(s, day);
    if (door && s.lastShowDay !== day) {
      s.lastShowDay = day;
      s.lastDoor = door;
      s.shows[door] += 1;
      shown.set(n, door);
    }
    opts.after?.(s, n);
  }
  return shown;
}

describe('decideDoor (006 FR-002, SC-001)', () => {
  it('exports the three constants', () => {
    expect([DOOR_FIRST_DAYS_DONE, DOOR_GAP_DAYS, DOOR_MAX_SHOWS]).toEqual([3, 7, 3]);
  });

  it('(a) shows Pro on days 3, 17, 31 and team on 10, 24, 38 over 60 days', () => {
    const shown = simulate(60, fresh());
    expect([...shown.entries()]).toEqual([[3, 'pro'], [10, 'team'], [17, 'pro'], [24, 'team'], [31, 'pro'], [38, 'team']]);
  });

  it('(b) with Pro retired after day 3, team takes 10, 17, 24 and nothing follows', () => {
    const shown = simulate(60, fresh(), { after: (s, n) => { if (n === 3) s.retired.pro = true; } });
    expect([...shown.entries()]).toEqual([[3, 'pro'], [10, 'team'], [17, 'team'], [24, 'team']]);
  });

  it('(c) hidden shows nothing on any day', () => {
    expect(simulate(60, fresh({ hidden: true })).size).toBe(0);
  });

  it('(d) two done days show nothing on any day', () => {
    expect(simulate(60, fresh(), { fixedDaysDone: 2 }).size).toBe(0);
  });

  it('(e) ties go to Pro', () => {
    expect(decideDoor(fresh({ daysDone: 9, shows: { pro: 1, team: 1 } }), dayN(20))).toBe('pro');
  });

  it('(f) needs a 7-day gap since the last show', () => {
    expect(decideDoor(fresh({ daysDone: 9, lastShowDay: dayN(3), lastDoor: 'pro', shows: { pro: 1, team: 0 } }), dayN(9))).toBeNull();
    expect(decideDoor(fresh({ daysDone: 9, lastShowDay: dayN(3), lastDoor: 'pro', shows: { pro: 1, team: 0 } }), dayN(10))).toBe('team');
  });

  it('(g) both retired, or both at three shows, shows nothing', () => {
    expect(decideDoor(fresh({ daysDone: 9, retired: { pro: true, team: true } }), dayN(20))).toBeNull();
    expect(decideDoor(fresh({ daysDone: 9, shows: { pro: 3, team: 3 } }), dayN(20))).toBeNull();
  });

  it('(h) the same day continues the show unless that door retired', () => {
    const s = fresh({ daysDone: 3, lastShowDay: dayN(3), lastDoor: 'pro', shows: { pro: 1, team: 0 } });
    expect(decideDoor(s, dayN(3))).toBe('pro');
    expect(decideDoor({ ...s, retired: { pro: true, team: false } }, dayN(3))).toBeNull();
  });

  it('(i) readDoorSchedule reads the kv keys and the done-day count', () => {
    const storage = new FakeStorage();
    expect(readDoorSchedule(storage)).toEqual(fresh());
    storage.sessions.set('2027-01-01', { localDay: '2027-01-01', cardIds: [], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
    storage.setKv('door_day', '2027-01-03');
    storage.setKv('door_current', 'team');
    storage.setKv('door_tapped', '1');
    storage.setKv('door_pro_shows', '2');
    storage.setKv('door_team_shows', '1');
    storage.setKv('door_pro_retired', '1');
    storage.setKv('doors_hidden', '1');
    expect(readDoorSchedule(storage)).toEqual({
      daysDone: 1,
      lastShowDay: '2027-01-03',
      lastDoor: 'team',
      tapped: true,
      shows: { pro: 2, team: 1 },
      retired: { pro: true, team: false },
      hidden: true,
    });
  });
});

describe('reduceDoors (006 FR-005–FR-008)', () => {
  const idle: DoorState = { door: null, phase: 'offer', email: '', error: null, sentTo: null };

  it('(j) walks offer → invite → sent, and hides', () => {
    const offer = reduceDoors(idle, { type: 'show', door: 'pro', phase: 'offer' });
    expect(offer).toEqual({ ...idle, door: 'pro', phase: 'offer' });
    const invite = reduceDoors(offer, { type: 'tapped' });
    expect(invite.phase).toBe('invite');
    expect(reduceDoors(invite, { type: 'tapped' })).toEqual(invite);
    const typed = reduceDoors(invite, { type: 'setEmail', text: 'a@b.example' });
    expect(typed.email).toBe('a@b.example');
    const invalid = reduceDoors(typed, { type: 'invalid' });
    expect(invalid.error).toBe('field.errEmail');
    const sent = reduceDoors(invalid, { type: 'sent', email: 'a@b.example' });
    expect(sent).toEqual({ ...typed, phase: 'sent', sentTo: 'a@b.example', error: null });
    expect(reduceDoors(sent, { type: 'hidden' }).door).toBeNull();
    expect(reduceDoors(idle, { type: 'show', door: 'team', phase: 'invite' })).toEqual({ ...idle, door: 'team', phase: 'invite' });
  });
});
