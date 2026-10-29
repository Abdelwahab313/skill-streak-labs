import { StreakNumber } from '../../components/StreakNumber';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'StreakNumber',
  states: [
    { label: 'day one, highlighter', render: () => <StreakNumber days={1} /> },
    { label: 'extended, sealing', render: () => <StreakNumber days={3} seal /> },
    { label: 'already done today, no highlighter', render: () => <StreakNumber days={12} highlight={false} /> },
    {
      label: 'sealing, reduced motion',
      render: () => (
        <div data-reduced-motion>
          <StreakNumber days={3} seal />
        </div>
      ),
    },
  ],
};
