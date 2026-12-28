import type { OutlineLesson, OutlineLevel } from 'core';
import { LevelSection } from '../../components/LevelSection';
import type { KitEntry } from '../types';

const lesson = (n: number, title: string, covered: number, met: number): OutlineLesson => ({ level: 'L2', lesson: n, title, cards: 12, covered, met });
const covered: OutlineLevel = {
  level: 'L2',
  below: false,
  covered: 34,
  met: 9,
  domains: [
    { domain: 'troubleshooting', lessons: [lesson(1, 'Debugging pods', 12, 7), lesson(7, 'Probes & restart policies', 10, 2)] },
    { domain: 'workloads-scheduling', lessons: [lesson(6, 'Scheduling: requests, limits, affinity', 12, 0)] },
  ],
};
const countsOnly: OutlineLevel = {
  ...covered,
  covered: 0,
  met: 0,
  domains: covered.domains.map((d) => ({ ...d, lessons: d.lessons.map((l) => ({ ...l, covered: 0, met: 0 })) })),
};
const noOutline: OutlineLevel = {
  ...covered,
  domains: [{ domain: '', lessons: covered.domains.flatMap((d) => d.lessons).map((l) => ({ ...l, title: null })).sort((a, b) => a.lesson - b.lesson) }],
};

export const kit: KitEntry = {
  name: 'LevelSection',
  states: [
    { label: 'covered', render: () => <LevelSection level={covered} /> },
    { label: 'below the goal', render: () => <LevelSection level={{ ...countsOnly, below: true }} /> },
    { label: 'counts only', render: () => <LevelSection level={countsOnly} /> },
    { label: 'no outline', render: () => <LevelSection level={noOutline} /> },
  ],
};
