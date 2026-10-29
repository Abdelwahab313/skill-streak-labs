import { ProgressSegments } from '../../components/ProgressSegments';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'Progress segments',
  states: [1, 3, 12].map((current) => ({
    label: `${current} of 12`,
    render: () => <ProgressSegments current={current} total={12} />,
  })),
};
