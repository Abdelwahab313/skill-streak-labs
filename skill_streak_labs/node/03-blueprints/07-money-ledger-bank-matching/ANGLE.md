# Money Movement Ledger and Bank Matching: Node.js angle

Shared notes: [README.md](README.md)

## How to test the design here

- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('wallet never goes negative', ...)` titles in `node:test`.
- Node (`pg`) + Postgres prototype of the posting service.
  - `TestUnbalancedTransactionRejected`: debits ≠ credits is rejected; nothing written.
  - `TestIdempotentPosting`: same key posted 10× concurrently creates 1 transaction; all callers get the same ID (fire with `Promise.all`; pool size ≥ 10 so they reach Postgres together).
  - `TestWalletNeverNegative`: 100 concurrent spends of 10 against a balance of 500; exactly 50 succeed and the balance ends at 0.
  - `TestGlobalSumZero`: after 10 K random concurrent transfers, sum over all entries per currency = 0, and each cached balance = sum of its entries.
  - `TestHotAccountThroughput`: 100 concurrent callers charging (pool `max: 90`: Postgres defaults to `max_connections = 100` with 3 reserved for superusers, so a 100-connection pool fails with "too many clients"; or raise `max_connections`), each crediting the fee account; compare single-row vs 16 sub-accounts (throughput and no lost updates).
  - `TestReversalNotUpdate`: correcting an entry leaves the original untouched and adds an offsetting entry.
  - `TestReconMatchesWithinWindow`: settlement file with a T+1 date matches; a missing record becomes a break.
  - `TestReplayedFileIgnored`: ingest the same settlement file twice; no new lines, no new breaks.

- Property test (`fast-check` or a seeded random loop in `node:test`): random transfer sequences never create or destroy money.
