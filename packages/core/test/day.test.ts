import { describe, expect, it } from 'vitest';
import { endOfLocalDay, localDay, nextLocalMidnight } from '../src/day';

// Expected instants cross-checked with Python zoneinfo on 2026-09-27.
const at = (iso: string) => Date.parse(iso);

describe('localDay', () => {
  it('gives the same instant different days in different zones', () => {
    const instant = new Date('2026-09-27T10:00:00Z');
    expect(localDay(instant, 'Pacific/Kiritimati')).toBe('2026-09-28');
    expect(localDay(instant, 'Europe/Berlin')).toBe('2026-09-27');
    expect(localDay(instant, 'Pacific/Pago_Pago')).toBe('2026-09-26');
  });
});

describe('endOfLocalDay', () => {
  it('ends a 23-hour spring-forward day in Europe/Berlin', () => {
    const end = endOfLocalDay('2026-03-29', 'Europe/Berlin');
    expect(end).toBe(at('2026-03-29T22:00:00Z') - 1);
    expect(end + 1 - at('2026-03-28T23:00:00Z')).toBe(23 * 3_600_000);
  });

  it('ends a 25-hour fall-back day in Europe/Berlin', () => {
    const end = endOfLocalDay('2026-10-25', 'Europe/Berlin');
    expect(end).toBe(at('2026-10-25T23:00:00Z') - 1);
    expect(end + 1 - at('2026-10-24T22:00:00Z')).toBe(25 * 3_600_000);
  });

  it('handles UTC+14 (Pacific/Kiritimati)', () => {
    expect(endOfLocalDay('2026-09-28', 'Pacific/Kiritimati')).toBe(at('2026-09-28T10:00:00Z') - 1);
  });

  it('handles UTC-11 (Pacific/Pago_Pago)', () => {
    expect(endOfLocalDay('2026-09-26', 'Pacific/Pago_Pago')).toBe(at('2026-09-27T11:00:00Z') - 1);
  });

  it('puts the last ms on the day and the next ms on the next day', () => {
    const end = endOfLocalDay('2026-03-29', 'Europe/Berlin');
    expect(localDay(new Date(end), 'Europe/Berlin')).toBe('2026-03-29');
    expect(localDay(new Date(end + 1), 'Europe/Berlin')).toBe('2026-03-30');
  });
});

describe('nextLocalMidnight', () => {
  it('returns the start of the next local day across a DST change', () => {
    expect(nextLocalMidnight(new Date('2026-03-28T12:00:00Z'), 'Europe/Berlin').getTime()).toBe(
      at('2026-03-28T23:00:00Z'),
    );
    expect(nextLocalMidnight(new Date('2026-03-29T12:00:00Z'), 'Europe/Berlin').getTime()).toBe(
      at('2026-03-29T22:00:00Z'),
    );
  });
});
