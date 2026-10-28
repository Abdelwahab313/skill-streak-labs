# Workers That Outlive the Pool

_Incident Drill · distributed · 20 min_

## Incident report

- **Ticket:** PLAT-512, opened by the platform team after a CPU and memory alert on the jobs service.
- **Impact:** idle CPU and heap grow until the pod is restarted. Every reload also produces a burst of failed jobs. Deploys are slow: every pod uses the full 30 s termination grace period and is then SIGKILLed.
- **Frequency:** grows in steps that line up with config reloads (`SIGHUP`, sent by the config sidecar about 40 times a day).

## Evidence

Active handles for one pod, from `process.getActiveResourcesInfo()` exported as a gauge (pool size is 16 workers):

```
time    event           active_timeouts   idle_cpu
08:00   pod start       17                1%
09:14   SIGHUP reload   33                2%
10:02   SIGHUP reload   49                3%
11:30   SIGHUP reload   65                4%
...
17:45   SIGHUP reload   657               31%
```

Log around one reload (queue had a backlog at the time):

```
11:30:00.002Z INFO  config.reload    workers=16
11:30:00.003Z INFO  pool.stopped
11:30:00.004Z INFO  pool.started     workers=16
11:30:00.006Z ERROR job failed: send_receipt order=ord_77120: AbortError: This operation was aborted
11:30:00.007Z ERROR job failed: send_receipt order=ord_77121: AbortError: This operation was aborted
... 212 more within 40 ms
```

Those 214 receipts were never sent and were not retried.

Deploy event:

```
kube  Normal   Killing  pod/jobs-6f8d9  Stopping container jobs
kube  Warning  Killing  pod/jobs-6f8d9  Container jobs exceeded termination grace period (30s), sending SIGKILL
```

The entrypoint calls `await service.shutdown()` on SIGTERM and then lets the process exit on its own.

## System context

- `JobService` owns a `Pool` and rebuilds it on every config reload so a new worker count takes effect. Jobs live in a shared queue (a Redis list in production, `JobQueue` here) that outlives any one pool.
- Each worker polls the queue on an interval; `stop()` is called on reload and on SIGTERM. Jobs receive an `AbortSignal` and pass it to `fetch`.
- The scheduler is injectable so tests can observe timers.
- Code: [`app/pool.ts`](app/pool.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (20 min)

1. Explain the step pattern in the gauge, the burst of `AbortError` failures, and the slow deploys from the code.
2. Write a failing test first that detects leaked workers without any third-party library.
3. Fix the pool lifecycle so `stop()` actually stops the workers, waits for in-flight jobs, and respects a deadline.
4. Say what happens to jobs still in the queue at shutdown, and what you would want instead.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/07-*/**/*.test.ts"
npm run typecheck
```
