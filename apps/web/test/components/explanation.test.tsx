// 014 FR-030, FR-031: a wrong pick's "Why not" first; Why clamped to three lines with Full explanation;
// Handle, Deeper and Probe only when open; empty sections never render; the open footer carries
// "Written and checked by people" and Report a problem.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Block, Card } from 'core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { Explanation } from '../../src/components/Explanation';

afterEach(cleanup);

const p = (t: string): Block[] => [{ p: [{ t }] }];
const card: Card = {
  id: 'ae-L2-03-q06', track: 'agentic-engineering', level: 'L2', lesson: 3, q: 6, format: 'predict-output', input: 'options',
  stem: p('stem'), why: p('additionalProperties: false rejects any key not declared.'),
  options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'B' },
  whyNot: [{ ul: [[{ t: 'A) Unknown keys are ignored by default.' }], [{ t: 'C) Only location is required.' }], [{ t: 'D) enum applies to unit.' }]] }],
  handle: p('Closed schemas surface typos.'),
  deeper: p('Try it with additionalProperties: true.'), deeperKind: 'probe',
};
const headings = () => [...document.querySelectorAll('h2')].map((h) => h.textContent);
const toggle = () => screen.getByTestId('explain-toggle');

describe('Explanation (014 FR-030, FR-031)', () => {
  it('collapsed after a wrong pick: "Why not C, your pick" above a clamped Why, nothing else', () => {
    render(<Explanation card={card} pick="C" />);
    expect(headings()).toEqual([t('section.whyNotMine', { option: 'C' }), t('section.why')]);
    expect(screen.getByText('Only location is required.')).toBeTruthy();
    expect(screen.getByTestId('explain-why').hasAttribute('data-clamped')).toBe(true);
    expect(toggle().textContent).toContain(t('action.moreExplain'));
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText(t('card.human'))).toBeNull();
  });

  it('open: full Why, every Why-not with the pick marked, Handle and Probe, then the footer', () => {
    const onSendReport = vi.fn();
    render(<Explanation card={card} pick="C" onSendReport={onSendReport} />);
    fireEvent.click(toggle());
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(toggle().textContent).toContain(t('action.lessExplain'));
    expect(screen.getByTestId('explain-why').hasAttribute('data-clamped')).toBe(false);
    expect(headings()).toEqual([t('section.why'), t('section.whyNot'), t('section.handle'), t('section.probe')]);
    const items = [...document.querySelectorAll('.expl-item')];
    expect(items.map((li) => li.getAttribute('data-letter'))).toEqual(['A', 'C', 'D']);
    expect(items.map((li) => li.hasAttribute('data-pick'))).toEqual([false, true, false]);
    expect(items[1]!.textContent).toContain(t('card.yourPick'));
    expect(screen.getByText(t('card.human'))).toBeTruthy();
    fireEvent.click(screen.getByTestId('report'));
    expect(screen.getByRole('dialog').textContent).toContain(t('report.title'));
  });

  it('a right answer has no "your pick" panel; missing sections and the report button do not render', () => {
    const bare: Card = { ...card, whyNot: undefined, handle: [], deeper: undefined };
    render(<Explanation card={bare} pick="B" defaultOpen />);
    expect(headings()).toEqual([t('section.why')]);
    expect(screen.getByText(t('card.human'))).toBeTruthy();
    expect(screen.queryByTestId('report')).toBeNull();
  });

  it('a non-list whyNot shows whole under "Why not the others" when open', () => {
    const prose: Card = { ...card, whyNot: p('The others misread the schema.') };
    render(<Explanation card={prose} pick="C" defaultOpen />);
    expect(headings()).toContain(t('section.whyNot'));
    expect(screen.getByText('The others misread the schema.')).toBeTruthy();
    expect(headings()).not.toContain(t('section.whyNotMine', { option: 'C' }));
  });
});
