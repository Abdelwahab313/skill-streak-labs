// Trims one track body (001 contracts/content-bundle.md "Track bundle") to what the outline
// reads, for test and kit data (016 T003).
// Run: pnpm --filter core exec tsx scripts/outline-fixture.ts <out.json> < <track body>

import { readFileSync, writeFileSync } from 'node:fs';
import type { Bundle } from '../src/bundle';

const out = process.argv[2];
if (!out) throw new Error('usage: outline-fixture.ts <out.json> < <track body>');

const { version, tracks, lessons = [], cards }: Bundle = JSON.parse(readFileSync(0, 'utf8'));
if (tracks.length !== 1) throw new Error(`expected one track, got ${tracks.length}`);

const listed = new Set(lessons.map((l) => `${l.track} ${l.level} ${l.lesson}`));
for (const c of cards) {
  if (!Number.isInteger(c.difficulty) || c.difficulty! < 1 || c.difficulty! > 5) {
    throw new Error(`${c.id}: difficulty ${c.difficulty} is not in 1..5`);
  }
  if (!listed.has(`${c.track} ${c.level} ${c.lesson}`)) throw new Error(`${c.id}: no lessons entry`);
}

const trimmed = cards.map(({ id, track, level, lesson, q, intent, difficulty }) => ({
  id,
  track,
  level,
  lesson,
  q,
  intent,
  difficulty,
}));
writeFileSync(out, `${JSON.stringify({ version, tracks, lessons, cards: trimmed }, null, 1)}\n`);
console.log(`${tracks[0]}: ${cards.length} cards, ${lessons.length} lessons -> ${out}`);
