// 014 FR-004, FR-005: Appearance is stored in kv (the record) and mirrored in localStorage so
// public/appearance.js can set <html data-appearance> before the first paint.
import { afterEach, describe, expect, it } from 'vitest';
import { makePorts } from '../../../../packages/app/test/fakes';
import { readAppearance, reconcileAppearance, setAppearance } from '../../src/app/appearance';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.appearance;
});

describe('appearance', () => {
  it('defaults to system when kv holds nothing or an unknown value', () => {
    const { storage } = makePorts();
    expect(readAppearance(storage)).toBe('system');
    storage.setKv('appearance', 'sepia');
    expect(readAppearance(storage)).toBe('system');
  });

  it('setAppearance writes kv, localStorage and the attribute', () => {
    const { storage } = makePorts();
    setAppearance(storage, 'light');
    expect(storage.getKv('appearance')).toBe('light');
    expect(localStorage.getItem('ss.appearance')).toBe('light');
    expect(document.documentElement.dataset.appearance).toBe('light');
  });

  it('on reconcile kv wins over localStorage and the attribute', () => {
    const { storage } = makePorts();
    storage.setKv('appearance', 'dark');
    localStorage.setItem('ss.appearance', 'light');
    document.documentElement.dataset.appearance = 'light';
    expect(reconcileAppearance(storage)).toBe('dark');
    expect(localStorage.getItem('ss.appearance')).toBe('dark');
    expect(document.documentElement.dataset.appearance).toBe('dark');
  });

  it('reconcile with an empty kv resets a stale localStorage value to system', () => {
    const { storage } = makePorts();
    localStorage.setItem('ss.appearance', 'dark');
    expect(reconcileAppearance(storage)).toBe('system');
    expect(localStorage.getItem('ss.appearance')).toBe('system');
    expect(document.documentElement.dataset.appearance).toBe('system');
  });
});
