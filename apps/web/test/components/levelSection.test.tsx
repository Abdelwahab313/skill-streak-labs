// 016 AC-18 and AC-19 as drawn: a covered level, one below the goal, and one with card counts only.
import { cleanup, render, screen, within } from '@testing-library/react';
import type { OutlineLesson, OutlineLevel } from 'core';
import { afterEach, describe, expect, it } from 'vitest';
import { LevelSection } from '../../src/components/LevelSection';

afterEach(cleanup);

const lesson = (n: number, title: string | null, covered: number, met: number): OutlineLesson => ({ level: 'L2', lesson: n, title, cards: 12, covered, met });
const level: OutlineLevel = {
  level: 'L2',
  below: false,
  covered: 34,
  met: 9,
  domains: [
    { domain: 'troubleshooting', lessons: [lesson(1, 'Debugging pods', 12, 7), lesson(7, 'Probes & restart policies', 10, 2)] },
    { domain: 'workloads-scheduling', lessons: [lesson(6, 'Scheduling: requests, limits, affinity', 12, 0)] },
  ],
};
const countsOnly = (l: OutlineLevel): OutlineLevel => ({
  ...l,
  covered: 0,
  met: 0,
  domains: l.domains.map((d) => ({ ...d, lessons: d.lessons.map((x) => ({ ...x, covered: 0, met: 0 })) })),
});
const draw = (l: OutlineLevel, last?: boolean) => {
  render(<LevelSection level={l} last={last} />);
  return screen.getByTestId(`level-${l.level}`);
};
const line = (s: HTMLElement) => s.querySelector('.level-line')!;

describe('LevelSection', () => {
  it('covered: code, name, figure and line, then each domain with its lessons in order', () => {
    const s = draw(level);
    expect(within(s).getByText('L2').className).not.toContain('ink-3');
    expect(within(s).getByRole('heading', { level: 2 }).textContent).toBe('Practitioner');
    expect(s.querySelector('.level-figure')!.textContent).toBe('9 of 34 met');
    expect(line(s).childElementCount).toBe(1);
    expect(within(s).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Troubleshooting', 'Workloads scheduling']);
    expect(within(s).getAllByRole('list').map((ul) => within(ul).getAllByRole('listitem').map((li) => li.dataset.testid))).toEqual([
      ['lesson-L2-1', 'lesson-L2-7'],
      ['lesson-L2-6'],
    ]);
  });

  it.each([
    ['L1', 'Foundations'],
    ['L3', 'Professional'],
    ['L4', 'Expert'],
    ['BR', 'Bar-raiser'],
  ] as const)('names %s %s', (code, name) => {
    expect(within(draw({ ...level, level: code })).getByRole('heading', { level: 2 }).textContent).toBe(name);
  });

  it('below the goal: says so in words, code in ink-3, card counts, an empty line slot', () => {
    const s = draw({ ...countsOnly(level), below: true });
    expect(within(s).getByText('L2').className).toContain('ink-3');
    expect(s.querySelector('.level-figure')!.textContent).toBe('Below your goal');
    expect(line(s).childElementCount).toBe(0);
    expect([...s.querySelectorAll('.lesson-figure')].map((f) => f.textContent)).toEqual(['12 cards', '12 cards', '12 cards']);
    expect(s.textContent).not.toMatch(/ met|\d \/ \d/);
  });

  it('nothing covered for another reason: no figure, an empty line slot', () => {
    const s = draw(countsOnly(level));
    expect(s.querySelector('.level-figure')).toBeNull();
    expect(line(s).childElementCount).toBe(0);
    expect(s.textContent).not.toContain('Below your goal');
  });

  it('no outline: no domain heading, rows read their number', () => {
    const s = draw({ ...level, domains: [{ domain: '', lessons: [lesson(1, null, 12, 7)] }] });
    expect(within(s).queryByRole('heading', { level: 3 })).toBeNull();
    expect(within(s).getByText('L2, lesson 1')).toBeTruthy();
  });

  it('last marks only the last lesson row', () => {
    const anchors = () => [...document.querySelectorAll<HTMLElement>('[data-anchor="outline-end"]')].map((e) => e.dataset.testid);
    draw(level, true);
    expect(anchors()).toEqual(['lesson-L2-6']);
    cleanup();
    draw(level);
    expect(anchors()).toEqual([]);
  });
});
