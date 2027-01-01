// @vitest-environment jsdom
// The app view flow: the day's session, the onboarding gate, foreground day changes, sync triggers.
import { act, renderHook } from '@testing-library/react';
import { localDay, type Bundle, type Card } from 'core';
import { describe, expect, it } from 'vitest';
import { useAppView } from '../src/flows/appView';
import { makePorts } from './fakes';

const p = (t: string) => [{ p: [{ t }] }];
const card = (id: string, track: string, q: number): Card => ({
  id, track, level: 'L2', lesson: 1, q, format: 'mcq', input: 'options', stem: p('s'), why: p('w'), options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'A' },
});
const bundle: Bundle = {
  version: 'test.1',
  tracks: ['go', 'rust'],
  cards: [card('go-1', 'go', 1), card('go-2', 'go', 2), card('go-3', 'go', 3), card('rust-1', 'rust', 1)],
};
const ZONE = 'Europe/Berlin';
const T0 = Date.parse('2026-09-27T10:00:00Z');

function setup(tracks: { track: string; goal: 'learn' | 'refresh' | 'polish' }[], content = bundle) {
  const ports = makePorts();
  ports.clock.at = T0;
  ports.clock.zone = ZONE;
  ports.storage.completeOnboarding(tracks);
  ports.storage.events = [];
  const hook = renderHook(() => useAppView({ bundle: content, ports }));
  return { ports, hook };
}

describe('useAppView', () => {
  it('opens on onboarding with no effective track and builds no session (002 gate)', () => {
    const { ports, hook } = setup([]);
    expect(hook.result.current.today).toBeNull();
    expect(ports.storage.events).toEqual([]);
    ports.storage.tracks.push({ track: 'retired', goal: 'learn', position: 0 });
    expect(hook.result.current.effectiveTracks()).toEqual([]);
  });

  it('builds and saves today once from the effective tracks, in the clock zone', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }]);
    const day = localDay(new Date(T0), ZONE);
    expect(hook.result.current.today).toMatchObject({ timeZone: ZONE, session: { localDay: day, cardIds: ['go-1', 'go-2', 'go-3'] } });
    expect(ports.storage.events).toEqual([`saveSession ${day}`]);
    hook.rerender();
    expect(ports.storage.events).toEqual([`saveSession ${day}`]);
  });

  it('drops ids missing from the bundle in playable() and keeps the row', () => {
    const { hook } = setup([{ track: 'go', goal: 'refresh' }]);
    const s = hook.result.current.today!.session;
    expect(hook.result.current.playable({ ...s, cardIds: ['gone', ...s.cardIds] }).cardIds).toEqual(s.cardIds);
  });

  it('notes the zone, syncs on mount, on reachable and on foreground', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }]);
    expect(ports.network.calls).toEqual([`noteTimeZone ${ZONE}`, 'syncNow']);
    act(() => ports.network.fireReachable());
    expect(ports.network.calls.filter((c) => c === 'syncNow')).toHaveLength(2);
    act(() => ports.lifecycle.fireForeground());
    expect(ports.network.calls.filter((c) => c === 'syncNow')).toHaveLength(3);
    expect(hook.result.current.updateRequired).toBe(false);
  });

  it('switches to the new day on foreground past local midnight, leaving yesterday alone (001 US4 AS2)', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }]);
    const day1 = hook.result.current.today!.session.localDay;
    ports.clock.advance(24 * 3600 * 1000);
    act(() => ports.lifecycle.fireForeground());
    const day2 = localDay(new Date(ports.clock.at), ZONE);
    expect(day2).not.toBe(day1);
    expect(hook.result.current.today!.session.localDay).toBe(day2);
    expect(ports.storage.getSession(day1)?.doneAt).toBeNull();
    expect(ports.storage.events).toEqual([`saveSession ${day1}`, `saveSession ${day2}`]);
  });

  it('re-reads the zone on foreground and notes a change', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }]);
    ports.clock.zone = 'Pacific/Auckland';
    act(() => ports.lifecycle.fireForeground());
    expect(ports.network.calls).toContain('noteTimeZone Pacific/Auckland');
    expect(hook.result.current.today!.timeZone).toBe('Pacific/Auckland');
  });

  it('reflects update_required after a sync, and pauses sync while asked', async () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }]);
    ports.network.status = 'update_required';
    await act(async () => hook.result.current.sync());
    expect(hook.result.current.updateRequired).toBe(true);
    const before = ports.network.calls.length;
    act(() => hook.result.current.pauseSync(true));
    act(() => hook.result.current.sync());
    expect(ports.network.calls).toHaveLength(before);
  });

  it('012 T063 with no active track loaded saves nothing; a stored day waits unless it is done or empty', () => {
    const { ports, hook } = setup([{ track: 'go', goal: 'refresh' }], { ...bundle, cards: bundle.cards.filter((c) => c.track !== 'go') });
    const day = localDay(new Date(T0), ZONE);
    expect(hook.result.current.today).toBeNull();
    expect(ports.storage.events).toEqual([]);
    ports.storage.saveSession(day, ['go-1'], ZONE);
    act(() => hook.result.current.reloadToday());
    expect(hook.result.current.today).toBeNull();
    ports.storage.sessions.set(day, { ...ports.storage.sessions.get(day)!, doneAt: T0 });
    act(() => hook.result.current.reloadToday());
    expect(hook.result.current.today!.session.doneAt).toBe(T0);
    ports.storage.sessions.set(day, { ...ports.storage.sessions.get(day)!, doneAt: null, cardIds: [] });
    act(() => hook.result.current.reloadToday());
    expect(hook.result.current.today!.session.cardIds).toEqual([]);
  });

  it('markDone, reloadToday and clear', () => {
    const { ports, hook } = setup([]);
    act(() => hook.result.current.markDone('2026-09-27'));
    expect(hook.result.current.doneDay).toBe('2026-09-27');
    ports.storage.completeOnboarding([{ track: 'rust', goal: 'learn' }]);
    act(() => hook.result.current.reloadToday());
    expect(hook.result.current.doneDay).toBeNull();
    expect(hook.result.current.today!.session.cardIds).toEqual(['rust-1']);
    act(() => hook.result.current.clear());
    expect(hook.result.current.today).toBeNull();
  });
});
