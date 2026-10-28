# Scheduled Jobs Across Many Machines

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Infrastructure · ~24 min_

## What it covers
cron works on one box. Once a scheduled job runs across N boxes, "every hour" becomes a distributed-systems problem: what fires the trigger, who owns the lease, and what happens when the box running the job dies.

## Core ideas to own
- Split the trigger from the execution. The scheduler decides "due now" and enqueues. Workers execute.
- The scheduler is either single-active (leader lease) or partitioned by job ID.
- Durable schedule store: `next_run_at` per job. Claim due jobs with `SELECT ... FOR UPDATE SKIP LOCKED`, then advance `next_run_at` in the same transaction.
- Leases: a worker holds a job for a TTL and heartbeats to extend it. An expired lease means the job is reclaimed, so it may run twice.
- Exactly-once isn't achievable. Aim for at-least-once plus an idempotency key on `(job_id, scheduled_for)`.
- Misfire policy after downtime: run every missed instance, run once, or skip. Choose per job.
- Overlap policy when a run takes longer than the interval: forbid, allow, or replace (Kubernetes CronJob `concurrencyPolicy`).
- Time zones and DST:
  - Local-time schedules skip a run (spring forward) or double-run (fall back).
  - Store the timezone with the schedule.
- Spread load: add jitter so not everything fires at `:00`.
- Observability: last success time per job, and a dead-man's-switch alert when it gets stale.

## Classic traps interviewers probe
- An in-process cron inside a Deployment with 5 replicas: the job runs 5×.
- Comparing `now()` across machines with skewed clocks.
- A worker paused past its lease still writing results. Needs fencing.
- A job at 02:30 local on DST day.

## How to test your understanding here
1. Self-quiz
   1. Why do lease expiries imply duplicate runs?
   2. How do you make a daily report job safe to run twice?
   3. What happens to a "02:30 daily" job on spring-forward day?
   4. The scheduler was down 3 hours. What should an hourly job do?
   5. How do you detect a job that silently stopped running?
   <details><summary>Answers</summary>

   1. A slow worker can outlive its lease. Another worker reclaims the job while the first is still running.
   2. Idempotency key `(job, date)` with a unique constraint on the output, or upsert the output.
   3. 02:30 doesn't exist that day. The scheduler must define a policy, such as running at 03:00 or skipping.
   4. Depends on the misfire policy. Usually run once (catch-up of state); run each missed hour only if every run carries distinct work.
   5. Alert on `now - last_success > interval × k`.
   </details>
2. Hands-on: Postgres `jobs(id, next_run_at, lease_until, owner)` plus `runs(job_id, scheduled_for, UNIQUE(job_id, scheduled_for))`.
   - Start 3 Node workers (`pg`) that claim with `SKIP LOCKED` and a 5 s lease.
   - `kill -9` one worker mid-job. Expect another to reclaim after the lease, and `runs` to have no duplicate rows thanks to the unique key.
   - Bonus: `node lab/dst.ts`. In JS, `new Date(2026, 2, 8, 2, 30)` in New York doesn't exist and silently becomes 03:30 EDT; the ambiguous 01:30 on 2026-11-01 silently becomes the first (EDT) one. Compare with what your scheduler should do.

## Links to practice items
- Workbench: Job Queue That Survives Crashes
- Incident Drills: Workers That Outlive the Pool; Yesterday's Digest Shows Today
- Field Notes: One Worker at a Time: Distributed Locks (25)
