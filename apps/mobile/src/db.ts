import { openDatabaseSync } from 'expo-sqlite';

// Tables per specs/1-mvp/001-daily-loop/data-model.md.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS card_state (
  card_id TEXT PRIMARY KEY,
  track TEXT NOT NULL,
  due INTEGER NOT NULL,
  fsrs TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS card_state_due ON card_state (due);

CREATE TABLE IF NOT EXISTS review (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id TEXT NOT NULL,
  local_day TEXT NOT NULL,
  answered_at INTEGER NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('pass', 'fail')),
  overruled INTEGER NOT NULL DEFAULT 0 CHECK (overruled IN (0, 1)),
  self_graded INTEGER NOT NULL CHECK (self_graded IN (0, 1)),
  ms_taken INTEGER NOT NULL,
  card_before TEXT
);

CREATE TABLE IF NOT EXISTS session (
  local_day TEXT PRIMARY KEY,
  card_ids TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  done_at INTEGER
);

CREATE TABLE IF NOT EXISTS active_track (
  track TEXT PRIMARY KEY,
  goal TEXT NOT NULL CHECK (goal IN ('learn', 'refresh', 'polish')),
  position INTEGER NOT NULL
);

-- Dev default until feature 002 lets the learner choose.
INSERT INTO active_track (track, goal, position)
  SELECT 'go', 'refresh', 0 WHERE NOT EXISTS (SELECT 1 FROM active_track);
`;

const db = openDatabaseSync('skillstreak.db');

export function openDb(): void {
  db.execSync(SCHEMA);
}
