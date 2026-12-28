import type { OutlineLesson } from 'core';
import { LessonRow } from '../../components/LessonRow';
import type { KitEntry } from '../types';

const lesson: OutlineLesson = { level: 'L2', lesson: 7, title: 'Probes & restart policies', cards: 14, covered: 12, met: 7 };
const row = (over: Partial<OutlineLesson> = {}) => (
  <ul>
    <LessonRow lesson={{ ...lesson, ...over }} />
  </ul>
);

export const kit: KitEntry = {
  name: 'LessonRow',
  states: [
    { label: 'figure', render: () => row() },
    { label: 'card count', render: () => row({ covered: 0, met: 0 }) },
    { label: 'no title', render: () => row({ title: null }) },
    { label: 'long title', render: () => row({ title: 'Scheduling: requests, limits, affinity & topology' }) },
  ],
};
