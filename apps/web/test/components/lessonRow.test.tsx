// 016 AC-17 (a lesson row is not a control), AC-18 and AC-19 as drawn on a row.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OutlineLesson } from 'core';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { LessonRow } from '../../src/components/LessonRow';

afterEach(cleanup);

const lesson: OutlineLesson = { level: 'L2', lesson: 7, title: 'Probes & restart policies', cards: 14, covered: 12, met: 7 };
const row = (over: Partial<OutlineLesson> = {}, last?: boolean) => {
  render(
    <ul>
      <LessonRow lesson={{ ...lesson, ...over }} last={last} />
    </ul>,
  );
  return screen.getByTestId('lesson-L2-7');
};
const seen = (el: HTMLElement) => el.querySelector('.lesson-figure [aria-hidden="true"]')?.textContent;
const read = (el: HTMLElement) => el.querySelector('.visually-hidden')?.textContent;

describe('LessonRow', () => {
  it('shows the title and met / covered; readers get the figure in words', () => {
    const r = row();
    expect(r.tagName).toBe('LI');
    expect(r.querySelector('.t-option')!.textContent).toBe('Probes & restart policies');
    expect(seen(r)).toBe('7 / 12');
    expect(read(r)).toBe('7 of 12 met');
  });

  it('nothing met reads 0 / 12', () => {
    expect(seen(row({ met: 0 }))).toBe('0 / 12');
  });

  it.each([
    [14, '14 cards'],
    [1, '1 card'],
  ])('a lesson the goal covers no card of shows its card count: %i', (cards, text) => {
    const r = row({ cards, covered: 0, met: 0 });
    expect(r.querySelector('.lesson-figure')!.textContent).toBe(text);
  });

  it('without a title reads its level and number', () => {
    expect(row({ title: null }).querySelector('.t-option')!.textContent).toBe('L2, lesson 7');
  });

  it('the last row carries the outline-end anchor, any other none', () => {
    expect(row({}, true).dataset.anchor).toBe('outline-end');
    cleanup();
    expect(row().dataset.anchor).toBeUndefined();
  });

  it('AC-17: no link or button; a click, a tap and Enter do nothing', async () => {
    const Path = () => <output>{useLocation().pathname}</output>;
    render(
      <MemoryRouter initialEntries={['/tracks/kubernetes']}>
        <ul>
          <LessonRow lesson={lesson} />
        </ul>
        <Path />
      </MemoryRouter>,
    );
    const r = screen.getByTestId('lesson-L2-7');
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getAllByRole('listitem')).toEqual([r]);
    const before = r.outerHTML;
    const user = userEvent.setup();
    await user.click(r);
    await user.pointer({ keys: '[TouchA]', target: r });
    await user.tab();
    expect(r.contains(document.activeElement)).toBe(false);
    r.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('status').textContent).toBe('/tracks/kubernetes');
    expect(r.outerHTML).toBe(before);
  });
});
