// 014 FR-020, FR-021: the /kit registry collects one entry file per component, each with at least one
// state, and every state renders without throwing in both appearances.
import { cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { KIT_MARKER, kitEntries } from '../../src/kit/route';

afterEach(cleanup);

describe('/kit registry', () => {
  it('has at least one entry, each named once with at least one labelled state', () => {
    expect(kitEntries.length).toBeGreaterThanOrEqual(1);
    const names = kitEntries.map((e) => e.name);
    expect(new Set(names).size).toBe(names.length);
    for (const e of kitEntries) {
      expect(e.states.length, e.name).toBeGreaterThanOrEqual(1);
      for (const s of e.states) expect(s.label.trim(), e.name).not.toBe('');
    }
  });

  it('renders every state', () => {
    for (const e of kitEntries) {
      for (const s of e.states) {
        const { unmount } = render(createElement(MemoryRouter, null, s.render()));
        unmount();
      }
    }
  });

  it('carries the marker the production build check looks for', () => {
    expect(KIT_MARKER).toBe('ss-kit-7f3a');
  });
});
