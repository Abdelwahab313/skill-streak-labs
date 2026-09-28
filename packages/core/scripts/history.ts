// Writes the deterministic 30-day sync fixture to api/testdata/history-30d.json (003 T006).
// Run: pnpm --filter core exec tsx scripts/history.ts
//
// Rows mirror the device SQLite columns (apps/mobile/src/db.ts after migration 3): booleans
// are 0/1, `session.card_ids` is JSON text. Reviews also carry `track`, which the device
// joins from `card_state` when it builds a sync batch.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Bundle } from '../src/bundle';
import { endOfLocalDay, localDay } from '../src/day';
import { schedule } from '../src/fsrs';
import { type ActiveTrack, type Goal, buildSession } from '../src/session';

const DAYS = 30;
const FIRST_DAY = '2026-10-10';
const ZONE_CHANGE_INDEX = 19; // day 20: 2026-10-29
const MISSED_INDEX = 13; // 2026-10-23: session opened, not finished
const GOAL_CHANGE_INDEX = 9;
const DST_END_DAY = '2026-10-25'; // Europe/Berlin, 25 h long
const HOUR = 3_600_000;
const PASS_RATE = 0.75;

const out = new URL('../../../api/testdata/history-30d.json', import.meta.url);
const bundle: Bundle = JSON.parse(
  readFileSync(new URL('../../../apps/mobile/assets/content.json', import.meta.url), 'utf8'),
);
const cardById = new Map(bundle.cards.map((c) => [c.id, c]));

// mulberry32, as in scripts/simulate.ts.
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
const random = prng(20261010);

function uuid(): string {
  const hex = Array.from({ length: 32 }, () => Math.floor(random() * 16).toString(16));
  hex[12] = '4';
  hex[16] = '89ab'[Math.floor(random() * 4)];
  const h = hex.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

const startOf = (day: string, tz: string) => endOfLocalDay(addDays(day, -1), tz) + 1;

type FsrsCard = Parameters<typeof schedule>[0];
function parseFsrs(json: string): FsrsCard {
  const c = JSON.parse(json);
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
}

interface CardStateRow {
  track: string;
  due: number;
  fsrs: string;
}

const installId = uuid();
const tracks: ActiveTrack[] = [
  { track: 'go', goal: 'refresh', position: 0 },
  { track: 'postgres', goal: 'learn', position: 1 },
  { track: 'kubernetes', goal: 'polish', position: 2 },
];
const states = new Map<string, CardStateRow>();
const reviews: Record<string, unknown>[] = [];
const sessions: Record<string, unknown>[] = [];
const trackEvents: Record<string, unknown>[] = [];
const zones: { zone: string; since: number }[] = [];
let overrules = 0;

function logEvent(kind: string, track: string, oldGoal: Goal | null, newGoal: Goal | null, at: number, tz: string) {
  trackEvents.push({
    uid: uuid(),
    kind,
    track,
    old_goal: oldGoal,
    new_goal: newGoal,
    at,
    local_day: localDay(new Date(at), tz),
  });
}

for (let i = 0; i < DAYS; i++) {
  const day = addDays(FIRST_DAY, i);
  const tz = i < ZONE_CHANGE_INDEX ? 'Europe/Berlin' : 'America/New_York';
  // 09:00 local; on the 25 h DST-end day, 23 h after local midnight (22:00 local), so a
  // fixed 24 h day length would put the session on the wrong local day.
  let t = startOf(day, tz) + (day === DST_END_DAY ? 23 : 9) * HOUR;
  if (i === 0 || i === ZONE_CHANGE_INDEX) zones.push({ zone: tz, since: t - HOUR });

  if (i === 0) {
    tracks.forEach(({ track, goal }) => logEvent('onboarding_complete', track, null, goal, t - 60_000, tz));
  }
  if (i === GOAL_CHANGE_INDEX) {
    tracks[1] = { ...tracks[1], goal: 'refresh' };
    logEvent('goal_change', 'postgres', 'learn', 'refresh', t - 30_000, tz);
  }

  const cardStates = new Map([...states].map(([id, s]) => [id, { due: s.due, fsrs: s.fsrs }]));
  const cardIds = buildSession(bundle, tracks, cardStates, day, tz);
  const session: Record<string, unknown> = {
    uid: uuid(),
    local_day: day,
    card_ids: JSON.stringify(cardIds),
    created_at: t,
    done_at: null,
    time_zone: tz,
  };
  sessions.push(session);

  const toAnswer = i === MISSED_INDEX ? cardIds.slice(0, 4) : cardIds;
  for (const cardId of toAnswer) {
    const card = cardById.get(cardId)!;
    const msTaken = 2_000 + Math.floor(random() * 18_000);
    t += msTaken;
    const before = states.get(cardId)?.fsrs ?? null;
    const selfGraded = card.input === 'reveal';
    let verdict: 'pass' | 'fail' = random() < PASS_RATE ? 'pass' : 'fail';
    let after = schedule(before ? parseFsrs(before) : null, verdict, new Date(t));
    let overruled = 0;
    let overruledAt: number | null = null;
    // "I was right" is offered only on a typed fail, on its reveal, before the next card.
    if (verdict === 'fail' && card.input === 'typed' && random() < 0.5) {
      overruledAt = t + 1_500;
      after = schedule(before ? parseFsrs(before) : null, 'pass', new Date(overruledAt));
      verdict = 'pass';
      overruled = 1;
      overrules++;
      t = overruledAt;
    }
    states.set(cardId, { track: card.track, due: after.due.getTime(), fsrs: JSON.stringify(after) });
    reviews.push({
      uid: uuid(),
      card_id: cardId,
      track: card.track,
      local_day: day,
      answered_at: overruledAt === null ? t : t - 1_500,
      verdict,
      overruled,
      overruled_at: overruledAt,
      self_graded: selfGraded ? 1 : 0,
      ms_taken: msTaken,
      card_before: before,
      bundle_version: bundle.version,
    });
  }
  if (i !== MISSED_INDEX && localDay(new Date(t), tz) === day) session.done_at = t;
}

const doneDays = sessions.filter((s) => s.done_at !== null).map((s) => s.local_day as string);
if (overrules === 0) throw new Error('fixture has no overrule');
if (doneDays.length !== DAYS - 1) throw new Error(`expected ${DAYS - 1} done days, got ${doneDays.length}`);

const cardStatesOut = Object.fromEntries([...states].sort(([a], [b]) => (a < b ? -1 : 1)));

mkdirSync(new URL('.', out), { recursive: true });
writeFileSync(
  out,
  `${JSON.stringify(
    {
      generator: 'packages/core/scripts/history.ts',
      first_day: FIRST_DAY,
      days: DAYS,
      install_id: installId,
      bundle_version: bundle.version,
      zones,
      active_tracks: tracks,
      track_events: trackEvents,
      sessions,
      reviews,
      expected: { card_states: cardStatesOut, done_days: doneDays },
    },
    null,
    1,
  )}\n`,
);
console.log(`${reviews.length} reviews, ${overrules} overrules, ${doneDays.length} done days -> ${out.pathname}`);
