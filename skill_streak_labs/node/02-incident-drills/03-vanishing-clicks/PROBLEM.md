# Vanishing Clicks

_Incident Drill · distributed · 22 min_

## Incident report

- **Ticket:** GROWTH-77, opened by the marketing analytics team.
- **Impact:** campaign click counts in the dashboard are 3–9% lower than the CDN's request logs. During the Black Friday email blast the click service also restarted four times.
- **Frequency:** the gap only shows above roughly 200 clicks/s per instance. At night the numbers match.

## Evidence

Comparison for one hour on 2026-10-24:

```
campaign       cdn_requests  stored_clicks  gap
spring-sale    412,880       381,004        -7.7%
newsletter     18,220        18,220          0.0%
retarget-q4    96,410        91,233         -5.4%
```

Sink latency during the blast (Postgres batch upsert):

```
sink_write_ms  p50=4   p99=38    (normal hour)
sink_write_ms  p50=61  p99=2000  (blast hour, 2000 = client timeout)
```

Container logs from one of the restarts:

```
file:///app/dist/sink.js:22
            throw new Error('sink write timeout after 2000ms');
                  ^

Error: sink write timeout after 2000ms
    at PgSink.write (file:///app/dist/sink.js:22:19)
    at async Counter.flush (file:///app/dist/clicks.js:41:9)

Node.js v22.22.3
```

```
kube  Warning  BackOff  pod/click-svc-7c9d4  Back-off restarting failed container (exit code 1)
```

Every batch the sink accepts is written; the sink never partially applies a batch.

## System context

- `POST /click?campaign=<id>` increments an in-memory counter and returns 202 straight away.
- `Counter.start(1000)` flushes aggregated counts to the sink every second; `stop()` flushes once more on SIGTERM.
- 6 replicas behind a load balancer; each is one Node process (`node:http`), no cluster module.
- Code: [`app/clicks.ts`](app/clicks.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (22 min)

1. Explain both symptoms: the missing clicks and the restarts.
2. Write failing tests first that reproduce them.
3. Fix it without putting the database on the request path.
4. State how many clicks can still be lost on a hard crash after your fix, and why that is acceptable or not.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/03-*/**/*.test.ts"
npm run typecheck
```

Node is single-threaded, but every `await` is a point where other requests run.
