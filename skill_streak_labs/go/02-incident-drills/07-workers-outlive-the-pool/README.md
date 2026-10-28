# Workers That Outlive the Pool

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · distributed · 20 min_

## Symptom
The background-job worker pool leaks workers on every service restart. The lifecycle is wrong.

## Likely root causes
1. **Workers never told to stop.** A `for job := range jobs` loop over a channel that nobody closes, or a `for { select { case j := <-jobs: } }` with no `ctx.Done()` case, so goroutines block forever. Smell: no `close(jobs)` and no context in the worker signature.
2. **`Stop()` does not wait.** It cancels but returns before the workers exit (no `sync.WaitGroup`), so in-flight jobs are killed or keep running after "shutdown".
3. **Restart creates a new pool without stopping the old one** (hot reload / `Start()` called twice). Old goroutines stay alive. Smell: `Start` not idempotent, no state guard.
4. **Worker blocked on send** to a results channel nobody reads anymore, so it can never observe cancellation.
5. **Job does blocking I/O without a context** (`http.Get` with no timeout), so the worker cannot exit even after cancel.
6. **`wg.Add` called inside the goroutine** (a race with `wg.Wait`), so Wait returns early.

## How to reproduce and test it here
Go `testing`, stdlib only: count goroutines with `runtime.NumGoroutine()` and poll briefly, because exiting goroutines take a moment to be reaped.

- `TestPool_StopReleasesAllWorkers` (shipped in `app/solution_test.go.txt`): record the baseline, start 8 workers, submit 50 jobs, `Stop`, then poll until `runtime.NumGoroutine() <= baseline` (1 s budget). Buggy: the 8 workers stay parked in `range p.jobs`.
- `TestService_ReloadDoesNotAccumulateWorkers` (shipped): reload 20 times and assert the goroutine count returns to the steady state. Buggy: +4 goroutines per reload with 4 workers, the same pattern as +16 per SIGHUP with `workers=16` in the evidence.
- `TestPool_SubmitRacingStopNeverPanics`: 8 goroutines `Submit` while `Stop` runs, 200 rounds; every error is `nil` or `ErrPoolStopped`. This is the test that catches the naive "just close the channel" fix (it panics with `send on closed channel`).
- `TestPool_StopDeadlineCancelsStuckJob`: a job blocks on `<-ctx.Done()`; `Stop` with a 50 ms deadline returns `context.DeadlineExceeded` and the worker exits after the cancel.
- Run with `go test -race -count=20`. `go.uber.org/goleak` (`defer goleak.VerifyNone(t)`) gives a better report with stacks if your module allows a test dependency; this one is stdlib-only.

## Fix
Stop must (1) refuse new work, (2) let the workers finish and exit, and (3) wait, with a deadline:

```go
type Pool struct {
	size    int
	jobs    chan Job
	cancel  context.CancelFunc
	onError func(error)
	wg      sync.WaitGroup

	mu      sync.RWMutex // Submit holds R across its send, so Stop can close jobs safely
	stopped bool
}

func (p *Pool) Start(ctx context.Context) {
	ctx, p.cancel = context.WithCancel(ctx)
	p.wg.Add(p.size) // before the goroutines start, never inside them
	for i := 0; i < p.size; i++ {
		go func() {
			defer p.wg.Done()
			p.worker(ctx)
		}()
	}
}

func (p *Pool) Submit(ctx context.Context, job Job) error {
	p.mu.RLock()
	defer p.mu.RUnlock()
	if p.stopped {
		return ErrPoolStopped
	}
	select {
	case p.jobs <- job:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Stop refuses new jobs, lets the workers drain the queue, and cancels
// running jobs if ctx expires first.
func (p *Pool) Stop(ctx context.Context) error {
	p.mu.Lock()
	if p.stopped {
		p.mu.Unlock()
		return nil
	}
	p.stopped = true
	close(p.jobs)
	p.mu.Unlock()

	done := make(chan struct{})
	go func() { p.wg.Wait(); close(done) }()
	defer func() {
		if p.cancel != nil {
			p.cancel()
		}
	}()
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}
```

- Why the lock across the send: in the original `Submit`, the `stopped` check and the send are two steps. If `Stop` closes the channel between them, the send panics. Holding the read lock across the send makes "check, then send" atomic with respect to `Stop`, which takes the write lock to close. Trade-off: a `Submit` blocked on a full queue delays `Stop` until a worker frees a slot or the caller's ctx expires; workers keep draining meanwhile, so it cannot deadlock.
- Alternative without closing: keep the channel open, give the pool a `done` channel, and have workers `select` on `ctx.Done()` as well as `p.jobs`. Then decide explicitly what happens to jobs still buffered (drop with an error, or persist).
- `Reload` should start the new pool, swap it in under `s.mu`, and only then stop the old one outside the lock, so submissions are not blocked while the old pool drains.
- Pass `ctx` into every job and use it for all I/O; a job that ignores it can only be abandoned, never stopped.
- Wire `Shutdown` to `signal.NotifyContext(ctx, syscall.SIGTERM)` and call it after `http.Server.Shutdown`.
- Verified 2026-10-28 in a scratch copy: with this fix the two shipped repro tests, both extra tests above and the 4 existing tests pass under `go test -race -count=3`. The naive variant (close in `Stop`, `Submit` unchanged) panics with `send on closed channel` in the racing test.

## Debugging approach to narrate in the interview
1. Measure: the goroutine count (`/debug/pprof/goroutine?debug=2`) grows by N per restart.
2. Read the goroutine dump. The leaked stacks show where they block (chan receive in `worker.run`, chan send, net read).
3. Map each blocked site to a missing signal (no close, no ctx case, no timeout).
4. Write a goroutine-count test that fails, then fix it.

## Interview follow-ups
- Who closes a channel? The sender or owner only, exactly once. Never close from the receiver side.
- Graceful vs hard shutdown? Drain in-flight jobs within a budget (e.g. under k8s `terminationGracePeriodSeconds`), then cancel and requeue the rest.
- Jobs lost on crash? Use a durable queue with ack after completion (visibility timeout / lease), so unacked jobs reappear.
- errgroup? `errgroup.WithContext` gives cancel-on-first-error + Wait in one; `SetLimit` bounds concurrency.
- How do k8s and Go shutdown interact? SIGTERM, readiness goes false, the LB drains, then the app stops intake and drains workers; SIGKILL comes after the grace period.

## Verification
- Planted bug: workers `range` over a channel nobody closes and `Stop` only cancels the context without waiting, so every reload leaks `size` goroutines and old workers drain their backlog with a cancelled context (hypotheses 1, 2 and 3).
- `go vet` and `go test -race` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
