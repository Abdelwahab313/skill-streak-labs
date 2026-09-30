// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDoors } from '../src/flows/doors';
import { makePorts, type FakePorts } from './fakes';

const DAY3 = '2027-01-03';
const DAY10 = '2027-01-10';

function setup(daysDone = 3, email: string | null = null) {
  const ports = makePorts();
  for (let i = 1; i <= daysDone; i++) {
    const localDay = `2027-01-0${i}`;
    ports.storage.sessions.set(localDay, { localDay, cardIds: [], createdAt: 0, doneAt: 1, timeZone: 'UTC' });
  }
  ports.auth.email = email;
  return { ports, hook: mount(ports, DAY3) };
}

const mount = (ports: FakePorts, day: string) =>
  renderHook(({ day }: { day: string }) => useDoors({ ports, day }), { initialProps: { day } });

const kv = (ports: FakePorts, key: string) => ports.storage.getKv(key);
const flush = () => act(async () => {});

describe('useDoors (006 FR-005–FR-008, SC-002)', () => {
  it('starts the Pro show on the third done day and writes it to kv once', () => {
    const { ports, hook } = setup();
    expect(hook.result.current.door).toBe('pro');
    expect(hook.result.current.phase).toBe('offer');
    expect([kv(ports, 'door_day'), kv(ports, 'door_current'), kv(ports, 'door_pro_shows'), kv(ports, 'door_tapped')]).toEqual([DAY3, 'pro', '1', '0']);
    hook.unmount();
    const again = mount(ports, DAY3);
    expect(again.result.current.door).toBe('pro');
    expect(kv(ports, 'door_pro_shows')).toBe('1');
  });

  it('records one tap across five taps, two remounts and a skin switch (SC-002)', () => {
    const { ports, hook } = setup();
    act(() => {
      for (let i = 0; i < 5; i++) hook.result.current.tap();
    });
    expect(hook.result.current.phase).toBe('invite');
    hook.unmount();
    ports.storage.setKv('skin', 'plain');
    const second = mount(ports, DAY3);
    expect(second.result.current.phase).toBe('invite');
    act(() => second.result.current.tap());
    second.unmount();
    const third = mount(ports, DAY3);
    expect(third.result.current.phase).toBe('invite');
    expect(ports.storage.calls.recordFakeDoorTap).toEqual(['pro']);
  });

  it('sends the invite once, retires the door and ends the show (FR-006, FR-007)', () => {
    const { ports, hook } = setup();
    act(() => hook.result.current.tap());
    act(() => hook.result.current.setEmail(' A@B.Example '));
    act(() => hook.result.current.sendInvite());
    expect(ports.storage.calls.recordInvite).toEqual([['pro', 'a@b.example']]);
    expect(kv(ports, 'door_pro_retired')).toBe('1');
    expect(hook.result.current.phase).toBe('sent');
    expect(hook.result.current.sentTo).toBe('a@b.example');
    act(() => hook.result.current.sendInvite());
    expect(ports.storage.calls.recordInvite).toHaveLength(1);
    hook.unmount();
    expect(mount(ports, DAY3).result.current.door).toBeNull();
  });

  it('refuses an invalid email and ignores an empty one', () => {
    const { ports, hook } = setup();
    act(() => hook.result.current.tap());
    act(() => hook.result.current.sendInvite());
    expect(hook.result.current.error).toBeNull();
    act(() => hook.result.current.setEmail('nope'));
    act(() => hook.result.current.sendInvite());
    expect(hook.result.current.error).toBe('field.errEmail');
    act(() => hook.result.current.setEmail(''));
    act(() => hook.result.current.sendInvite());
    expect(hook.result.current.error).toBe('field.errEmail');
    expect(ports.storage.calls.recordInvite).toEqual([]);
    expect(hook.result.current.phase).toBe('invite');
  });

  it('hide removes the card, sets doors_hidden and records nothing (FR-008)', () => {
    const { ports, hook } = setup();
    act(() => hook.result.current.hide());
    expect(kv(ports, 'doors_hidden')).toBe('1');
    expect(hook.result.current.door).toBeNull();
    expect(ports.storage.calls).toEqual({ recordFakeDoorTap: [], recordInvite: [], recordWorkDomain: [] });
    hook.unmount();
    expect(mount(ports, DAY3).result.current.door).toBeNull();
  });

  it('prefills the account email once after the tap, and keeps what the learner types', async () => {
    const { hook } = setup(3, 'me@x.example');
    await flush();
    expect(hook.result.current.email).toBe('');
    act(() => hook.result.current.tap());
    await flush();
    expect(hook.result.current.email).toBe('me@x.example');
    act(() => hook.result.current.setEmail('other@x.example'));
    hook.rerender({ day: DAY3 });
    await flush();
    expect(hook.result.current.email).toBe('other@x.example');
  });

  it('leaves the field empty when signed out', async () => {
    const { hook } = setup();
    act(() => hook.result.current.tap());
    await flush();
    expect(hook.result.current.email).toBe('');
  });

  it('re-decides when the day changes and starts the team show a week later', () => {
    const { ports, hook } = setup();
    hook.rerender({ day: '2027-01-05' });
    expect(hook.result.current.door).toBeNull();
    hook.rerender({ day: DAY10 });
    expect(hook.result.current.door).toBe('team');
    expect(hook.result.current.phase).toBe('offer');
    expect([kv(ports, 'door_day'), kv(ports, 'door_current'), kv(ports, 'door_team_shows'), kv(ports, 'door_pro_shows')]).toEqual([DAY10, 'team', '1', '1']);
  });
});
