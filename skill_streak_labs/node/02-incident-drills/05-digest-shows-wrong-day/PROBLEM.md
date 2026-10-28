# Yesterday's Digest Shows Today

_Incident Drill · ops · 18 min_

## Incident report

- **Ticket:** SUP-3107, opened by customer support after a run of complaints.
- **Impact:** the "yesterday's activity" email shows the wrong activity for many users. Some see things they did this morning; some see last evening's activity missing. Users in London and Lisbon have not complained since the clocks went back on Oct 25.
- **Frequency:** every day, for most users outside UTC.

## Evidence

Complaint 1, user `u_3301` in `Asia/Riyadh` (UTC+3):

> "The email for Oct 26 that arrived at 05:00 says I did a review session. I did that review at 01:30 this morning, on the 27th. And my lesson from 01:00 on the 26th is missing."

Complaint 2, user `u_7720` in `America/Los_Angeles` (UTC−7 in October):

> "The summary I got on the evening of Oct 26 says it's for Oct 25. It lists my session from 18:00 on Oct 24, and misses my lesson from 20:00 on Oct 25."

Job log:

```
2026-10-27T02:00:00Z  INFO  daily_summary.start  users=18211
2026-10-27T02:00:04Z  INFO  daily_summary.sent   user=u_3301 tz=Asia/Riyadh date=2026-10-26 events=1
2026-10-27T02:00:04Z  INFO  daily_summary.sent   user=u_7720 tz=America/Los_Angeles date=2026-10-25 events=3
2026-10-27T02:00:09Z  INFO  daily_summary.done   sent=18211 failed=0
```

Events for `u_3301`, stored as `timestamptz`:

```
kind    at (UTC)
lesson  2026-10-25 22:00:00+00
review  2026-10-26 22:30:00+00
```

## System context

- The cron fires once a day at 02:00 UTC for every user. Containers run with `TZ=UTC`.
- Each user has an IANA timezone name in their profile.
- Events are stored as UTC instants (`timestamptz`, returned by `pg` as `Date`); the store query is half-open `[start, end)`.
- Code: [`app/summary.ts`](app/summary.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (18 min)

1. Explain both complaints with the numbers above.
2. Write a failing, table-driven test with at least one zone east of UTC, one west, and one daylight-saving change.
3. Fix the window calculation (no new dependencies, or name the library you would add and why).
4. Say what else in the job's design is wrong for a global user base, even after your fix.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/05-*/**/*.test.ts"
npm run typecheck
```

Node ships full ICU, so `Intl` knows every IANA zone regardless of the machine's settings.
