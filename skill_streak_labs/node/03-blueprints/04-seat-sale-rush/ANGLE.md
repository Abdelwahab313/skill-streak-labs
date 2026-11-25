# Seat Sale Rush: Node.js angle

Shared notes: [README.md](README.md)

## How to test the design here

- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('no double sell under contention', ...)` titles in `node:test`.
- Node (`pg`) + Postgres (local Docker) prototype of the hold path. Size the `pg.Pool` (`max`, default 10 — verified, node-postgres docs, 2026-10-27) to at least the test's concurrency, or the pool queues callers in-process and Postgres never sees the contention.
  - `TestNoDoubleSellUnderContention`: 500 concurrent callers (`Promise.all`) each try to hold the same 4 seats; exactly one hold succeeds, and the seats table shows 4 held rows with one hold_id.
  - `TestMultiSeatAllOrNothing`: user A holds seat 2; user B requests seats 1–3; B gets a 409 and seats 1 and 3 remain available.
  - `TestNoDeadlockOverlappingHolds`: random overlapping seat sets from 200 concurrent callers; zero deadlock errors (sorted `FOR UPDATE` locking).
  - `TestExpiredHoldReclaimable`: fake clock or `hold_until` in the past; a new hold succeeds; paying with the old hold returns 410.
  - `TestSoldSeatNeverReheld`: sell a seat, move its old `hold_until` into the past, try to hold it; zero rows updated.
  - `TestTicketLimit`: one user's concurrent holds totalling 8 seats; at most 6 succeed.
  - `TestGACounterNeverNegative`: 1000 concurrent buys of 1 against remaining=100; exactly 100 succeed.
