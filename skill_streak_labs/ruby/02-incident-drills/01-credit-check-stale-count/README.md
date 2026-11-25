# Credits Passed, Jobs Paused

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · billing · 20 min_

## Symptom
A request that should have been rejected for credits was accepted. Its jobs were queued, then paused by the background guard a few hundred milliseconds later. The customer got `202` and then silence.

## Likely root causes
1. **The request reads a cached counter that a background job has not refreshed yet.** The upload landed 7 ms before the request (`.113` vs `.120`). `RecountJob` ran at `.384`. The estimate used `word_count=412050`, the count from before the upload. With the fresh count of 1,618,300 the request would have been rejected (balance 900,000). This is the planted bug.
2. **Two checks with different inputs.** The request checks the cached count and the guard checks the fresh one. Whenever they disagree, the guard wins silently. It pauses the jobs and nobody is told.
3. **Rejected work is turned into paused work.** The guard is meant for balances that drop *after* enqueueing. Here it is catching a check the request should have made, and pausing is invisible to an API client.

## How to reproduce and test it here
Plain RSpec against the in-memory app. `Queue#drain!` is the only thing that runs background work, so "recount not yet run" is just "upload, then call `process` before draining".

- `rejects up front instead of queueing jobs the guard will pause`: balance 1,000, a 600-word document recounted, then upload 900 words and call `process` without draining. Expect `InsufficientCredits`. After `drain!`, no job is `paused`. Fails on the shipped code: nothing is raised.
- `still processes everything when the balance covers the fresh count`: balance 2,000, same sequence. Every job ends `done` and the balance is 500. Guards against a fix that over-rejects.

Answer: [`app/solution_spec.rb.txt`](app/solution_spec.rb.txt). Copy it to `app/zz_repro_spec.rb`.

## Fix
- Refresh the counter synchronously right before the estimate, in the action that reads it: pass the `WordCounter` into `ProcessRequest` and call `@counter.refresh(project)` before `@pricing.estimate(project)`.
- Only the actions that read the counter pay for the refresh. Don't refresh on every request.
- Leave `RecountJob` and `CreditGuard` in place. The recount is idempotent, and the guard still covers balances that drop while jobs wait.
- With a real database, do the refresh and the estimate in one transaction, with the account row locked (`SELECT ... FOR UPDATE`) or credits reserved at enqueue time, so two concurrent requests can't both pass against the same balance.

## Debugging approach to narrate in the interview
1. Start from the paused jobs and find what paused them: the `credit_guard.paused` line.
2. The guard's cost (1,618,300) and the request's estimate (412,050) disagree for the same project, 266 ms apart. Two numbers for one fact means a cache.
3. Line up the timestamps: upload at `.113`, request at `.120`, recount at `.384`. The request read the counter before the job that refreshes it ran.
4. Read `ProcessRequest#call`. It trusts `project.word_count` with no refresh.

## Interview follow-ups
- **Remove the class of bug, not this instance.** Make each pricing strategy declare whether it reads the counter (`reads_word_count? -> true` for per-word, `false` for flat-fee), and have the request refresh only when the strategy says so. A new strategy can't forget, and flat-fee projects don't pay for a recount.
- **Why not drop the cached `word_count`?** Summing every document on each read is fine for 10 documents and slow for 20,000. The dashboard and listings read it constantly. Keep the cache for display and refresh it on the paths where money depends on it.
- **Why not make the upload recount inline?** Uploads are hot and the recount is O(documents). It would also tie upload latency to project size. Refreshing at the decision point is cheaper and exactly as correct.
- **Un-pausing affected customers.** Query projects with `paused` jobs whose `credit_guard.paused` fired within seconds of a `process.request` for the same project. For each one: if the balance now covers the work, re-queue the jobs. If it doesn't, cancel them, tell the customer with the real estimate, and don't charge for anything that never ran.
- **Making the guard visible.** A pause should emit a customer-facing event (webhook or email) and a metric. Alert when pauses happen within seconds of an accepted request, because that is the signature of this bug.

## Verification
- Planted bug: `ProcessRequest#call` estimates from the cached `project.word_count`. The upload's `RecountJob` is still queued, so the estimate is stale (hypothesis 1).
- `bundle exec rspec 02-incident-drills/01-credit-check-stale-count/app/app_spec.rb`: 4 examples, 0 failures (2026-11-05).
- `app/solution_spec.rb.txt` copied to `app/zz_repro_spec.rb` fails on the buggy code: 2 examples, 1 failure, "expected Processing::InsufficientCredits but nothing was raised" (2026-11-05).
- With the fix applied in a copy (counter injected into `ProcessRequest`, `refresh` before `estimate`), `app_spec.rb` and the repro spec together give 6 examples, 0 failures (2026-11-05).
- repro verified failing: yes
