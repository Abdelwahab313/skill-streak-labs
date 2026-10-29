import { Verdict } from '../../components/Verdict';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'Verdict',
  states: [
    { label: 'Right', render: () => <Verdict kind="pass" answer="B" /> },
    { label: 'Not quite', render: () => <Verdict kind="fail" answer="B" /> },
    { label: 'Counted as right', render: () => <Verdict kind="overruled" /> },
    { label: "Coming back sooner · I didn't", render: () => <Verdict kind="selfFail" /> },
    { label: 'reduced motion · Right', render: () => <div data-reduced-motion><Verdict kind="pass" answer="B" /></div> },
  ],
};
