import type { WeekCell as Cell } from 'core';
import { WeekCell, WeekRow } from '../../components/WeekCell';
import type { KitEntry } from '../types';

const CELLS: Cell[] = ['done', 'freeze', 'missed', 'empty', 'today', 'future', 'none'];

export const kit: KitEntry = {
  name: 'WeekCell',
  states: [
    ...CELLS.map((cell) => ({ label: cell, render: () => <WeekCell cell={cell} /> })),
    {
      label: 'week row, first done day',
      render: () => <WeekRow week={['none', 'none', 'none', 'done', 'future', 'future', 'future']} />,
    },
    {
      label: 'week row, freeze and nothing due',
      render: () => <WeekRow week={['done', 'freeze', 'done', 'empty', 'missed', 'today', 'future']} />,
    },
    {
      label: 'week row, sealing today',
      render: () => <WeekRow week={['done', 'done', 'done', 'done', 'future', 'future', 'future']} sealAt={3} />,
    },
    {
      label: 'week row, sealing today, reduced motion',
      render: () => (
        <div data-reduced-motion>
          <WeekRow week={['done', 'done', 'done', 'done', 'future', 'future', 'future']} sealAt={3} />
        </div>
      ),
    },
  ],
};
