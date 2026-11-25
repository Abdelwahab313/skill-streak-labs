# Retry failed bulk-write jobs

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · background jobs · 15 min · 6 issues_

## Scenario
A Rails app's bulk-write job loses batches on failure. The PR adds a hand-written
`retry_on` concern in the ActiveJob style. It retries, but it also hides failures, charges
twice, retries errors that can never succeed, blocks shutdown and deletes the evidence.

## Issues planted in `pr/`
1. **Lock timeout reported as success.** `rescue Locker::Timeout` inside the block returns
   `true`. The worker marks the job complete, nothing was written, and no error exists
   anywhere except a `warn` line. During a long import every batch for that table is
   silently dropped. The lock timeout is the most retryable error in this job: let it
   raise and list it in `retry_on`.
2. **Charge inside the retried block, before the write, with no idempotency key.** Attempt
   1 charges, then the upsert fails; attempt 2 charges again. A failover (every worker at
   once) double-charges every in-flight batch. Charge after the write succeeds, and pass
   `idempotency_key: "bulk_write:#{job.id}"` so any re-run is a no-op.
3. **`retry_on StandardError`.** `Store::InvalidRow` fails the same way on every attempt.
   Five attempts, four sleeps (30 s total) and four extra charges for an error that needs a
   human. Retry only transient errors (`Store::Unavailable`, `Locker::Timeout`); fail fast
   on the rest, which is ActiveJob's `discard_on` or "fail the job" territory.
4. **`rescue Exception`.** Catches `Interrupt` and `SignalException` (deploy, scale-in) and
   returns `false`, so the worker never sees the shutdown and is `SIGKILL`ed 30 s later
   mid-batch. It also catches `NoMemoryError` and `ScriptError`. Rescue `StandardError`.
5. **Inline `sleep(2**attempt)`, no cap, no jitter.** The worker thread is held for the
   whole backoff (2+4+8+16 = 30 s at 5 attempts; 2,048 s for one sleep at 12), and a
   failover makes all 80 workers retry in lockstep against a database that is just coming
   back. Cap it and add jitter. Better: don't sleep; re-enqueue with a `run_at` (what
   ActiveJob's `retry_job wait:` and Delayed Job's reschedule do), so the thread serves
   other jobs meanwhile.
6. **Failed job deleted.** `queue.delete(job)` after the last attempt. The batch, its
   error and any chance to replay it are gone, and the outer `rescue Exception` then
   returns `false`, so nothing is raised either. Mark it failed (`queue.fail(job, e)`,
   which sets `failed_at` and `last_error`), report it, and re-raise.

## How to test it here
Copy `pr/review_spec.rb.txt` to `pr/review_spec.rb` and run
`bundle exec rspec 01-review-room/02-failed-job-retries/pr/review_spec.rb` from
`skill_streak_labs/ruby/`. Each example fails on the PR as submitted:

- `1. the table lock is never free`: the locker always times out; `perform` must not return
  `true`, and the store stays empty (the PR returns `true`).
- `2. the write fails once, then succeeds`: one `Store::Unavailable`; expect 3 credits
  charged (the PR charges 6).
- `3. a row breaks a constraint`: `Store::InvalidRow` every time; expect 1 upsert call (the
  PR makes 5).
- `4. the worker is told to shut down mid-write`: the store raises `Interrupt`; expect it
  to propagate (the PR returns `false`).
