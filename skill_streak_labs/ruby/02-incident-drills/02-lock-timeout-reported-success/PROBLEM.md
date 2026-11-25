# Done, But Nothing Was Written

_Incident Drill · background jobs · 18 min_

## Incident report

- **Ticket:** SUP-2317, opened by customer success. Three customers say their results are missing even though the dashboard shows the batch as "Completed" and they were charged.
- **Impact:** 41 bulk-write jobs marked `done` in the last week whose 18,600 result rows are still `in_progress`. Customers were charged for all 41.
- **Frequency:** clusters at peak hours, when several workers write to the `results` table at the same time. Quiet hours show none.

## Evidence

Worker logs for one job (times UTC):

```
14:22:09.004  job.start                job_id=58113 table=results rows=450 attempt=1
14:22:09.006  ledger.charge            key=bulk-write:58113 amount=900
14:22:14.011  bulk_write.lock_timeout  job_id=58113 error="lock wait timeout on bulk_upsert:results after 5s (held by worker-2)" action=skipping
14:22:14.012  job.done                 job_id=58113 attempt=1
```

Rows for the job, two days later:

```
job_id  status       count  min(updated_at)
58113   in_progress  450    2026-11-03 14:22:09
```

Jobs table:

```
id     status  attempts
58113  done    1
```

Error tracker: no exceptions reported for `BulkWriteJob` in the last 30 days.

## System context

- `BulkWriteJob#perform` charges credits for the batch, then upserts its rows inside a per-table advisory lock. The lock was added last quarter after concurrent bulk upserts on overlapping keys deadlocked on gap locks.
- The job runner marks a job `done` when `perform` returns truthy and `failed` when it returns falsy. If `perform` raises, the runner retries on the next pass, up to 3 attempts, then keeps the job as `dead` for replay.
- The credits ledger records one charge per key.
- Code: [`app/bulk_writes.rb`](app/bulk_writes.rb). Existing specs: [`app/app_spec.rb`](app/app_spec.rb) (all green). `FakeLocker#hold!` simulates another worker holding the lock. `Runner#drain!` runs each queued job once, and retries go to the next drain.

## Your task (18 min)

1. Explain why the job reported success with nothing written, and why the error tracker never saw it.
2. Write a failing spec first, `app/zz_repro_spec.rb`, that reproduces it.
3. Fix it. Show that a retried job writes its rows and the customer is charged once.
4. Say how you'd repair the 41 jobs already in production.

## How to run

From `skill_streak_labs/ruby/`:

```sh
bundle exec rspec 02-incident-drills/02-lock-timeout-reported-success/app/
bundle exec rake mine    # your zz_repro_spec.rb
```
