// Writes a deterministic 60-day review log to stdout for scripts/fsrs_parity.py (SC-005).
// Run: pnpm --filter core exec tsx scripts/simulate.ts > /tmp/fsrs-log.json

import { readFileSync } from 'node:fs';
import { default_maximum_interval, default_request_retention, default_w } from 'ts-fsrs';
import type { Bundle } from '../src/bundle';
import { localDay } from '../src/day';
import { schedule } from '../src/fsrs';
import { type ActiveTrack, type CardState, buildSession } from '../src/session';

const DAYS = 60;
const TZ = 'Europe/Berlin';
const FIRST_DAY = '2026-09-27';
const DAY_MS = 86_400_000;
const PASS_RATE = 0.75;
// Every answer lands at 09:00 UTC: ts-fsrs counts elapsed days on UTC calendar dates
// (dateDiffInDays) and py-fsrs on whole 24 h periods (timedelta.days); at a fixed time of
// day the two agree.
const ANSWER_TIME = 'T09:00:00Z';

const tracks: ActiveTrack[] = [
  { track: 'go', goal: 'refresh', position: 0 },
  { track: 'postgres', goal: 'learn', position: 1 },
];

const bundle: Bundle = JSON.parse(
  readFileSync(new URL('../../../apps/mobile/assets/content.json', import.meta.url), 'utf8'),
);

// mulberry32: a small seeded PRNG so the log is the same on every run.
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

interface Review {
  cardId: string;
  at: string;
  verdict: 'pass' | 'fail';
  rating: 1 | 3;
  due: string;
  scheduledDays: number;
  stability: number;
  difficulty: number;
}

const random = prng(20260927);
const states = new Map<string, CardState>();
const reviews: Review[] = [];

for (let i = 0; i < DAYS; i++) {
  const now = new Date(Date.parse(`${FIRST_DAY}${ANSWER_TIME}`) + i * DAY_MS);
  const day = localDay(now, TZ);
  for (const cardId of buildSession(bundle, tracks, states, day, TZ)) {
    const before = states.get(cardId);
    const verdict = random() < PASS_RATE ? 'pass' : 'fail';
    const after = schedule(before ? JSON.parse(before.fsrs) : null, verdict, now);
    states.set(cardId, { due: after.due.getTime(), fsrs: JSON.stringify(after) });
    reviews.push({
      cardId,
      at: now.toISOString(),
      verdict,
      rating: verdict === 'pass' ? 3 : 1,
      due: after.due.toISOString(),
      scheduledDays: after.scheduled_days,
      stability: after.stability,
      difficulty: after.difficulty,
    });
  }
}

process.stdout.write(
  JSON.stringify(
    {
      generator: 'packages/core/scripts/simulate.ts',
      days: DAYS,
      params: {
        w: [...default_w],
        request_retention: default_request_retention,
        maximum_interval: default_maximum_interval,
        enable_short_term: false,
        enable_fuzz: false,
      },
      reviews,
    },
    null,
    1,
  ),
);
