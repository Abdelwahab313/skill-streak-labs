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

Pod logs from one of the restarts:

```
fatal error: concurrent map writes

goroutine 4411 [running]:
internal/runtime/maps.fatal(...)
skillstreaklabs/clicks.(*Counter).Inc(...)
        clicks.go:48
skillstreaklabs/clicks.(*Counter).Handler.func1(...)
        clicks.go:99
net/http.HandlerFunc.ServeHTTP(...)
```

```
kube  Warning  BackOff  pod/click-svc-7c9d4  Back-off restarting failed container (exit code 2)
```

No errors in the sink (`INSERT ... ON CONFLICT DO UPDATE`); every batch it receives is written.

## System context

- `POST /click?campaign=<id>` increments an in-memory counter and returns 202 straight away.
- `Counter.Run` flushes aggregated counts to the sink every second, and once more on shutdown.
- 6 replicas behind a load balancer; each runs one `net/http` server.
- Code: [`app/clicks.go`](app/clicks.go). Existing tests: [`app/app_test.go`](app/app_test.go) (all green).

## Your task (22 min)

1. Explain both symptoms: the missing clicks and the crash.
2. Write a failing test first that reproduces them under concurrency.
3. Fix it without putting the database on the request path.
4. State how many clicks can still be lost on a hard crash after your fix, and why that is acceptable or not.

## How to run

From `skill_streak_labs/go/`:

```
go test -race ./02-incident-drills/03-vanishing-clicks/...
```

Use `-race`. Concurrency bugs can pass a plain `go test` run by luck.
