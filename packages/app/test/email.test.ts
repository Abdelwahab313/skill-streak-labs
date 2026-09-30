import { describe, expect, it } from 'vitest';
import { daysBetween, isValidEmail, normalizeEmail } from '../src/flows/email';

describe('normalizeEmail and isValidEmail (006 FR-006)', () => {
  it('trims and lower-cases', () => {
    expect(normalizeEmail(' A@B.Example ')).toBe('a@b.example');
  });

  it.each([
    ['a@b.c', true],
    ['a@b', false],
    ['ab.c', false],
    ['a@@b.c', false],
    ['a@', false],
    [`${'a'.repeat(251)}@b.c`, false],
    [`${'a'.repeat(250)}@b.c`, true],
  ])('%s is valid: %s', (email, valid) => {
    expect(isValidEmail(email)).toBe(valid);
  });
});

describe('daysBetween (research.md section 2)', () => {
  it('counts civil days across DST and the year end, signed', () => {
    expect(daysBetween('2027-03-21', '2027-03-28')).toBe(7);
    expect(daysBetween('2026-12-27', '2027-01-03')).toBe(7);
    expect(daysBetween('2027-03-13', '2027-03-15')).toBe(2);
    expect(daysBetween('2027-01-10', '2027-01-03')).toBe(-7);
  });
});
