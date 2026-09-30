// The streak as shown (004 FR-002, FR-010, FR-011): computed from local rows at once, replaced by
// the server's streak of record when that value is live and knows at least as late a done day.
import { useEffect, useMemo, useState } from 'react';
import { computeStreak, type Streak } from 'core';
import type { Ports, StoragePort, WireStreak } from '../ports';

export interface ShownStreak extends Streak {
  source: 'device' | 'server';
}

function dayBefore(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! - 1)).toISOString().slice(0, 10);
}

/** The server's streak of record from the last sync or `PUT /v1/me` (`kv.streak_server`), or null. */
export function serverStreak(storage: Pick<StoragePort, 'getKv'>): WireStreak | null {
  const raw = storage.getKv('streak_server');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WireStreak;
  } catch {
    return null;
  }
}

/**
 * A server value is live while its last done day is today or yesterday: nothing can have been
 * missed since it was computed. The week row, the tick and the restart count stay the device's.
 */
export function readStreak(
  storage: Pick<StoragePort, 'dayRecords' | 'getKv'>,
  today: string,
  log?: Ports['log'],
): ShownStreak {
  const device = computeStreak(storage.dayRecords(), today);
  const server = serverStreak(storage);
  const last = server?.last_done_day ?? null;
  const live = last !== null && last >= dayBefore(today) && (device.lastDoneDay === null || last >= device.lastDoneDay);
  if (!server || !live) return { ...device, source: 'device' };
  if (server.days !== device.days) log?.('streak_diff', server.days - device.days);
  return { ...device, days: server.days, freezes: server.freezes, longest: Math.max(server.longest, device.longest), lastDoneDay: last, source: 'server' };
}

export interface StreakFlow {
  streak: ShownStreak;
  /** The uptime tick plays: today's session extended the streak and the tick has not played today. */
  tick: boolean;
  /** Today's session started a new run after one ended. */
  restarted: boolean;
  /** Today's session earned a freeze (004 FR-004, US2 AS3). */
  earned: boolean;
}

export function useStreak({ ports, today }: { ports: Pick<Ports, 'storage' | 'log'>; today: string }): StreakFlow {
  const { storage, log } = ports;
  const streak = useMemo(() => readStreak(storage, today, log), [storage, today, log]);
  const earned = useMemo(() => {
    if (!streak.extendedToday) return false;
    const before = computeStreak(storage.dayRecords().filter((r) => r.day !== today), today);
    return computeStreak(storage.dayRecords(), today).freezes > before.freezes;
  }, [storage, today, streak]);
  const [tick] = useState(() => streak.extendedToday && storage.getKv('streak_ticked') !== today);
  useEffect(() => {
    if (tick) storage.setKv('streak_ticked', today);
  }, [storage, today, tick]);
  return { streak, tick, restarted: streak.extendedToday && streak.days === 1 && streak.restarts > 0, earned };
}
