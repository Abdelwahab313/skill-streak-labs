# Credits Passed, Jobs Paused

_Incident Drill · billing · 20 min_

## Incident report

- **Ticket:** SUP-2291, opened by customer support after an enterprise customer asked why "nothing has moved for two hours".
- **Impact:** 19,842 processing jobs for one project sat in `paused`. The customer's API call had returned `202 Accepted`. No error was shown in the dashboard and no email was sent. The jobs ran only after support topped up the account by hand.
- **Frequency:** a handful of accounts a week. All of them were API customers that upload documents and start processing in the same script.

## Evidence

Request and job logs (one project, times UTC):

```
09:14:02.113  upload.created        project=p_7731 document=d_88120 words=1206250
09:14:02.120  process.request       project=p_7731 word_count=412050 estimate=412050 balance=900000
09:14:02.121  process.enqueued      project=p_7731 jobs=19842
09:14:02.384  recount.done          project=p_7731 word_count=1618300
09:14:02.386  credit_guard.paused   project=p_7731 jobs=19842 cost=1618300 balance=900000
09:14:07.270  credit_guard.done     project=p_7731 paused=19842 elapsed_ms=4884
```

`projects` row at 09:20:

```
id      account_id  word_count  updated_at
p_7731  a_119       1618300     2026-11-02 09:14:02.384
```

`jobs` for the project:

```
status   count
paused   19842
done     0
```

Rate is 1 credit per word.

## System context

- `POST /documents` stores a document and enqueues `RecountJob`, which refreshes the project's cached `word_count` and then runs `CreditGuard`.
- `POST /projects/:id/process` estimates cost from `project.word_count`, rejects with `402` if the balance is short, and otherwise enqueues one `ProcessingJob` per document.
- `CreditGuard` exists because balances can drop while jobs wait in the queue. When it can't cover the queued work, it pauses the jobs.
- Code: [`app/processing.rb`](app/processing.rb). Existing specs: [`app/app_spec.rb`](app/app_spec.rb) (all green). `Queue#drain!` runs background work. Nothing runs until it is called.

## Your task (20 min)

1. Explain how the request passed the credit check and the jobs were still paused, using the timestamps.
2. Write a failing spec first, `app/zz_repro_spec.rb`, that reproduces it.
3. Fix it so a customer who can't afford the work gets the `402` at request time, and one who can is never paused.
4. Say how you'd find and un-pause the customers already affected.

## How to run

From `skill_streak_labs/ruby/`:

```sh
bundle exec rspec 02-incident-drills/01-credit-check-stale-count/app/
bundle exec rake mine    # your zz_repro_spec.rb
```
