// 014 FR-020, FR-021: the /kit registry collects one entry file per component, each with at least one
// state, and every state renders without throwing in both appearances. T060: every screen state in
// docs/design/states.md has a catalogue entry that renders, reaches its scripted state, and declares
// transitions whose targets exist.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { KIT_MARKER, kitEntries, kitScreens, screenIndex } from '../../src/kit/route';

afterEach(cleanup);

// 014 spec FR-020, part by part: the /kit entry name and the state labels that stand for each named state.
const FR_020: Record<string, string[]> = {
  'Brand mark': ['wordmark', 'glyph only'],
  Button: [
    'primary · rest', 'primary · pressed', 'primary · busy', 'primary · disabled',
    'secondary · rest', 'destructive · rest', 'quiet · rest', 'quiet · pen',
  ],
  BackButton: ['rest'],
  ChoiceCard: ['rest', 'checked'],
  StatusIcon: ['alert', 'offline', 'tabs'],
  Divided: ['rule', 'rule · phone only'],
  Option: [
    'default · letter badge', 'selected before Check', 'the answer', 'picked, not right',
    'your pick and the answer', 'disabled after Check',
  ],
  Verdict: ['Right', 'Not quite', 'Counted as right', 'Right · earned', 'Not quite · earned', 'Counted as right · earned'],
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
  LessonRow: ['figure', 'card count', 'no title', 'long title'],
  LevelSection: ['covered', 'below the goal', 'counts only', 'no outline'],
  ProgressLine: ['empty', 'one met', 'partly met', 'full'],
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

/** `docs/design/states.md`: each `## Screen` and the first cell of its table rows. */
function statesMd(): Map<string, string[]> {
  const md = readFileSync(join(import.meta.dirname, '../../../../docs/design/states.md'), 'utf8');
  const out = new Map<string, string[]>();
  let current: string[] | null = null;
  for (const line of md.split('\n')) {
    const h = /^## (\S.*)$/.exec(line);
    if (h) out.set(h[1]!.trim(), (current = []));
    else if (current && line.startsWith('| ') && !line.startsWith('| State') && !line.startsWith('| ---')) current.push(line.split('|')[1]!.trim());
  }
  return out;
}

const ready = () => document.documentElement.dataset.kitReady;

describe('/kit screen catalogue (T060)', () => {
  const md = statesMd();

  it('names every states.md screen and state, and nothing else', () => {
    const names = kitScreens.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    for (const s of kitScreens) {
      expect(md.has(s.name), `${s.name} is not a states.md section`).toBe(true);
      expect(s.states.map((st) => st.label), s.name).toEqual(md.get(s.name));
    }
    expect([...md.keys()].filter((name) => !names.includes(name))).toEqual([]);
  });

  it('lists every state with its URL in /kit/screen/index.json', () => {
    const index = screenIndex();
    const total = kitScreens.reduce((n, s) => n + s.states.length, 0);
    const paths = index.screens.flatMap((s) => s.states.map((st) => st.path));
    expect(paths).toHaveLength(total);
    expect(new Set(paths).size).toBe(total);
    for (const p of paths) expect(p).toMatch(/^\/kit\/screen\/[^/]+\/[^/]+$/);
  });

  for (const s of kitScreens) {
    for (const st of s.states) {
      it(`${s.name} / ${st.label}: renders, reaches its state, and every transition's targets exist`, async () => {
        render(st.render());
        await waitFor(() => expect(ready()).toBe('true'));
        expect(document.querySelector('[data-anchor="header"]'), 'header anchor').not.toBeNull();
        expect(document.querySelector('[data-layout="column"]'), 'content column').not.toBeNull();
        const user = userEvent.setup();
        for (const tr of st.transitions ?? []) {
          for (const step of tr.steps) {
            if (!('click' in step)) continue;
            const el = await waitFor(() => {
              const found = document.querySelector<HTMLElement>(step.click);
              expect(found, `${tr.name}: ${step.click}`).not.toBeNull();
              return found!;
            });
            await user.click(el);
          }
        }
      });
    }
  }
});

describe('/kit screen states drawn by App', () => {
  it("keep the page's appearance (App reconciles it from kv)", () => {
    const content = kitScreens.find((s) => s.name === 'Content')!;
    for (const appearance of ['dark', 'light']) {
      for (const s of content.states) {
        document.documentElement.dataset.appearance = appearance;
        const { unmount } = render(s.render());
        expect(document.documentElement.dataset.appearance, `${s.label} · ${appearance}`).toBe(appearance);
        unmount();
      }
    }
  });
});
