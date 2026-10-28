// Run: node lab/booking.ts
// In-memory stand-in for Postgres: every method is one round trip; each statement is atomic,
// but nothing holds between two statements unless you make it one statement.
import { setTimeout as sleep } from 'node:timers/promises';

type Seat = { status: 'available' | 'held' | 'sold'; holder?: number; holdUntil?: number };

class FakeDb {
  seat: Seat = { status: 'available' };
  private rtt = () => sleep(Math.random() * 3);

  async selectStatus(): Promise<Seat['status']> {
    await this.rtt();
    const s = this.seat.status;
    await this.rtt();
    return s;
  }
  async updateHeld(user: number): Promise<void> {
    await this.rtt();
    this.seat = { status: 'held', holder: user, holdUntil: Date.now() + 600_000 };
    await this.rtt();
  }
  // UPDATE ... WHERE seat_id=42 AND (status='available' OR (status='held' AND hold_until < now())) -> rowCount
  // The status='held' guard matters: a sold seat keeps its old hold_until and must never be re-held.
  async conditionalHold(user: number): Promise<number> {
    await this.rtt();
    const s = this.seat;
    const free = s.status === 'available' || (s.status === 'held' && s.holdUntil !== undefined && s.holdUntil < Date.now());
    if (free) this.seat = { status: 'held', holder: user, holdUntil: Date.now() + 600_000 };
    await this.rtt();
    return free ? 1 : 0;
  }
}

async function versionA(): Promise<number> {
  const db = new FakeDb();
  let successes = 0;
  await Promise.all(
    Array.from({ length: 500 }, async (_, user) => {
      if ((await db.selectStatus()) === 'available') {
        await db.updateHeld(user);
        successes++;
      }
    }),
  );
  return successes;
}

async function versionB(db = new FakeDb()): Promise<number> {
  let successes = 0;
  // Not `successes += await ...`: that reads `successes` before the await and loses every update.
  await Promise.all(
    Array.from({ length: 500 }, async (_, user) => {
      const rows = await db.conditionalHold(user);
      successes += rows;
    }),
  );
  return successes;
}

const a: number[] = [];
const b: number[] = [];
for (let run = 0; run < 20; run++) {
  a.push(await versionA());
  b.push(await versionB());
}
console.log(`version A (SELECT then UPDATE), 500 buyers x 20 runs: successes per run min=${Math.min(...a)} max=${Math.max(...a)}`);
console.log(`version B (conditional UPDATE + rowCount), 500 buyers x 20 runs: successes per run min=${Math.min(...b)} max=${Math.max(...b)}`);

const db = new FakeDb();
await versionB(db);
const first = db.seat.holder;
db.seat.holdUntil = Date.now() - 1000;
const again = await db.conditionalHold(9999);
console.log(`expired hold: first holder=${first}, re-hold rowCount=${again}, new holder=${db.seat.holder}`);

// A sold seat keeps the hold_until it had when it was held. Without the status='held' guard,
// `hold_until < now()` would match it once that time passes, and the seat would be sold twice.
db.seat = { status: 'sold', holder: 9999, holdUntil: Date.now() - 1000 };
const resell = await db.conditionalHold(4242);
console.log(`sold seat with past hold_until: re-hold rowCount=${resell}, status=${db.seat.status}, holder=${db.seat.holder}`);
