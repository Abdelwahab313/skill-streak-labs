# Yesterday's Digest Shows Today

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · ops · 18 min_

## Symptom
The "yesterday's activity" email shows today's data, or skips a day entirely. It is a timezone bug.

## Likely root causes
1. **"Yesterday" computed in server time (UTC), not the user's timezone.** For a user in UTC+3 at 01:00 local (22:00 UTC the previous day), "yesterday" in UTC is two local days ago, which causes skips. For users west of UTC (Los Angeles is UTC−7 until 2026-11-01), a 02:00 UTC job runs on the evening of their previous local day, so "yesterday" is two local days back and today's afternoon leaks in. Smell: `time.Now().AddDate(0,0,-1)` with no `In(loc)`.
2. **Day boundaries built in UTC.** `Truncate(24*time.Hour)` truncates to a **UTC** midnight, never local. This is a classic Go pitfall.
3. **DST.** Treating a day as 24h: a 23h or 25h day drops or doubles an hour, and adding `24*time.Hour` instead of `AddDate(0,0,1)` drifts.
4. **Inclusive end bound.** `BETWEEN start AND end` includes midnight of the next day. Use a half-open `[start, end)`.
5. **DB stores `timestamp without time zone`** and the app writes local times, so the comparison mixes zones.
6. **One cron run for all users** at a fixed UTC time instead of per-timezone scheduling.

Walking the evidence through the planted code (`now = 2026-10-27T02:00Z`). `Truncate` works on the absolute instant, so `today` is always UTC midnight, only displayed in the user's zone:

- Complaint 1 (Riyadh, UTC+3, 05:00 local on Oct 27): `today` = Oct 27 00:00Z = 03:00 Riyadh, so the window is `[Oct 26 03:00, Oct 27 03:00)` Riyadh. The lesson at 01:00 local on the 26th (Oct 25 22:00Z) falls before it; the review at 01:30 local on the 27th (Oct 26 22:30Z) falls inside. The label is `start.Format` → `2026-10-26`, `events=1`, matching the log.
- Complaint 2 (Los Angeles, UTC−7, 19:00 local on Oct 26): `today` = Oct 27 00:00Z = Oct 26 17:00 PDT, so the window is `[Oct 25 17:00, Oct 26 17:00)` PDT, labelled `2026-10-25`. It includes the afternoon of the 26th.
- London and Lisbon: since the clocks went back on 2026-10-25 they are on UTC+0, where UTC midnight is local midnight. During summer time (UTC+1) they were off by an hour too, with a small enough window that nobody noticed.

## How to reproduce and test it here
Go `testing` with the injected clock (`now func() time.Time`) and `time.LoadLocation`; the tests import `time/tzdata`.

- `TestYesterdayWindow_IsLocalCalendarDay` (shipped in `app/solution_test.go.txt`): table over `UTC`, `Asia/Riyadh`, `America/Los_Angeles` and `Pacific/Auckland` with `now = 2026-10-27T02:00Z`; assert `start`/`end` equal the local midnights of the previous calendar day, half-open `[start, end)`.
- `TestBuildSummary_RiyadhUserGetsOnlyYesterday` (shipped): the two events from the evidence; expect only the lesson, labelled `2026-10-26`.
- `TestYesterdayWindow_DSTFallBackIs25h` (shipped): `America/New_York` with `now` on 2026-11-02; `end.Sub(start) == 25h`. Add the spring-forward twin on 2026-03-09 (window for 2026-03-08 is 23h). 2026 US DST runs 2026-03-08 → 2026-11-01.
- An event at exactly 00:00:00 local belongs to the new day only.

## Fix
- Store `timestamptz` (UTC instant) and each user's IANA tz name.
- Build both bounds from calendar fields in the user's zone, never with `Truncate` or `±24h`:

  ```go
  n := now.In(loc)
  end := time.Date(n.Year(), n.Month(), n.Day(), 0, 0, 0, 0, loc)
  start := time.Date(n.Year(), n.Month(), n.Day()-1, 0, 0, 0, 0, loc)
  ```

  `time.Date` normalises `Day()-1` across month and year ends. In a zone whose DST change happens at midnight (local midnight does not exist that day), `time.Date` returns a time that is correct in one of the two offsets; the window is still contiguous because `start` of one day is `end` of the previous.
- Query `at >= start AND at < end`; label the summary with `start.Format("2006-01-02")` (already in `loc`).
- Load each distinct zone once per run, not per user.
- Lock it with the table test and both DST tests.

## What else is wrong with the job (task 4)
- **One run at 02:00 UTC for everyone.** For the Americas that is the previous local evening, so "yesterday" is not over for them in their terms and an email lands at 19:00. Schedule per zone: bucket users by tz (about 40 distinct offsets in practice), and run each bucket shortly after its local midnight plus a buffer for late-arriving events.
- **No idempotency.** A crash halfway through and a re-run sends duplicates. Record `(user_id, local_date)` before or with the send and skip existing rows.
- **Sequential loop, all-or-nothing visibility.** 18k users in one goroutine, errors only collected at the end, no retry of failed sends. Fan out with a bounded worker pool and retry failures per user.
- **Late events.** An event ingested after the run is never included; either delay by the max ingestion lag or send corrections.

## Debugging approach to narrate in the interview
1. Collect complaining users' timezones. Is it a pattern (all east of UTC skip, all west see today)?
2. Log the computed `[start,end)` per user together with the job's run time in UTC.
3. Check the column types (`timestamp` vs `timestamptz`) and the session `TimeZone` setting.
4. Reproduce with a fixed clock at the boundary times.

## Interview follow-ups
- Why an IANA name, not an offset? Offsets change with DST and law; the IANA name carries the rules.
- Late-arriving events? Delay the job by the max ingestion lag, or send corrections.
- Why is `Truncate(24h)` wrong? It truncates relative to the zero time in UTC, ignoring location.
- Testing time in general? Inject the clock and never call `time.Now()` deep in logic.
- Scaling per-tz jobs? Use about 40 distinct tz buckets, a queue per bucket, and an idempotent send keyed by `(user, date)`.

## Verification
- Planted bug: `now.In(loc).Truncate(24*time.Hour)` truncates to UTC midnight, not local midnight, and `Add(-24h)` ignores DST (hypotheses 2 and 3).
- `go vet` and `go test` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
