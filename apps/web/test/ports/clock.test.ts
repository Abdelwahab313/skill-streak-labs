import { afterEach, describe, expect, it, vi } from 'vitest';
import { clock } from '../../src/ports/clock';

afterEach(() => vi.restoreAllMocks());

describe('clock (FR-019)', () => {
  it('re-reads Intl on every call', () => {
    let zone = 'Europe/Berlin';
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      () => ({ resolvedOptions: () => ({ timeZone: zone }) }) as unknown as Intl.DateTimeFormat,
    );
    expect(clock.timeZone()).toBe('Europe/Berlin');
    zone = 'Asia/Tokyo';
    expect(clock.timeZone()).toBe('Asia/Tokyo');
  });

  it('reads Date on every call', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-30T06:00:00Z'));
    expect(clock.now().toISOString()).toBe('2026-09-30T06:00:00.000Z');
    vi.setSystemTime(new Date('2026-10-01T06:00:00Z'));
    expect(clock.now().toISOString()).toBe('2026-10-01T06:00:00.000Z');
    vi.useRealTimers();
  });
});
