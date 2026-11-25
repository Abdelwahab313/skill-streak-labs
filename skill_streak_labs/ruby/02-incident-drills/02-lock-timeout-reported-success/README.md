# Done, But Nothing Was Written

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · background jobs · 18 min_

## Symptom
Under contention, a bulk-write job times out waiting for the table lock, logs a warning, and is marked `done`. Its rows stay `in_progress`, the customer is charged, and no exception reaches the error tracker.

## Likely root causes
1. **A rescue turns a failure into a truthy return.** `rescue LockTimeout` logs `action=skipping` and returns `true`. The runner reads `true` as success, so it marks the job `done` and never retries. The rows were never written. This is the planted bug.
2. **The runner's success signal is the return value.** Any code path that ends in a truthy expression counts as success. Exceptions are the only way to say "try again", and the rescue swallowed the one exception that mattered.
3. **Warnings aren't alerts.** The only trace was a `warn` log line. Nothing counted lock timeouts, and nothing compared "job done" with "rows written".
4. **Charge before write.** The charge happens before the lock is taken. That is fine only because the ledger dedupes by job key. Otherwise any retry fix would turn missing results into double charges.

## How to reproduce and test it here
Plain RSpec, no threads. `FakeLocker#hold!` plays the other worker, and `Runner#drain!` runs one attempt per job.

- `is not reported done until its rows are written`: hold the lock, drain once. Expect the job not `done` and its rows `in_progress`. Fails on the shipped code: the job is `done`.
- `writes the rows on retry and charges once`: hold the lock, drain, release, drain. Expect `done`, all rows `written`, ledger total 6 (3 rows × 2). Fails on the shipped code: the retry never happens.
- `ends dead, not done, when the lock never frees`: hold the lock through 3 drains. Expect `dead`, which is visible and replayable, instead of `done`.

Answer: [`app/solution_spec.rb.txt`](app/solution_spec.rb.txt). Copy it to `app/zz_repro_spec.rb`.

## Fix
- In `BulkWriteJob#perform`, re-raise after logging: `rescue LockTimeout => e; @logger.warn(..., action: "retrying"); raise`. Or delete the rescue and let the runner log it. The runner retries, and after max attempts the job is `dead`, not `done`.
- Before shipping, confirm the retry is safe. Every attempt calls `ledger.charge(key: "bulk-write:#{id}")` again, and the ledger keeps one entry per key. The second spec asserts the total stays 6. If the ledger weren't keyed, the fix would need an idempotency key first.
- Better order: take the lock, write, then charge in the same transaction, so a customer is never charged for rows that don't exist.
- Longer term, make success mean "didn't raise": change `Runner#run` to mark `done` whenever `perform` returns, and stop reading its return value. Then a stray `true` at the end of a rescue can't lie. (Today a falsy return marks the job `failed`, so don't just drop the `true` without changing the runner.)
- Send the retry and the dead job to the error tracker with the lock name.

## Debugging approach to narrate in the interview
1. Start from one customer batch: rows `in_progress` while the job is `done`. The state machine disagrees with itself.
2. Pull the job's log lines: `lock_timeout ... action=skipping`, then `job.done` 1 ms later. Something between them said success.
3. Read `perform`: the rescue returns `true`. Read the runner: truthy means done.
4. Size it: count jobs that are `done` but have `in_progress` rows, and line them up with `lock_timeout` warnings. Expect a match at peak hours.

## Interview follow-ups
- **Why the advisory lock exists.** Concurrent bulk upserts with overlapping key ranges take gap or next-key locks in different orders and deadlock. Serialising writes per table with an advisory lock removes that ordering problem. Other options: sort keys before upserting, use smaller batches, or retry on deadlock.
- **Retry or give up?** A lock timeout is transient, so retry with backoff. Give up after N attempts, keep the job as `dead` for replay, and alert. Never report success.
- **Should the timeout be longer?** A longer timeout hides contention and holds a worker thread idle. Retrying with backoff frees the worker and gives the same result.
- **Repair the 41 jobs.** Find jobs that are `done` with rows still `in_progress` older than, say, 10 minutes. Re-enqueue them with the same job id, so the ledger key matches and nobody is charged again. Then verify every row is `written`. Tell the affected customers, and only after the repair.
- **Alerting.** Track `lock_timeout` as a counter and alert on a rate. Add a periodic check for "done jobs with in_progress rows" and page on any non-zero count, because the invariant is cheaper to watch than every code path.
- **What does the error tracker miss?** Anything rescued and turned into a return value. Report handled-but-important errors explicitly, or don't handle them.

## Verification
- Planted bug: `rescue LockTimeout` in `BulkWriteJob#perform` logs a warning and returns `true`, so the runner marks the job `done` with rows still `in_progress` (hypothesis 1).
- `bundle exec rspec 02-incident-drills/02-lock-timeout-reported-success/app/app_spec.rb`: 5 examples, 0 failures (2026-11-05).
- `app/solution_spec.rb.txt` copied to `app/zz_repro_spec.rb` fails on the buggy code: 3 examples, 3 failures (job `done` instead of retried; rows `in_progress`; `done` instead of `dead`) (2026-11-05).
- With the fix applied in a copy (re-raise after the warning), `app_spec.rb` and the repro spec together give 8 examples, 0 failures, with ledger total 6 after the retry (2026-11-05).
- repro verified failing: yes
