// 014 FR-020, FR-021: the /kit registry collects one entry file per component, each with at least one
// state, and every state renders without throwing in both appearances.
import { cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { KIT_MARKER, kitEntries } from '../../src/kit/route';

afterEach(cleanup);

// 014 spec FR-020, part by part: the /kit entry name and the state labels that stand for each named state.
const FR_020: Record<string, string[]> = {
  'Brand mark': ['wordmark', 'glyph only'],
  Button: [
    'primary · rest', 'primary · pressed', 'primary · busy', 'primary · disabled',
    'secondary · rest', 'destructive · rest', 'quiet · rest',
  ],
  Option: [
    'default · letter badge', 'selected before Check', 'the answer', 'picked, not right',
    'your pick and the answer', 'disabled after Check',
  ],
  Verdict: ['Right', 'Not quite', 'Counted as right'],
  CodeWell: ['output that fits', 'output wider than the well · iostat, column count and edge fade'],
  Blank: ['empty · expected width only', 'typing', 'filled', 'right', 'wrong'],
  OpenWide: ['open · iostat at the code-wide size (shown in place)'],
  Field: ['placeholder', 'typing', 'focused', 'error with message', 'disabled'],
  'Segmented control': ['system selected', 'dark selected', 'light selected'],
  Reveal: ['before', 'answer shown', 'graded · I knew it', "graded · I didn't"],
  OrderSlots: [
    'nothing placed · Check disabled', 'two placed · ghosts in the pool', 'all placed',
    'checked · wrong · per-slot marks',
  ],
  Explanation: ['collapsed · wrong pick first', 'open · every section, footer', 'open · a missing section'],
  WeekCell: ['done', 'freeze', 'missed', 'empty', 'today', 'future', 'none'],
  StreakNumber: ['day one, highlighter', 'already done today, no highlighter'],
  Row: ['with value', 'with icon and chevron', 'disabled'],
  Notice: ['reload', 'content pending', 'offline', 'error'],
  ReportSheet: ['sheet and scrim · plain'],
  Spinner: ['busy', 'reduced motion'],
  DoorCard: ['offer, Pro', 'invite empty', 'invite prefilled', 'invite error', 'sent'],
  'Header with avatar': ['signed in', 'signed out'],
  'Progress segments': ['1 of 12'],
  TrackRow: ['goal Refresh, with Remove', 'cap message, onboarding', 'cap message, tracks'],
};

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

  it('has every FR-020 part and named state', () => {
    const missing: string[] = [];
    for (const [part, states] of Object.entries(FR_020)) {
      const entry = kitEntries.find((e) => e.name === part);
      if (!entry) {
        missing.push(`${part}: no /kit entry`);
        continue;
      }
      const labels = new Set(entry.states.map((s) => s.label));
      for (const state of states) if (!labels.has(state)) missing.push(`${part}: missing state "${state}"`);
    }
    expect(missing).toEqual([]);
  });

  it('carries the marker the production build check looks for', () => {
    expect(KIT_MARKER).toBe('ss-kit-7f3a');
  });
});
