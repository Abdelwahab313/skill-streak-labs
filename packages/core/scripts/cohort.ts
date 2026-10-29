// Writes the deterministic checkpoint-report fixtures (005 T006):
//   api/testdata/cohort-60.json  60 learners, every spec edge case, verdict "passed"
//   api/testdata/cohort-55.json  55 plain candidates, cohort 47, "missed: beta cohort under 50"
// Run: pnpm --filter core exec tsx scripts/cohort.ts
//
// The scenario tables (TABLE_60, TABLE_55) are written by hand: label, zone, day 0, the offsets
// with a daily session done, and whether the learner is a candidate / in the cohort / later.
// `expected.learners` copies day 0, candidate, cohort and later from the table and derives d30,
// w1 and done_days from the offsets. The totals (EXPECTED_60, EXPECTED_55) are hand-written too.
// Before writing, the script re-measures its own rows from both sources the way api/metrics.go
// must, and throws when a per-learner value or a total disagrees with the table, so the code
// under test never computes its expectations.
//
// Every `local_day` is the table's learner day (04:00 to 04:00 local); `done_at` is a clock time
// inside that learner day taken from core `endOfLocalDay` with the learner's zone. The day is never derived from a timestamp.
// Server rows: `received_at` = `done_at` + 60 s unless the scenario says otherwise. PostHog rows:
// `timestamp` = `done_at` + 60 s for `daily_session_done`, the sign-in instant for
// `install_linked`.

import { mkdirSync, writeFileSync } from 'node:fs';
import { DAY_START_HOUR, endOfLocalDay, localDay } from '../src/day';

const LAUNCH = '2027-02-20';
const CHECKPOINT = '2027-04-17'; // launch + 56 (FR-010)
const AS_OF = '2027-04-21'; // launch + 60: after the checkpoint, so the verdict is given
const HOUR = 3_600_000;
const MINUTE = 60_000;
const BERLIN = 'Europe/Berlin';
const NY = 'America/New_York';
const TOKYO = 'Asia/Tokyo';
const LA = 'America/Los_Angeles';
const AKL = 'Pacific/Auckland';
const ZONES = [BERLIN, NY, TOKYO, LA];

type Door = 'pro' | 'team';
type PayerKind = 'fake_door_tap' | 'fake_door_invite' | 'work_domain';

interface Payer {
  kind: PayerKind;
  door: Door | null;
  email: string | null;
  domain: string | null;
  day: number; // offset from day 0; the signal is recorded at 12:00 local
}
interface Link {
  learner: string; // symbolic learner name, resolved to one uuid per file
  day: number; // sign-in instant: offset from day 0 and local hour
  hour: number;
}
interface InstallSpec {
  days: number[]; // offsets this install reports: a PostHog event and, when linked, a daily_session row each
  install_days?: number[]; // offsets that also get an install_day_done row (default: all of `days`)
  links: Link[]; // sign-ins on this install, in any order; the latest by time is the server link
}
interface Scenario {
  label: string;
  zone: string;
  day0: string;
  days: number[]; // offsets from day 0 with a daily session done, over all installs
  candidate: boolean;
  cohort: boolean;
  later: boolean;
  zones?: [number, string][]; // [from offset, zone]: the device zone from that offset on
  hour?: number; // local hour of done_at (default 9)
  hourAt?: Record<number, number>; // per-offset local hour
  lateAt?: number[]; // offsets done at 03:30 local the next morning, still that learner day (DST nights)
  nullZoneAt?: number[]; // offsets stored with time_zone null (pre-003 session)
  skewAt?: number; // offset whose row is received 10 min before done_at (clock skew)
  inconsistentAt?: number; // offset whose done_at is 06:00 on the next local date (the next learner day)
  excludeInstall?: boolean; // cohort_exclusion by the (first) install id
  learner?: string; // symbolic learner name: the learner is signed in
  email?: string; // auth_users row for the learner
  excludeEmail?: boolean; // cohort_exclusion by that email, lower-cased
  installs?: InstallSpec[]; // signed or erased learners; a plain learner has one unlinked install
  erased?: boolean; // the install was erased by an account deletion: PostHog rows only
  payer?: Payer[]; // payer signals from the first install
}
interface Flags {
  clock_skew: string[];
  inconsistent_day: string[];
  possibly_pending: string[];
}
interface PayerFigures {
  pro_taps: number;
  team_taps: number;
  invites: { pro: number; team: number };
  shared_domains: number;
}
interface Totals {
  candidates: number;
  cohort: number;
  later: number;
  d30_active: number; // count over the cohort
  week1: number; // count over the cohort
  verdict: string;
  flags: Flags; // learner labels here; keys in the file
  payer: PayerFigures;
}

