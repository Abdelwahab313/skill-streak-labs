import { Verdict } from '../../components/Verdict';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'Verdict',
  states: [
    { label: 'Right', render: () => <Verdict kind="pass" answer="B" /> },
    { label: 'Not quite', render: () => <Verdict kind="fail" answer="B" /> },
    { label: 'Counted as right', render: () => <Verdict kind="overruled" /> },
    { label: 'Right · earned', render: () => <Verdict kind="pass" answer="B" earned={3} /> },
    { label: 'Not quite · earned', render: () => <Verdict kind="fail" answer="B" earned={1} /> },
    { label: 'Counted as right · earned', render: () => <Verdict kind="overruled" earned={3} /> },
    { label: "Coming back sooner · I didn't", render: () => <Verdict kind="selfFail" /> },
    { label: 'reduced motion · Right', render: () => <div data-reduced-motion><Verdict kind="pass" answer="B" /></div> },
  ],
};
