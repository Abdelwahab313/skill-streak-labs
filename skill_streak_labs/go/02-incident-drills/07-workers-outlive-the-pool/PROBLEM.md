# Workers That Outlive the Pool

_Incident Drill · distributed · 20 min_

## Incident report

- **Ticket:** PLAT-512, opened by the platform team after a memory alert on the jobs service.
- **Impact:** memory and goroutine count grow until the pod restarts. Every reload also produces a burst of failed jobs.
- **Frequency:** grows in steps that line up with config reloads (`SIGHUP`, sent by the config sidecar about 40 times a day).

## Evidence

Goroutine gauge for one pod (pool size is 16 workers):

```
time    event           goroutines
08:00   pod start       31
09:14   SIGHUP reload   47
10:02   SIGHUP reload   63
11:30   SIGHUP reload   79
...
17:45   SIGHUP reload   671
```

`/debug/pprof/goroutine?debug=1` at 17:46:

```
656 @ 0x10046a1c8 0x10043d0c4 0x100521f38 0x100470a54
#   0x100521f37  skillstreaklabs/jobs.(*Pool).worker+0x87   pool.go:39

1 @ 0x10046a1c8 ... net/http.(*Server).Serve
...
```

Log around one reload (queue had a backlog at the time):

```
11:30:00.002Z INFO  config.reload    workers=16 queue=256
11:30:00.003Z INFO  pool.stopped
11:30:00.004Z INFO  pool.started     workers=16
11:30:00.004Z ERROR job failed: send_receipt order=ord_77120: context canceled
11:30:00.005Z ERROR job failed: send_receipt order=ord_77121: context canceled
... 212 more within 40 ms
```

Those 214 receipts were never sent and were not retried.

## System context

- `Service` owns a `Pool` and rebuilds it on every config reload so a new worker count takes effect.
- `Pool.Start` launches `size` workers that read from a buffered `jobs` channel; `Pool.Stop` is called on reload and on SIGTERM.
- Code: [`app/pool.go`](app/pool.go). Existing tests: [`app/app_test.go`](app/app_test.go) (all green).

## Your task (20 min)

1. Explain the step pattern in the gauge and the burst of `context canceled` failures from the code.
2. Write a failing test first that detects leaked goroutines without any third-party library.
3. Fix the pool lifecycle so `Stop` actually stops the workers, waits for in-flight jobs, and respects a deadline.
4. Say what happens to jobs still in the queue at shutdown, and what you would want instead.

## How to run

From `skill_streak_labs/go/`:

```
go test -race ./02-incident-drills/07-workers-outlive-the-pool/...
```