interface InstallRow {
  id: string;
  learner_id: string | null;
  erased_at: number | null;
}
interface DoneRow {
  local_day: string;
  done_at: number;
  time_zone: string | null;
  received_at: number;
}
interface InstallDayRow extends DoneRow {
  install_id: string;
}
interface SessionRow extends DoneRow {
  id: string;
  learner_id: string;
  install_id: string;
}
interface PayerRow {
  id: string;
  install_id: string;
  kind: PayerKind;
  door: Door | null;
  email: string | null;
  domain: string | null;
  at: number;
}
interface ExclusionRow {
  kind: 'email' | 'install';
  value: string;
  note: string;
}
interface AuthUser {
  id: string;
  email: string;
}
interface PosthogRow {
  distinct_id: string;
  event: 'daily_session_done' | 'install_linked';
  local_day: string | null;
  done_at: number | null;
  time_zone: string | null;
  learner_id: string | null;
  timestamp: number;
}
interface ExpectedLearner {
  label: string;
  key: string;
  candidate: boolean;
  day0: string | null;
  cohort: boolean;
  later: boolean;
  d30: boolean;
  w1: boolean;
  done_days: string[];
}
interface Fixture {
  generator: string;
  launch: string;
  checkpoint: string;
  as_of: string;
  installs: InstallRow[];
  install_day_done: InstallDayRow[];
  daily_session: SessionRow[];
  payer_signal: PayerRow[];
  cohort_exclusion: ExclusionRow[];
  auth_users: AuthUser[];
  posthog: PosthogRow[];
  expected: {
    candidates: number;
    cohort: number;
    later: number;
    d30_active: number;
    week1: number;
    verdict: string;
    learners: ExpectedLearner[];
    flags: Flags;
    payer: PayerFigures;
  };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
const startOf = (day: string, tz: string) => endOfLocalDay(addDays(day, -1), tz) + 1;
const L = (k: number) => addDays(LAUNCH, k);

// mulberry32, as in scripts/history.ts.
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function uuidFrom(random: () => number): () => string {
  return () => {
    const hex = Array.from({ length: 32 }, () => Math.floor(random() * 16).toString(16));
    hex[12] = '4';
    hex[16] = '89ab'[Math.floor(random() * 4)];
    const h = hex.join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };
}

// ---------------------------------------------------------------------------------------------
// Calendar facts the scenarios rely on, checked with core `localDay` / `endOfLocalDay`.

assert(L(56) === CHECKPOINT, 'checkpoint is launch + 56');
assert(L(60) === AS_OF, 'as_of is launch + 60');
// DST nights: the learner day holding the clock change (the date before it, since the change is
// before 04:00) is 23 h long, and 03:30 the next morning is still that learner day.
for (const [day, zone] of [
  ['2027-03-13', NY],
  ['2027-03-27', BERLIN],
] as const) {
  assert(endOfLocalDay(day, zone) - startOf(day, zone) + 1 === 23 * HOUR, `${day} in ${zone} is not a 23 h day`);
  assert(localDay(new Date(endOfLocalDay(day, zone) - 30 * MINUTE), zone) === day, `03:30 after ${day} in ${zone}`);
}
// Timezone change: 22:00 in Los Angeles on day 29, 13 h in the air, and the device lands on day
// 31 in Auckland. The local date of day 30 never occurs on the device.
const TZ_CHANGE_DAY0 = L(2);
const departure = startOf(addDays(TZ_CHANGE_DAY0, 29), LA) + (22 - DAY_START_HOUR) * HOUR;
assert(localDay(new Date(departure), LA) === addDays(TZ_CHANGE_DAY0, 29), 'departure is on day 29 in LA');
assert(localDay(new Date(departure + 13 * HOUR), AKL) === addDays(TZ_CHANGE_DAY0, 31), 'arrival is on day 31 in Auckland');
assert(addDays(L(9), 12) === '2027-03-13', 'dst_new_york day 12 is the DST night');
assert(addDays(L(18), 17) === '2027-03-27', 'dst_berlin day 17 is the DST night');
assert(addDays(L(26), 30) === CHECKPOINT, 'day 30 of a launch + 26 learner is the checkpoint');

// ---------------------------------------------------------------------------------------------
// Scenario tables.

// Done-day offset patterns for plain learners. Cohort learners always have a day after 30, so
// only the possibly-pending scenario has no record received after the end of its day 30.
const FULL = [0, 1, 2, 3, 4, 5, 6, 7, 10, 14, 20, 25, 30, 31, 33]; // d30 and w1
const W1 = [0, 1, 2, 3, 5, 9, 15, 31]; // w1 only
const D30 = [0, 3, 12, 30, 32]; // d30 only: 2 of days 0-6
const NONE = [0, 2, 17, 31]; // neither
const HALF = [0, 1, 4, 6, 8, 30, 31, 34]; // d30 and w1, with exactly 4 of days 0-6
const THREE = [0, 1, 2, 31]; // neither: 3 of days 0-6

const plain =
  (flags: Pick<Scenario, 'candidate' | 'cohort' | 'later'>) =>
  (label: string, zone: string, k: number, days: number[], extra: Partial<Scenario> = {}): Scenario => ({
    label,
    zone,
    day0: L(k),
    days,
    ...flags,
    ...extra,
  });
const cohortPlain = plain({ candidate: true, cohort: true, later: false }); // day 0 <= launch + 26
const laterPlain = plain({ candidate: true, cohort: false, later: true }); // day 0 in launch + 27 .. launch + 60
const outsider = plain({ candidate: false, cohort: false, later: false }); // pre-launch, excluded, erased

const tap = (door: Door, day: number): Payer => ({ kind: 'fake_door_tap', door, email: null, domain: null, day });
const invite = (door: Door, email: string, day: number): Payer => ({ kind: 'fake_door_invite', door, email, domain: null, day });
const workDomain = (domain: string, day: number): Payer => ({ kind: 'work_domain', door: null, email: null, domain, day });

const TABLE_60: Scenario[] = [
  // 1. Plain unsigned learners: one install, never signed in, key = install id.
  // 40 in the cohort (day 0 from launch to launch + 26), 3 later candidates, 1 pre-launch.
  cohortPlain('p01', BERLIN, 0, FULL, {
    payer: [tap('pro', 1), tap('pro', 2), tap('pro', 5), invite('pro', 'a@x.example', 3)], // 15. taps Pro 3 times: counts once
  }),
  cohortPlain('p02', NY, 0, W1),
  cohortPlain('p03', TOKYO, 1, NONE),
  cohortPlain('p04', LA, 1, D30),
  cohortPlain('p05', BERLIN, 2, FULL, { payer: [tap('team', 4), invite('pro', 'A@X.EXAMPLE', 6)] }), // 15. same invite email, other case
  cohortPlain('p06', NY, 3, THREE),
  cohortPlain('p07', TOKYO, 3, W1),
  cohortPlain('p08', LA, 4, HALF),
  cohortPlain('p09', BERLIN, 5, NONE),
  cohortPlain('p10', NY, 5, FULL, { payer: [tap('team', 7)] }),
  cohortPlain('p11', TOKYO, 6, W1),
  cohortPlain('p12', LA, 7, THREE),
  cohortPlain('p13', BERLIN, 8, D30),
  cohortPlain('p14', NY, 8, W1),
  cohortPlain('p15', TOKYO, 9, FULL, { payer: [workDomain('acme.example', 1), invite('pro', 'b@x.example', 2)] }),
  cohortPlain('p16', LA, 10, NONE),
  cohortPlain('p17', BERLIN, 11, W1),
  cohortPlain('p18', NY, 12, HALF),
  cohortPlain('p19', TOKYO, 12, THREE),
  cohortPlain('p20', LA, 13, W1),
  cohortPlain('p21', BERLIN, 14, NONE),
  cohortPlain('p22', NY, 15, FULL, { payer: [workDomain('Acme.Example', 3), invite('team', 'c@x.example', 4)] }), // 15. mixed-case domain
  cohortPlain('p23', TOKYO, 15, D30),
  cohortPlain('p24', LA, 16, W1),
  cohortPlain('p25', BERLIN, 17, THREE),
  cohortPlain('p26', NY, 18, W1),
  cohortPlain('p27', TOKYO, 19, NONE),
  // 15. acme.example first, other.example later: the latest value counts, listed out of order on purpose.
  cohortPlain('p28', LA, 20, FULL, { payer: [workDomain('other.example', 9), workDomain('acme.example', 2)] }),
  cohortPlain('p29', BERLIN, 21, W1),
  cohortPlain('p30', NY, 21, THREE),
  cohortPlain('p31', TOKYO, 22, HALF),
  cohortPlain('p32', LA, 23, NONE),
  cohortPlain('p33', BERLIN, 23, W1),
  cohortPlain('p34', NY, 24, D30),
  cohortPlain('p35', TOKYO, 25, W1),
  cohortPlain('p36', LA, 25, THREE),
  cohortPlain('p37', BERLIN, 26, FULL),
  cohortPlain('p38', NY, 26, NONE),
  cohortPlain('p39', TOKYO, 10, W1),
  cohortPlain('p40', LA, 14, FULL),
  // Later candidates: day 30 after the checkpoint, reported separately. later_1's payer signals do not count.
  laterPlain('later_1', BERLIN, 28, [0, 1, 2, 3, 4, 30, 31], { payer: [tap('pro', 1), workDomain('acme.example', 2)] }),
  laterPlain('later_2', NY, 34, [0, 1, 5, 12]),
  laterPlain('later_3', TOKYO, 40, [0, 2, 3, 4, 6, 15]),
  // Day 0 before launch: not a candidate.
  outsider('pre_launch', LA, -3, [0, 1, 2, 3, 4, 30, 31]),

  // 2. Sign-in after 4 days: install-only rows for days 0-3, daily_session rows for every day,
  // install_linked during day 4.
  {
    label: 'signin_after_4_days',
    zone: BERLIN,
    day0: L(3),
    days: [0, 1, 2, 3, 4, 5, 6, 8, 30, 31, 32],
    candidate: true,
    cohort: true,
    later: false,
    learner: 'L1',
    installs: [{ days: [0, 1, 2, 3, 4, 5, 6, 8, 30, 31, 32], install_days: [0, 1, 2, 3], links: [{ learner: 'L1', day: 4, hour: 8 }] }],
  },
  // 3. Two devices signed in to one learner; day 10 done on both, counts once.
  {
    label: 'two_devices',
    zone: NY,
    day0: L(8),
    days: [0, 1, 2, 3, 4, 6, 10, 30, 31, 33],
    candidate: true,
    cohort: true,
    later: false,
    learner: 'L2',
    installs: [
      { days: [0, 1, 2, 3, 4, 6, 10, 30, 31], links: [{ learner: 'L2', day: 0, hour: 8 }] },
      { days: [10, 33], links: [{ learner: 'L2', day: 10, hour: 8 }] },
    ],
  },
  // 4. Unsigned reinstall: two unlinked installs are two learners with their own day 0.
  cohortPlain('reinstall_old', TOKYO, 1, [0, 1, 2, 3, 5, 30, 31]),
  cohortPlain('reinstall_new', TOKYO, 20, [0, 1, 2, 3, 4, 5, 6, 31, 32]),
  // 5. DST nights done at 03:30 the next morning: day 12 is 2027-03-13, day 17 is 2027-03-27.
  cohortPlain('dst_new_york', NY, 9, [0, 1, 2, 3, 4, 12, 30, 31], { lateAt: [12] }),
  cohortPlain('dst_berlin', BERLIN, 18, [0, 1, 2, 3, 17, 30, 31, 32], { lateAt: [17] }),
  // 6. Timezone change on day 29: LA until the 22:00 departure, Auckland from day 31. No day 30.
  cohortPlain('tz_change_day29', LA, 2, [0, 1, 2, 3, 4, 5, 6, 10, 20, 29, 31, 32, 33, 34], { zones: [[31, AKL]], hourAt: { 29: 22 } }),
  // 7. Day 30 exactly on the checkpoint: in the cohort, D30 active.
  cohortPlain('day30_on_checkpoint', BERLIN, 26, [0, 1, 2, 3, 4, 5, 6, 30, 31, 33]),
  // 8. Erased install: server rows deleted (FR-025), PostHog rows still present, learner_id null.
  {
    label: 'erased',
    zone: NY,
    day0: L(6),
    days: [0, 1, 2, 5, 30, 31],
    candidate: false,
    cohort: false,
    later: false,
    erased: true,
    installs: [{ days: [0, 1, 2, 5, 30, 31], links: [{ learner: 'LE', day: 0, hour: 8 }] }],
  },
  // 9. Excluded by install id (unsigned; its payer signals do not count) and by email (signed,
  // auth_users holds the email in mixed case, the exclusion is lower-cased).
  outsider('excluded_by_install', TOKYO, 5, [0, 1, 2, 3, 30, 31], {
    excludeInstall: true,
    payer: [tap('pro', 2), workDomain('acme.example', 3)],
  }),
  {
    label: 'excluded_by_email',
    zone: BERLIN,
    day0: L(7),
    days: [0, 1, 2, 3, 4, 30, 31],
    candidate: false,
    cohort: false,
    later: false,
    learner: 'L3',
    email: 'Founder@Example.com',
    excludeEmail: true,
    installs: [{ days: [0, 1, 2, 3, 4, 30, 31], links: [{ learner: 'L3', day: 0, hour: 8 }] }],
  },
  // 10. Pre-003 session: day 0 stored with a null zone, still counts.
  cohortPlain('null_zone_day0', BERLIN, 11, [0, 1, 2, 3, 4, 30, 31], { nullZoneAt: [0] }),
  // 11. Clock skew: day 7 received 10 min before its done_at.
  cohortPlain('clock_skew', NY, 13, [0, 1, 2, 3, 7, 30, 31], { skewAt: 7 }),
  // 12. Inconsistent day: day 12's done_at is 06:00 on day 13's date; it still counts as day 12.
  cohortPlain('inconsistent_day', TOKYO, 15, [0, 1, 2, 3, 4, 12, 30, 31], { inconsistentAt: 12 }),
  // 13. Possibly pending: day 30 at 20:00 local was the last record, nothing received after
  // the end of day 30.
  cohortPlain('possibly_pending', LA, 17, [0, 1, 2, 3, 4, 5, 6, 30], { hour: 20 }),
  // 14. Account switch on one install: LA signed in first, LB later; every row is LB's.
  {
    label: 'account_switch',
    zone: BERLIN,
    day0: L(19),
    days: [0, 1, 2, 3, 4, 5, 30, 31, 32],
    candidate: true,
    cohort: true,
    later: false,
    learner: 'LB',
    installs: [
      {
        days: [0, 1, 2, 3, 4, 5, 30, 31, 32],
        links: [
          { learner: 'LA', day: 0, hour: 8 },
          { learner: 'LB', day: 2, hour: 20 },
        ],
      },
    ],
  },
];

// Hand-written totals for cohort-60 (flags name learner labels).
// candidates: 60 - erased - 2 excluded - pre_launch. cohort: 40 plain + 13 special. later: 3.
// d30 over the cohort: plain FULL 8 + D30 4 + HALF 3 = 15; special all but reinstall_new and
// tz_change_day29 = 11. w1 over the cohort: plain FULL 8 + HALF 3 + W1 12 = 23; special 13.
const EXPECTED_60: Totals = {
  candidates: 56,
  cohort: 53,
  later: 3,
  d30_active: 26,
  week1: 36,
  verdict: 'passed',
  flags: { clock_skew: ['clock_skew'], inconsistent_day: ['inconsistent_day'], possibly_pending: ['possibly_pending'] },
  payer: { pro_taps: 1, team_taps: 2, invites: { pro: 2, team: 1 }, shared_domains: 1 },
};

// 55 plain unsigned candidates: 47 in the cohort (day 0 <= launch + 26), 8 later.
const TABLE_55: Scenario[] = [
  ...(
    [
      [0, FULL], [0, W1], [1, NONE], [1, D30], [2, FULL], [2, W1], [3, NONE], [3, D30], [4, FULL], [4, W1],
      [5, NONE], [5, D30], [6, FULL], [6, W1], [7, NONE], [7, D30], [8, FULL], [8, W1], [9, NONE], [9, D30],
      [10, FULL], [10, W1], [11, NONE], [11, D30], [12, FULL], [12, W1], [13, NONE], [13, D30], [14, FULL], [14, W1],
      [15, NONE], [15, D30], [16, FULL], [16, W1], [17, NONE], [17, D30], [18, FULL], [18, W1], [19, NONE], [19, D30],
      [20, FULL], [20, W1], [21, NONE], [21, D30], [22, FULL], [23, W1], [26, NONE],
    ] as [number, number[]][]
  ).map(([k, days], i) => cohortPlain(`c${String(i + 1).padStart(2, '0')}`, ZONES[i % 4], k, days)),
  laterPlain('l01', BERLIN, 27, [0, 1, 2, 3, 4, 30, 31]),
  laterPlain('l02', NY, 30, [0, 1, 2, 5, 30]),
  laterPlain('l03', TOKYO, 34, [0, 1, 2, 3, 10]),
  laterPlain('l04', LA, 38, [0, 3, 6, 20]),
  laterPlain('l05', BERLIN, 42, [0, 1, 2, 3, 4, 5, 6, 15]),
  laterPlain('l06', NY, 46, [0, 1, 2, 3, 14]),
  laterPlain('l07', TOKYO, 50, [0, 2, 4, 6, 8]),
  laterPlain('l08', LA, 56, [0, 1, 2, 3, 4]),
];

// Hand-written totals for cohort-55: the 47 cycle FULL, W1, NONE, D30 (12, 12, 12, 11).
// d30 = FULL 12 + D30 11 = 23; w1 = FULL 12 + W1 12 = 24. The kill limit is missed on size alone.
const EXPECTED_55: Totals = {
  candidates: 55,
  cohort: 47,
  later: 8,
  d30_active: 23,
  week1: 24,
  verdict: 'missed: beta cohort under 50',
  flags: { clock_skew: [], inconsistent_day: [], possibly_pending: [] },
  payer: { pro_taps: 0, team_taps: 0, invites: { pro: 0, team: 0 }, shared_domains: 0 },
};

// ---------------------------------------------------------------------------------------------
// Row generation.

function build(table: Scenario[], totals: Totals, seed: number): Fixture {
  const random = prng(seed);
  const uuid = uuidFrom(random);
  const learnerIds = new Map<string, string>();
  const learnerId = (name: string) => {
    let id = learnerIds.get(name);
    if (!id) {
      id = uuid();
      learnerIds.set(name, id);
    }
    return id;
  };

  const installs: InstallRow[] = [];
  const installDayDone: InstallDayRow[] = [];
  const dailySession: SessionRow[] = [];
  const payerSignal: PayerRow[] = [];
  const cohortExclusion: ExclusionRow[] = [];
  const authUsers: AuthUser[] = [];
  const posthog: PosthogRow[] = [];
  const learners: ExpectedLearner[] = [];

  const zoneAt = (s: Scenario, offset: number) => {
    let zone = s.zone;
    for (const [from, z] of s.zones ?? []) if (offset >= from) zone = z;
    return zone;
  };
  const at = (s: Scenario, offset: number, hour: number) =>
    startOf(addDays(s.day0, offset), zoneAt(s, offset)) + (hour - DAY_START_HOUR) * HOUR;

  function doneRow(s: Scenario, offset: number): DoneRow {
    const day = addDays(s.day0, offset);
    const zone = zoneAt(s, offset);
    let doneAt: number;
    if (s.lateAt?.includes(offset)) doneAt = endOfLocalDay(day, zone) - 30 * MINUTE;
    else if (s.inconsistentAt === offset) doneAt = startOf(addDays(day, 1), zone) + 2 * HOUR;
    else doneAt = startOf(day, zone) + ((s.hourAt?.[offset] ?? s.hour ?? 9) - DAY_START_HOUR) * HOUR + Math.floor(random() * 45 * MINUTE);
    const actual = localDay(new Date(doneAt), zone);
    const wanted = s.inconsistentAt === offset ? addDays(day, 1) : day;
    assert(actual === wanted, `${s.label} day ${offset}: ${new Date(doneAt).toISOString()} is ${actual} in ${zone}, not ${wanted}`);
    assert(day <= AS_OF, `${s.label} day ${offset} (${day}) is after as_of`);
    return {
      local_day: day,
      done_at: doneAt,
      time_zone: s.nullZoneAt?.includes(offset) ? null : zone,
      received_at: s.skewAt === offset ? doneAt - 10 * MINUTE : doneAt + MINUTE,
    };
  }

  for (const s of table) {
    const specs: InstallSpec[] = s.installs ?? [{ days: s.days, links: [] }];
    const union = [...new Set(specs.flatMap((i) => i.days))].sort((a, b) => a - b);
    assert(JSON.stringify(union) === JSON.stringify([...s.days].sort((a, b) => a - b)), `${s.label}: installs' days differ from days`);
    const linked = s.learner ? learnerId(s.learner) : null;
    let key = '';

    specs.forEach((spec, i) => {
      const id = uuid();
      const links = spec.links.map((l) => ({ learner_id: learnerId(l.learner), timestamp: at(s, l.day, l.hour) }));
      const last = links.length ? links.reduce((a, b) => (b.timestamp > a.timestamp ? b : a)) : null;
      if (s.erased) assert(!linked, `${s.label}: an erased install has no learner`);
      else if (linked) assert(last?.learner_id === linked, `${s.label}: the latest link on install ${i} must be ${s.learner}`);
      else assert(!last, `${s.label}: an unsigned learner has no links`);
      installs.push({
        id,
        learner_id: s.erased ? null : (last?.learner_id ?? null),
        erased_at: s.erased ? at(s, Math.max(...s.days) + 2, 10) : null,
      });
      if (i === 0) key = linked ?? id;
      for (const l of links) {
        posthog.push({ distinct_id: id, event: 'install_linked', local_day: null, done_at: null, time_zone: null, learner_id: l.learner_id, timestamp: l.timestamp });
      }
      const installDays = spec.install_days ?? spec.days;
      for (const offset of spec.days) {
        const r = doneRow(s, offset);
        if (!s.erased) {
          if (installDays.includes(offset)) installDayDone.push({ install_id: id, ...r });
          if (linked) dailySession.push({ id: uuid(), learner_id: linked, install_id: id, ...r });
        }
        posthog.push({ distinct_id: id, event: 'daily_session_done', local_day: r.local_day, done_at: r.done_at, time_zone: r.time_zone, learner_id: null, timestamp: r.done_at + MINUTE });
      }
      if (i === 0) {
        for (const p of s.payer ?? []) payerSignal.push({ id: uuid(), install_id: id, kind: p.kind, door: p.door, email: p.email, domain: p.domain, at: at(s, p.day, 12) });
        if (s.excludeInstall) cohortExclusion.push({ kind: 'install', value: id, note: s.label });
      }
    });
    if (s.email) {
      assert(linked, `${s.label}: an email needs a learner`);
      authUsers.push({ id: linked, email: s.email });
      if (s.excludeEmail) cohortExclusion.push({ kind: 'email', value: s.email.toLowerCase(), note: s.label });
    }
    learners.push({
      label: s.label,
      key,
      candidate: s.candidate,
      day0: s.erased ? null : s.day0,
      cohort: s.cohort,
      later: s.later,
      d30: !s.erased && s.days.includes(30),
      w1: !s.erased && s.days.filter((d) => d >= 0 && d <= 6).length >= 4,
      done_days: s.erased ? [] : s.days.map((d) => addDays(s.day0, d)).sort(),
    });
  }
  posthog.sort((a, b) => a.timestamp - b.timestamp || a.distinct_id.localeCompare(b.distinct_id) || a.event.localeCompare(b.event));

  const keyByLabel = new Map(learners.map((l) => [l.label, l.key]));
  const keysOf = (labels: string[]) =>
    labels
      .map((label) => {
        const key = keyByLabel.get(label);
        assert(key, `flag names unknown label ${label}`);
        return key;
      })
      .sort();

  const fixture: Fixture = {
    generator: 'packages/core/scripts/cohort.ts',
    launch: LAUNCH,
    checkpoint: CHECKPOINT,
    as_of: AS_OF,
    installs,
    install_day_done: installDayDone,
    daily_session: dailySession,
    payer_signal: payerSignal,
    cohort_exclusion: cohortExclusion,
    auth_users: authUsers,
    posthog,
    expected: {
      candidates: totals.candidates,
      cohort: totals.cohort,
      later: totals.later,
      d30_active: totals.d30_active,
      week1: totals.week1,
      verdict: totals.verdict,
      learners,
      flags: {
        clock_skew: keysOf(totals.flags.clock_skew),
        inconsistent_day: keysOf(totals.flags.inconsistent_day),
        possibly_pending: keysOf(totals.flags.possibly_pending),
      },
      payer: totals.payer,
    },
  };
  check(fixture);
  return fixture;
}

// ---------------------------------------------------------------------------------------------
// Self-check: measure the emitted rows from each source by the spec's rules (FR-005 to FR-011,
// FR-015, FR-023) and throw when the result differs from the hand-written table or totals.

interface Row {
  key: string;
  local_day: string;
  done_at: number;
  time_zone: string | null;
  received_at: number | null; // null for PostHog rows
}

function check(f: Fixture) {
  const erased = new Set(f.installs.filter((i) => i.erased_at !== null).map((i) => i.id));
  const keyOf = new Map(f.installs.map((i) => [i.id, i.learner_id ?? i.id]));
  const server: Row[] = [];
  for (const r of f.install_day_done) if (!erased.has(r.install_id)) server.push({ key: keyOf.get(r.install_id)!, ...r });
  for (const r of f.daily_session) if (!erased.has(r.install_id)) server.push({ key: r.learner_id, ...r });
  const latestLink = new Map<string, PosthogRow>();
  for (const e of f.posthog) {
    if (e.event !== 'install_linked' || erased.has(e.distinct_id)) continue;
    const cur = latestLink.get(e.distinct_id);
    if (!cur || e.timestamp > cur.timestamp) latestLink.set(e.distinct_id, e);
  }
  const hog: Row[] = [];
  for (const e of f.posthog) {
    if (e.event !== 'daily_session_done' || erased.has(e.distinct_id)) continue;
    hog.push({ key: latestLink.get(e.distinct_id)?.learner_id ?? e.distinct_id, local_day: e.local_day!, done_at: e.done_at!, time_zone: e.time_zone, received_at: null });
  }

  const excluded = new Set<string>();
  for (const x of f.cohort_exclusion) {
    if (x.kind === 'install') {
      const key = keyOf.get(x.value);
      assert(key, `exclusion names unknown install ${x.value}`);
      excluded.add(key);
    } else {
      const user = f.auth_users.find((u) => u.email.toLowerCase() === x.value);
      assert(user, `exclusion names unknown email ${x.value}`);
      excluded.add(user.id);
    }
  }

  const expectedKeys = new Set(f.expected.learners.map((l) => l.key));
  assert(expectedKeys.size === f.expected.learners.length, 'learner keys are not unique');
  const same = (source: string, label: string, field: string, measured: unknown, table: unknown) =>
    assert(JSON.stringify(measured) === JSON.stringify(table), `${source}: ${label} ${field}: measured ${JSON.stringify(measured)}, table ${JSON.stringify(table)}`);

  function measure(rows: Row[], source: string) {
    const days = new Map<string, Set<string>>();
    for (const r of rows) {
      let set = days.get(r.key);
      if (!set) days.set(r.key, (set = new Set()));
      set.add(r.local_day);
    }
    for (const key of days.keys()) assert(expectedKeys.has(key), `${source}: learner key ${key} is not in the table`);
    for (const l of f.expected.learners) {
      const set = days.get(l.key);
      if (!set) {
        assert(l.day0 === null && l.done_days.length === 0 && !l.candidate, `${source}: ${l.label} has no rows`);
        continue;
      }
      const done = [...set].sort();
      const day0 = done[0];
      const candidate = day0 >= f.launch && !excluded.has(l.key);
      const cohort = candidate && addDays(day0, 30) <= f.checkpoint;
      same(source, l.label, 'done_days', done, l.done_days);
      same(source, l.label, 'day0', day0, l.day0);
      same(source, l.label, 'candidate', candidate, l.candidate);
      same(source, l.label, 'cohort', cohort, l.cohort);
      same(source, l.label, 'later', candidate && !cohort, l.later);
      same(source, l.label, 'd30', set.has(addDays(day0, 30)), l.d30);
      same(source, l.label, 'w1', [0, 1, 2, 3, 4, 5, 6].filter((n) => set.has(addDays(day0, n))).length >= 4, l.w1);
    }
  }
  measure(server, 'server');
  measure(hog, 'posthog');

  const ls = f.expected.learners;
  const cohort = ls.filter((l) => l.cohort);
  const d30 = cohort.filter((l) => l.d30).length;
  const w1 = cohort.filter((l) => l.w1).length;
  const reasons: string[] = [];
  if (d30 < cohort.length * 0.1) reasons.push('D30 active below 10%');
  if (w1 < cohort.length * 0.4) reasons.push('week-1 completion below 40%');
  if (cohort.length < 50) reasons.push('beta cohort under 50');
  assert(f.as_of > f.checkpoint, 'as_of must be after the checkpoint for a verdict');
  const totals = {
    candidates: ls.filter((l) => l.candidate).length,
    cohort: cohort.length,
    later: ls.filter((l) => l.later).length,
    d30_active: d30,
    week1: w1,
    verdict: reasons.length ? `missed: ${reasons.join(', ')}` : 'passed',
  };
  for (const [k, v] of Object.entries(totals)) same('totals', k, '', v, f.expected[k as keyof typeof totals]);

  // Flags (FR-015), server rows only.
  const byKey = new Map<string, Row[]>();
  for (const r of server) byKey.set(r.key, [...(byKey.get(r.key) ?? []), r]);
  const clockSkew = [...byKey].filter(([, rows]) => rows.some((r) => r.done_at > r.received_at! + 5 * MINUTE)).map(([k]) => k);
  const inconsistent = [...byKey]
    .filter(([, rows]) => rows.some((r) => r.time_zone !== null && localDay(new Date(r.done_at), r.time_zone) !== r.local_day))
    .map(([k]) => k);
  const pending = cohort
    .filter((l) => {
      const rows = byKey.get(l.key)!;
      const latestZoned = rows.filter((r) => r.time_zone !== null).reduce<Row | null>((a, r) => (!a || r.done_at > a.done_at ? r : a), null);
      const end = endOfLocalDay(addDays(l.day0!, 30), latestZoned?.time_zone ?? 'UTC');
      return !rows.some((r) => r.received_at! > end);
    })
    .map((l) => l.key);
  same('flags', 'clock_skew', '', clockSkew.sort(), f.expected.flags.clock_skew);
  same('flags', 'inconsistent_day', '', inconsistent.sort(), f.expected.flags.inconsistent_day);
  same('flags', 'possibly_pending', '', pending.sort(), f.expected.flags.possibly_pending);

  // Payer figures (FR-023) over the cohort keys, values lower-cased as the server stores them.
  const cohortKeys = new Set(cohort.map((l) => l.key));
  const taps = { pro: new Set<string>(), team: new Set<string>() };
  const invites = { pro: new Set<string>(), team: new Set<string>() };
  const latestDomain = new Map<string, PayerRow>();
  for (const p of f.payer_signal) {
    const key = keyOf.get(p.install_id)!;
    if (!cohortKeys.has(key)) continue;
    if (p.kind === 'fake_door_tap') taps[p.door!].add(key);
    if (p.kind === 'fake_door_invite') invites[p.door!].add(p.email!.toLowerCase());
    if (p.kind === 'work_domain') {
      const cur = latestDomain.get(key);
      if (!cur || p.at > cur.at) latestDomain.set(key, p);
    }
  }
  const holders = new Map<string, number>();
  for (const p of latestDomain.values()) holders.set(p.domain!.toLowerCase(), (holders.get(p.domain!.toLowerCase()) ?? 0) + 1);
  const payer: PayerFigures = {
    pro_taps: taps.pro.size,
    team_taps: taps.team.size,
    invites: { pro: invites.pro.size, team: invites.team.size },
    shared_domains: [...holders.values()].filter((n) => n >= 2).length,
  };
  same('payer', 'figures', '', payer, f.expected.payer);
}

// ---------------------------------------------------------------------------------------------

function write(name: string, fixture: Fixture) {
  const out = new URL(`../../../api/testdata/${name}`, import.meta.url);
  mkdirSync(new URL('.', out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(fixture, null, 1)}\n`);
  const e = fixture.expected;
  console.log(
    `${name}: ${e.learners.length} learners, ${e.candidates} candidates, cohort ${e.cohort}, later ${e.later}, ` +
      `d30 ${e.d30_active}, w1 ${e.week1}, "${e.verdict}", ${fixture.install_day_done.length + fixture.daily_session.length} server rows, ` +
      `${fixture.posthog.length} PostHog rows -> ${out.pathname}`,
  );
}

// 012 T024's web installs, appended after the self-check because it measures scenario rows only:
// w1 and w2 are anonymous web installs with one done day on launch + 2 (both sources), w3 is a
// web install linked to an existing cohort learner with no rows. Values are hand-written.
function addWebInstalls(f: Fixture): void {
  const W = (n: number) => `0a0000e0-0000-4000-8000-00000000000${n}`;
  const day = L(2);
  const doneAt = Date.parse('2027-02-22T10:00:00Z'); // 11:00 Europe/Berlin
  const linked = '96c52c8e-2f8e-45b1-8981-84c77dbea60c';
  assert(day === '2027-02-22' && localDay(new Date(doneAt), BERLIN) === day, 'web rows are on launch + 2 in Berlin');
  assert(f.installs.some((i) => i.learner_id === linked), 'w3 links an existing learner');
  const installs = f.installs as (InstallRow & { platform?: string })[];
  installs.push(
    { id: W(1), learner_id: null, erased_at: null, platform: 'web' },
    { id: W(2), learner_id: null, erased_at: null, platform: 'web' },
    { id: W(3), learner_id: linked, erased_at: null, platform: 'web' },
  );
  for (const n of [1, 2]) {
    f.install_day_done.push({ install_id: W(n), local_day: day, done_at: doneAt, time_zone: BERLIN, received_at: Date.parse('2027-03-30T10:00:00Z') });
  }
  for (const n of [1, 2]) {
    f.posthog.push({ distinct_id: W(n), event: 'daily_session_done', local_day: day, done_at: doneAt, time_zone: BERLIN, learner_id: null, timestamp: doneAt + 60_000 } as PosthogRow);
  }
  f.expected.candidates += 2;
  f.expected.cohort += 2;
  for (const n of [1, 2]) {
    f.expected.learners.push({ label: `web_anonymous_${n}`, key: W(n), candidate: true, day0: day, cohort: true, later: false, d30: false, w1: false, done_days: [day] } as ExpectedLearner);
  }
  Object.assign(f.expected.flags, { web_anonymous: [W(1), W(2)], web_linked: 1 });
}

const fixture60 = build(TABLE_60, EXPECTED_60, 20270220);
assert(fixture60.expected.learners.length === 60, 'cohort-60 has 60 learners');
addWebInstalls(fixture60);
write('cohort-60.json', fixture60);

const fixture55 = build(TABLE_55, EXPECTED_55, 20270221);
assert(fixture55.expected.learners.length === 55, 'cohort-55 has 55 learners');
assert(fixture55.cohort_exclusion.length === 0 && fixture55.auth_users.length === 0 && fixture55.daily_session.length === 0, 'cohort-55 is plain');
write('cohort-55.json', fixture55);
