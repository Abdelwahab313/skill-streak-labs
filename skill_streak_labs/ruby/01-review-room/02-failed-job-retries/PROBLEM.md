# Retry failed bulk-write jobs

_Review Room · background jobs · 15 min · 6 issues_

## The PR
**jobs: retry BulkWriteJob on failure instead of losing the batch**

> `BulkWriteJob` upserts a batch of rows into one table under a per-table named lock,
> because concurrent bulk upserts on the same table deadlock. When it fails, today the batch
> is lost and support re-runs it by hand. This PR adds a small `Retrying` concern with the
> same vocabulary as ActiveJob's `retry_on`, so the job retries in place with exponential
> backoff:
>
> ```ruby
> retry_on StandardError, attempts: 5
> ```
>
> - Retries cover every `StandardError`, so no failure kind gets missed.
> - A lock timeout means another worker is writing that table, so we log and move on
>   rather than pile up behind it.
> - After the last attempt the job is removed from the queue so it doesn't block the worker.
> - A final `rescue Exception` makes sure a job can never crash the worker process.
>
> Credits are charged per row as part of the job. Specs cover the happy path, a dropped
> connection, backoff and giving up after five attempts.

## System context
- **Rails app** with Delayed-Job-style workers: a worker process takes one job at a time
  and marks it complete when `perform` returns `true`. Jobs that end with `failed_at` set
  stay in the table and are never picked up again; support can inspect and replay them.
- **Fleet**: 4 worker threads per task × up to 20 autoscaled tasks. Scale-in and every
  deploy send the worker a shutdown signal (`SIGTERM`, raised in Ruby as
  `SignalException`; `SIGINT` as `Interrupt`) and wait 30 s before killing it.
- **Database**: bulk upserts on one table are serialised with an advisory lock
  (`bulk_write:<table>`, 5 s timeout). During a large import, one table's lock can be busy
  for minutes. Failovers and dropped connections raise `Store::Unavailable`; a row that
  breaks a constraint raises `Store::InvalidRow`, and the same rows fail every time.
- **Billing**: `billing.charge(account, credits:, idempotency_key: nil)` deducts prepaid
  credits. Without a key every call charges.
- A database failover takes 30–90 s and hits every worker at the same moment.

## Files changed
- `pr/retrying.rb`: the `Retrying` concern (`retry_on`, `with_retries`).
- `pr/bulk_write_job.rb`: the job using it.
- `pr/bulk_write_job_spec.rb`: author specs (green).
- Unchanged, for reference: `pr/platform.rb` (`Job`, `JobQueue`, error classes),
  `pr/fakes.rb` (test doubles for locker, store, billing and sleeper).

## Your task
Timebox: 15 minutes. Leave review comments. For each, give:
- severity;
- the failure sequence (which error, which attempt, what the customer or the queue ends up
  with);
- a spec that proves it (write them in `pr/review_spec.rb`).

End with your verdict and the minimum change set before this ships. Bonus: what would you
use instead of a hand-written concern in a Rails app, and what would change?

## Rules of the round
- The sleeper and the clock are injected; specs never really sleep.
- Run from `skill_streak_labs/ruby/`:
  `bundle exec rspec 01-review-room/02-failed-job-retries/pr/`
