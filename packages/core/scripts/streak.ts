// Writes api/testdata/streak.json, the one fixture for the TS and Go streak functions (004 SC-001).
// Run: pnpm --filter core exec tsx scripts/streak.ts
//
// Each case is a history of day records relative to TODAY (a Thursday; its week is Mon 12-07 ..
// Sun 12-13) with the expected result written by hand from data-model.md "The streak function".
// The code under test never computes its own expectations.
import { writeFileSync } from 'node:fs';

type Status = 'done' | 'empty';
type Cell = 'done' | 'freeze' | 'missed' | 'empty' | 'today' | 'future' | 'none';

const TODAY = '2026-12-10';
const FUTURE: Cell[] = ['future', 'future', 'future'];

function day(offset: number): string {
  const [y, m, d] = TODAY.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + offset)).toISOString().slice(0, 10);
}

function range(from: number, to: number, status: Status): [number, Status][] {
  const out: [number, Status][] = [];
  for (let o = from; o <= to; o++) out.push([o, status]);
  return out;
}

interface Case {
  name: string;
  records: [number, Status][];
  days: number;
  freezes: number;
  longest: number;
  lastDone: number | null;
  extendedToday: boolean;
  /** Missed days that ended a run of at least one day. */
  restarts?: number;
  /** Mon..Thu (TODAY); Fri..Sun are always future. */
  week: [Cell, Cell, Cell, Cell];
}

const CASES: Case[] = [
  { name: 'empty history', records: [], days: 0, freezes: 1, longest: 0, lastDone: null, extendedToday: false, week: ['none', 'none', 'none', 'today'] },
  { name: 'plain run ending today', records: range(-2, 0, 'done'), days: 3, freezes: 1, longest: 3, lastDone: 0, extendedToday: true, week: ['none', 'done', 'done', 'done'] },
  { name: 'plain run ending yesterday, today not yet done', records: range(-3, -1, 'done'), days: 3, freezes: 1, longest: 3, lastDone: -1, extendedToday: false, week: ['done', 'done', 'done', 'today'] },
  {
    name: 'missed day covered by the starting freeze',
    records: [[-4, 'done'], [-3, 'done'], [-1, 'done'], [0, 'done']],
    days: 4, freezes: 0, longest: 4, lastDone: 0, extendedToday: true, week: ['done', 'freeze', 'done', 'done'],
  },
  {
    name: 'missed day without a freeze restarts',
    records: [[-6, 'done'], [-4, 'done'], ...range(-2, 0, 'done')],
    days: 3, freezes: 0, longest: 3, lastDone: 0, restarts: 1, extendedToday: true, week: ['missed', 'done', 'done', 'done'],
  },
  {
    name: 'two missed days with one freeze',
    records: [[-5, 'done'], [-4, 'done'], [-1, 'done']],
    days: 1, freezes: 0, longest: 2, lastDone: -1, restarts: 1, extendedToday: false, week: ['freeze', 'missed', 'done', 'today'],
  },
  {
    name: 'empty days inside a run are skipped',
    records: [[-3, 'done'], [-2, 'empty'], [-1, 'done'], [0, 'empty']],
    days: 2, freezes: 1, longest: 2, lastDone: -1, extendedToday: false, week: ['done', 'empty', 'done', 'empty'],
  },
  { name: 'a freeze is earned on the 7th session', records: range(-6, 0, 'done'), days: 7, freezes: 2, longest: 7, lastDone: 0, extendedToday: true, week: ['done', 'done', 'done', 'done'] },
  { name: 'freezes cap at 2', records: range(-15, 0, 'done'), days: 16, freezes: 2, longest: 16, lastDone: 0, extendedToday: true, week: ['done', 'done', 'done', 'done'] },
  {
    name: 'a restart, then an earn, then the earned freeze used',
    records: [[-12, 'done'], ...range(-9, -2, 'done')],
    days: 8, freezes: 0, longest: 8, lastDone: -2, restarts: 1, extendedToday: false, week: ['done', 'done', 'freeze', 'today'],
  },
  {
    name: 'a local date skipped by a zone change is a missed day',
    records: [[-3, 'done'], [-1, 'done'], [0, 'done']],
    days: 3, freezes: 0, longest: 3, lastDone: 0, extendedToday: true, week: ['done', 'freeze', 'done', 'done'],
  },
  {
    name: 'a repeated local date counts once, done wins over empty',
    records: [[-1, 'done'], [-1, 'done'], [0, 'empty'], [0, 'done']],
    days: 2, freezes: 1, longest: 2, lastDone: 0, extendedToday: true, week: ['none', 'none', 'done', 'done'],
  },
  {
    name: 'days before the first record are not missed',
    records: [[-1, 'done'], [0, 'done']],
    days: 2, freezes: 1, longest: 2, lastDone: 0, extendedToday: true, week: ['none', 'none', 'done', 'done'],
  },
  {
    name: 'longest outlives a restart',
    records: [...range(-10, -6, 'done'), ...range(-3, 0, 'done')],
    days: 4, freezes: 0, longest: 5, lastDone: 0, restarts: 1, extendedToday: true, week: ['done', 'done', 'done', 'done'],
  },
  { name: 'only empty days', records: range(-2, 0, 'empty'), days: 0, freezes: 1, longest: 0, lastDone: null, extendedToday: false, week: ['none', 'empty', 'empty', 'empty'] },
  {
    name: 'returning after 30 days away',
    records: [...range(-35, -33, 'done'), [0, 'done']],
    days: 1, freezes: 0, longest: 3, lastDone: 0, restarts: 1, extendedToday: true, week: ['missed', 'missed', 'missed', 'done'],
  },
];

const out = CASES.map((c) => ({
  name: c.name,
  today: TODAY,
  records: c.records.map(([o, status]) => ({ day: day(o), status })),
  expected: {
    days: c.days,
    freezes: c.freezes,
    longest: c.longest,
    last_done_day: c.lastDone === null ? null : day(c.lastDone),
    extended_today: c.extendedToday,
    restarts: c.restarts ?? 0,
    week: [...c.week, ...FUTURE],
  },
}));

writeFileSync(new URL('../../../api/testdata/streak.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${out.length} cases`);