- `5. a long outage`: a subclass with `attempts: 12` against a dead store; every delay
  ≤ 60 s and the first delays of 10 jobs not all equal (the PR sleeps up to 2,048 s, and
  every job's first delay is 2).
- `6. the database never comes back`: the job stays in the queue with `failed_at` and
  `last_error` set (the PR deletes it).

## What a good fix looks like
```ruby
retry_on Store::Unavailable, Locker::Timeout, attempts: 5

def perform(job)
  with_retries(job) do
    locker.with_lock("bulk_write:#{job.table}", timeout: LOCK_TIMEOUT) { store.upsert(job.table, job.rows) }
    billing.charge(job.account_id, credits: job.rows.size, idempotency_key: "bulk_write:#{job.id}")
    true
  end
end
```
- `with_retries`: rescue only `retryable_errors`; on the last attempt fall through. Outer
  `rescue StandardError => e`: `queue.fail(job, e)`, log, `raise`.
- Backoff: `[2**attempt, 60].min * (0.5 + rand / 2)`; in production prefer re-enqueueing
  with a delay over sleeping.
- The upsert itself must be idempotent (`ON CONFLICT … DO UPDATE` on a natural key), since
  any of these retries can follow a write that committed but whose response was lost.

## Review comment drafts
- **blocker**: `rescue Locker::Timeout … true` marks the job done with nothing written.
  Every batch for a busy table is silently lost. Let it raise and retry it.
- **blocker**: the charge runs on every attempt with no idempotency key. One failover
  double-charges every in-flight batch. Charge after the write, keyed by job id.
- **blocker**: `rescue Exception` swallows `Interrupt` and `SignalException`, so workers
  can't shut down cleanly on deploy or scale-in. Use `StandardError`.
- **major**: `retry_on StandardError` retries constraint violations that can never succeed.
  List the transient errors.
- **major**: failed jobs are deleted, so there's nothing to inspect or replay. Mark them
  failed instead.
- **major**: uncapped, unjittered inline sleep holds the worker thread and makes the whole
  fleet retry in lockstep after a failover. Cap and jitter; prefer re-enqueue with a delay.

Verdict: block. Minimum before shipping: all six; 1, 2 and 4 are data loss, money and
availability.

## Interview follow-ups
- **What would you use in Rails instead?** ActiveJob's own `retry_on` / `discard_on`.
  Checked in `activejob/lib/active_job/exceptions.rb` (rails main, 2026-11-05):
  `retry_on(*exceptions, wait: 3.seconds, attempts: 5, queue: nil, priority: nil, jitter: JITTER_DEFAULT, report: false, &block)`.
  `wait: :polynomially_longer` waits `executions**4` plus jitter plus 2 s; default jitter
  is 15%. A retry is `retry_job wait: …`, i.e. **re-enqueued with a delay**, not slept
  inline. When attempts run out it yields to the block if given, otherwise **re-raises** to
  the queue backend. `discard_on` drops the job (optionally running a block). Both build on
  `rescue_from`, which matches handlers bottom-up, so declaration order matters.
- **And Delayed Job underneath?** Checked in the `collectiveidea/delayed_job` README and
  `lib/delayed/worker.rb` on 2026-11-05: `Delayed::Worker.max_attempts` defaults to 25, a
  failed job is rescheduled at `5 s + N**4` (override with `reschedule_at`), and after the
  last attempt the job is **deleted by default** (`destroy_failed_jobs`) or kept with
  `failed_at` if you turn that off. Per-job `max_attempts` and `destroy_failed_jobs?`
  methods override it. So issue 6 is the library default. Say so, and say you'd turn it off.
- **ActiveJob retries on top of Delayed Job's?** They stack: ActiveJob retries first; when
  it re-raises, the backend counts an attempt and reschedules. Pick one layer to own retries.
- **Why is the lock timeout retryable but `InvalidRow` not?** Transient vs deterministic:
  will the same input succeed later? Lock busy, connection reset, deadlock victim: yes.
  Constraint violation, a bad payload: no.
- **Exactly-once?** Not available. At-least-once delivery plus idempotent effects (upsert on
  a natural key, a charge keyed by job id) gives exactly-once *outcomes*.
- **How would you notice issue 1 in production?** Jobs completing in milliseconds with zero
  rows written; reconcile rows expected against rows written per batch.

## Verification
- 2026-11-05, Ruby 3.4.10, RSpec 3.13: author specs `bulk_write_job_spec.rb`, 5 examples,
  0 failures on `pr/`.
- `review_spec.rb.txt` copied to `pr/review_spec.rb`: 6 examples, 6 failures on the PR as
  submitted, each for its planted reason (`true` returned; 6 credits; 5 calls; nothing
  raised; max delay 2,048; job deleted).
- With the fix above applied in a scratch copy: all 11 examples pass, on 3 consecutive
  runs (the jitter uses `rand`).
- ActiveJob and Delayed Job defaults above read from their sources via `gh api` the same day.
