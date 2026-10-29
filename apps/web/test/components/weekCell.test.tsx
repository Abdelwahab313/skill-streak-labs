import { cleanup, render, screen } from '@testing-library/react';
import type { WeekCell as Cell } from 'core';
import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../../src/app/copy';
import { WeekCell, WeekRow } from '../../src/components/WeekCell';

afterEach(cleanup);

const CELLS: Cell[] = ['done', 'freeze', 'missed', 'empty', 'today', 'future', 'none'];

describe('WeekCell', () => {
  it.each(CELLS)('names the %s state from streak.cell.*', (cell) => {
    render(<WeekCell cell={cell} testid="c" />);
    const el = screen.getByTestId('c');
    expect(el.getAttribute('role')).toBe('img');
    expect(el.getAttribute('aria-label')).toBe(t(`streak.cell.${cell}`));
    expect(el.dataset.cell).toBe(cell);
  });

  it('draws a tick only on done, a pen stroke on missed and a dot on nothing due', () => {
    for (const cell of CELLS) {
      render(<WeekCell cell={cell} testid={cell} />);
      const marks = screen.getByTestId(cell).querySelectorAll('svg');
      expect(marks.length, cell).toBe(cell === 'done' || cell === 'missed' || cell === 'empty' ? 1 : 0);
    }
  });

  it('carries the seal and tick classes only when sealing', () => {
    render(<WeekCell cell="done" seal testid="s" />);
    render(<WeekCell cell="done" testid="n" />);
    expect(screen.getByTestId('s').className).toContain('anim-seal');
    expect(screen.getByTestId('s').querySelector('svg')!.getAttribute('class')).toContain('anim-tick');
    expect(screen.getByTestId('n').className).not.toContain('anim-seal');
    expect(screen.getByTestId('n').querySelector('svg')!.getAttribute('class')).not.toContain('anim-tick');
  });
});

describe('WeekRow', () => {
  const week: Cell[] = ['none', 'done', 'freeze', 'empty', 'missed', 'today', 'future'];

  it('is a labelled list of seven cells, Monday first, keeping the week-row and week-i test ids', () => {
    render(<WeekRow week={week} />);
    const row = screen.getByTestId('week-row');
    expect(row.tagName).toBe('OL');
    expect(row.getAttribute('aria-label')).toBe(t('streak.week'));
    expect(row.querySelectorAll('li')).toHaveLength(7);
    week.forEach((cell, i) => expect(screen.getByTestId(`week-${i}`).dataset.cell).toBe(cell));
    expect([...row.querySelectorAll('li > span[aria-hidden]')].map((s) => s.textContent).join('')).toBe('MTWTFSS');
  });

  it('seals only the cell at sealAt', () => {
    render(<WeekRow week={['done', 'done', 'done', 'done', 'future', 'future', 'future']} sealAt={3} />);
    const sealed = [0, 1, 2, 3, 4, 5, 6].filter((i) => screen.getByTestId(`week-${i}`).className.includes('anim-seal'));
    expect(sealed).toEqual([3]);
  });
});
