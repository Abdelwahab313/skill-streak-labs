import { describe, expect, it } from 'vitest';
import { REMINDER_DAYS, planReminders, readReminder, saveReminder, type ReminderInput } from '../src/flows/reminder';
import { FakeStorage } from './fakes';

const BERLIN = 'Europe/Berlin';
const base: ReminderInput = {
  on: true,
  minute: 1140,
  permission: 'granted',
  today: '2026-12-10',
  todayDone: false,
  todayEmpty: false,
  now: new Date('2026-12-10T11:00:00Z'), // 12:00 in Berlin (CET)
  timeZone: BERLIN,
};
const iso = (d: Date) => d.toISOString();

describe('planReminders (004 FR-005, FR-006, FR-013)', () => {
  it('schedules today and the next 13 days at the minute in the current zone', () => {
    const p = planReminders(base);
    expect(p.at).toHaveLength(REMINDER_DAYS);
    expect(iso(p.at[0]!)).toBe('2026-12-10T18:00:00.000Z');
    expect(iso(p.at[1]!)).toBe('2026-12-11T18:00:00.000Z');
    expect(iso(p.at[13]!)).toBe('2026-12-23T18:00:00.000Z');
    expect(p.key).toBe('2026-12-10@Europe/Berlin@1140');
  });

  it('leaves today out once it is done, empty, or the time has passed', () => {
    for (const change of [{ todayDone: true }, { todayEmpty: true }, { now: new Date('2026-12-10T18:00:00Z') }]) {
      const p = planReminders({ ...base, ...change });
      expect(p.at).toHaveLength(REMINDER_DAYS - 1);
      expect(iso(p.at[0]!)).toBe('2026-12-11T18:00:00.000Z');
      expect(p.key).toBe('2026-12-11@Europe/Berlin@1140');
    }
  });

  it('schedules nothing when off or without the permission', () => {
    expect(planReminders({ ...base, on: false })).toEqual({ key: 'none', at: [] });
    expect(planReminders({ ...base, permission: 'denied' })).toEqual({ key: 'none', at: [] });
    expect(planReminders({ ...base, permission: 'undetermined' })).toEqual({ key: 'none', at: [] });
  });

  it('keeps the wall-clock time across a DST change', () => {
    const p = planReminders({ ...base, today: '2027-03-27', now: new Date('2027-03-27T08:00:00Z') });
    expect(iso(p.at[0]!)).toBe('2027-03-27T18:00:00.000Z'); // CET
    expect(iso(p.at[1]!)).toBe('2027-03-28T17:00:00.000Z'); // CEST from 02:00
  });

  it('puts a reminder before 04:00 on the next date, still inside its learner day', () => {
    const p = planReminders({ ...base, minute: 60 });
    expect(iso(p.at[0]!)).toBe('2026-12-11T00:00:00.000Z'); // 01:00 CET after 2026-12-10's evening
    expect(iso(p.at[1]!)).toBe('2026-12-12T00:00:00.000Z');
    expect(p.key).toBe('2026-12-10@Europe/Berlin@60');
  });

  it('moves to the same wall-clock time after a zone change', () => {
    const p = planReminders({ ...base, timeZone: 'America/New_York', minute: 450, now: new Date('2026-12-10T11:00:00Z') });
    expect(iso(p.at[0]!)).toBe('2026-12-10T12:30:00.000Z'); // 07:30 EST; it is 06:00 there
    expect(p.key).toBe('2026-12-10@America/New_York@450');
  });
});

describe('reminder setting (004 FR-008, FR-012)', () => {
  it('defaults to on at 19:00 and saves a change as pending for the next sync', () => {
    const s = new FakeStorage();
    expect(readReminder(s)).toEqual({ on: true, minute: 1140 });
    saveReminder(s, { on: false, minute: 450 });
    expect(readReminder(s)).toEqual({ on: false, minute: 450 });
    expect(s.kv.get('reminder_dirty')).toBe('1');
  });
});
