# The Validator Slows Down at Peak

_Incident Drill · performance · 14 min_

## Incident report

- **Ticket:** PERF-310, opened by the SRE on call after the signup funnel SLO burned 40% of its monthly budget in one afternoon.
- **Impact:** `/validate` is called on every keystroke pause in the signup form. When it is slow, the form feels frozen and signups drop. Other endpoints on the same pods (`/healthz`, `/session`) slowed down at the same moments, and two pods failed liveness probes.
- **Frequency:** fine at normal traffic. Breaks every time traffic passes ~300 RPS per pod, for example during TV ad slots.

## Evidence

Load test against one pod (one Node 22 process, 1 vCPU), same valid payload for every request, 30 s per step:

```
rps    p50     p99     cpu    event_loop_delay_p99      heap_used
100    3.0ms   9ms     30%    6ms                       48 MB
200    4.1ms   17ms    60%    14ms                      61 MB
300    12ms    69ms    90%    66ms                      88 MB
350    0.8s    1.6s    100%   1.6s (still climbing)     140 MB
```

```
node --trace-gc at 350 rps (excerpt):
[1][0x...]   412301 ms: Scavenge 131.2 (152.4) -> 118.9 (152.4) MB, 6.1 / 0.0 ms  (average mu = 0.912) allocation failure;
[1][0x...]   412340 ms: Scavenge 133.0 (152.4) -> 119.2 (152.4) MB, 6.4 / 0.0 ms  (average mu = 0.910) allocation failure;
```

Adding pods helps linearly, so it is not a downstream dependency: `/validate` makes no network calls.

## System context

- `POST /validate` takes a flat JSON object (email, phone, postcode, country, name) and returns 200 or 422 with field errors.
- Rules live in `DEFAULT_RULES`; product edits them a few times a year. Signups from disposable email providers are rejected using a domain list shipped with each deploy (`FileDomainSource`).
- The validator also keeps counters that a debug endpoint exposes.
- Code: [`app/validate.ts`](app/validate.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (14 min)

1. From the numbers alone: is this I/O waiting, CPU on the event loop, or GC? Why do unrelated endpoints slow down too?
2. Find the hot-path waste in the code.
3. Write a test that fails on the current code and would catch a regression in CI, not just a benchmark you read by eye.
4. Fix it, and show before/after numbers.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/04-*/**/*.test.ts"
npm run typecheck
```

Profiling: write a 10-line script that calls `validate` in a loop and run it with `node --cpu-prof`, then open the `.cpuprofile` in Chrome DevTools (Performance tab) or speedscope.
