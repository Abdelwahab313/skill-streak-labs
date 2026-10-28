# Yesterday's Digest Shows Today

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · ops · 18 min_

## Symptom
The "yesterday's activity" email shows today's data, or skips part of a day. It is a timezone bug.

## Likely root causes
1. **Local date, UTC boundaries.** The code correctly asks `Intl.DateTimeFormat` for the user's local date (`"2026-10-27"`), then does `new Date("2026-10-27")`. Date-only ISO strings are parsed as **UTC** midnight (date-time strings without an offset are parsed as local time — a separate trap). So the window is the right calendar date shifted by the user's UTC offset. Smell: `new Date(dateString)` or `setHours(0,0,0,0)` in a process that runs with `TZ=UTC`.
2. **DST.** `end - 24 * 60 * 60 * 1000` assumes every day is 24h. Local days are 23h or 25h on DST changes.
3. **"Yesterday" in server time.** `new Date(Date.now() - 86400000)` with no zone at all.
4. **Inclusive end bound.** `BETWEEN start AND end` includes midnight of the next day; use `[start, end)`.
5. **`timestamp without time zone`** columns plus app-written local times, so comparisons mix zones.
6. **One cron run for all users** at a fixed UTC time.

Walking complaint 1 (Riyadh, job at 02:00Z = 05:00 local on Oct 27): local date `2026-10-27` → window `[Oct 26 00:00Z, Oct 27 00:00Z)` = `[Oct 26 03:00, Oct 27 03:00)` Riyadh. The lesson at 01:00 local on the 26th falls before it; the review at 01:30 local on the 27th falls inside. Complaint 2 (LA, 19:00 PDT on Oct 26): window `[Oct 25 00:00Z, Oct 26 00:00Z)` = `[Oct 24 17:00, Oct 25 17:00)` PDT.

## How to reproduce and test it here
- `yesterday window is the local calendar day`: table over `UTC`, `Asia/Riyadh`, `America/Los_Angeles`, `Pacific/Auckland` with `now = 2026-10-27T02:00Z`; compare `start`/`end` ISO strings against local midnights written with explicit offsets.
- `Riyadh user gets only yesterday`: the two events from the evidence; expect only the lesson.
- `DST fall-back day in New York lasts 25h`: `now = 2026-11-02T12:00-05:00`; `end - start === 25h`. (2026 US DST: starts 2026-03-08, ends 2026-11-01 — verified with Python `zoneinfo` 2026-10-27.)
- Event at exactly 00:00:00 local belongs to the new day only.
- Run the suite under `TZ=Asia/Tokyo node --test ...` too: the result must not depend on the server's zone.

## Fix
- Compute the first instant of a calendar date in the user's zone, for both bounds. With no dependencies:

  ```ts
  function offsetMs(instant: number, timeZone: string): number {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    }).formatToParts(instant);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const asUTC = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
    return asUTC - Math.floor(instant / 1000) * 1000;
  }

  // Local midnight of y-m-d, or the first valid time when a DST change skips midnight.
  function localMidnight(y: number, m: number, d: number, timeZone: string): Date {
    const guess = Date.UTC(y, m - 1, d); // Date.UTC normalises d = 0 to the previous month's last day
    const target = new Date(guess).toISOString().slice(0, 10);
    const first = guess - offsetMs(guess, timeZone);
    const second = guess - offsetMs(first, timeZone); // corrects when the offset differs at midnight
    return new Date(localDate(new Date(second), timeZone) === target ? second : first);
  }

  export function yesterdayWindow(now: Date, timeZone: string) {
    const [y, m, d] = localDate(now, timeZone).split('-').map(Number);
    return { start: localMidnight(y, m, d - 1, timeZone), end: localMidnight(y, m, d, timeZone) };
  }
  ```

  The second offset lookup matters when the zone's offset at UTC midnight differs from its offset at local midnight (Auckland's spring-forward day). The fallback to `first` covers zones where DST skips midnight itself (Santiago on 2026-09-06 jumps from 00:00 to 01:00, so that day starts at 01:00 −03).
- Or use a library: Luxon `DateTime.fromObject({ year, month, day }, { zone }).startOf('day')`, or `date-fns-tz` `fromZonedTime`. `Temporal` (`Temporal.PlainDate.from(...).toZonedDateTime(zone)`) does this natively, but Node 22 does not ship it.
- `start` = local midnight of the previous calendar date (not `end - 24h`).
- Label with the local date (`localDate(start, u.tz)`), not `toISOString().slice(0, 10)`.
- Schedule per zone: bucket users by tz and run after their local midnight + a buffer for late events; send idempotently keyed by `(user, date)`.
- Verified 2026-10-28 in a scratch copy: the 3 repro tests and 3 existing tests pass, also under `TZ=Asia/Tokyo` and `TZ=America/Los_Angeles`. Window lengths checked against Python `zoneinfo`: New York 2026-03-08 = 23 h, 2026-11-01 = 25 h; Auckland 2026-09-27 = 23 h; Santiago 2026-09-06 = 23 h starting 04:00Z.

## What else is wrong with the job (task 4)
- **One run at 02:00 UTC for everyone.** For the Americas that is the previous local evening, so "yesterday" is two local days back and the email lands at 19:00. Schedule per zone: bucket users by tz and run each bucket shortly after its local midnight plus a buffer for late-arriving events.
- **No idempotency.** A crash halfway and a re-run sends duplicates. Record `(user_id, local_date)` with the send and skip existing rows.
- **Sequential `await` loop.** 18k users one at a time, errors only collected at the end, no retry. Use a bounded-concurrency pool and per-user retries.
- **Late events.** Anything ingested after the run is never included; delay by the max ingestion lag or send corrections.

## Debugging approach to narrate in the interview
1. Collect complaining users' zones. East of UTC lose their early morning; west of UTC get a window shifted into the previous day.
2. Log the computed `[start, end)` in ISO with offsets, plus the job's run time.
3. Check column types (`timestamp` vs `timestamptz`) and the session `TimeZone`.
4. Reproduce with a fixed clock at boundary times.

## Interview follow-ups
- Why an IANA name, not an offset? Offsets change with DST and law; the IANA name carries the rules.
- `new Date('2026-10-27')` vs `new Date('2026-10-27T00:00')`? The first is UTC midnight, the second is local midnight of the server process.
- Late-arriving events? Delay the job by the max ingestion lag, or send corrections.
- Testing time? Inject the clock (`now: () => Date`); `node:test` also has `mock.timers` for `Date`/timers.
- Scaling per-tz jobs? ~40 distinct tz buckets, a queue per bucket, idempotent sends.

## Verification
- Planted bug: `yesterdayWindow` builds `end` with `new Date(localDateString)` (UTC midnight, hypothesis 1) and `start = end - 24h` (hypothesis 2); the label uses `start.toISOString()`.
- `node --test` passes on `app/` (3 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts`: all 3 tests fail on the buggy code; with the `formatToParts` fix in a scratch copy all 6 tests pass.
- repro verified failing: yes
