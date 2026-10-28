package jobq

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestStage4_PoisonJobDeadLettered(t *testing.T) {
	q := mustOpen(t, "", newFakeClock(), Config{MaxAttempts: 3})
	id := mustEnqueue(t, q, "poison")
	for i := range 3 {
		if err := q.Fail(mustDequeue(t, q, "w"), "panic: nil map"); err != nil {
			t.Fatalf("Fail #%d: %v", i+1, err)
		}
	}
	wantEmpty(t, q, "w")
	j := mustGet(t, q, id)
	if j.State != StateDead || j.Attempts != 3 {
		t.Fatalf("job %+v, want dead after 3 attempts", j)
	}
	dl := q.DeadLetters()
	if len(dl) != 1 || dl[0].ID != id || dl[0].LastError != "panic: nil map" {
		t.Fatalf("DeadLetters = %+v, want [%s with LastError]", dl, id)
	}

	if err := q.Requeue(id); err != nil {
		t.Fatalf("Requeue: %v", err)
	}
	if j := mustGet(t, q, id); j.State != StateReady || j.Attempts != 0 {
		t.Fatalf("after requeue %+v, want ready with 0 attempts", j)
	}
	if l := mustDequeue(t, q, "w"); l.JobID != id {
		t.Fatalf("dequeued %s, want requeued %s", l.JobID, id)
	}
	if len(q.DeadLetters()) != 0 {
		t.Fatal("requeued job still listed as dead")
	}
}

func TestStage4_LeaseExpiriesCountTowardMaxAttempts(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{MaxAttempts: 2, LeaseDuration: 10 * time.Second})
	id := mustEnqueue(t, q, "crashes-worker")
	mustDequeue(t, q, "w1")
	clock.Advance(10 * time.Second)
	mustDequeue(t, q, "w2")
	clock.Advance(10 * time.Second)
	wantEmpty(t, q, "w3")
	if j := mustGet(t, q, id); j.State != StateDead {
		t.Fatalf("job %+v, want dead after 2 lease expiries", j)
	}
}

func TestStage4_RequeueErrors(t *testing.T) {
	q := mustOpen(t, "", newFakeClock(), Config{})
	id := mustEnqueue(t, q, "x")
	wantErr(t, q.Requeue(id), ErrNotDead)
	wantErr(t, q.Requeue("nope"), ErrNotFound)
}

func TestStage4_IdempotentEnqueue(t *testing.T) {
	path := tempPath(t)
	clock := newFakeClock()
	q := mustOpen(t, path, clock, Config{})
	var created atomic.Int64
	ids := make([]string, 100)
	var wg sync.WaitGroup
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			id, isNew, err := q.EnqueueWithKey("order-42-receipt", []byte("x"))
			if err != nil {
				t.Errorf("EnqueueWithKey: %v", err)
				return
			}
			if isNew {
				created.Add(1)
			}
			ids[i] = id
		}()
	}
	wg.Wait()
	if created.Load() != 1 {
		t.Fatalf("created = %d, want exactly 1", created.Load())
	}
	for _, id := range ids {
		if id != ids[0] {
			t.Fatalf("got different IDs %q and %q for one key", ids[0], id)
		}
	}
	mustDequeue(t, q, "w")
	wantEmpty(t, q, "w")
	_ = q.Close()

	q2 := mustOpen(t, path, clock, Config{})
	id, isNew, err := q2.EnqueueWithKey("order-42-receipt", []byte("x"))
	if err != nil || isNew || id != ids[0] {
		t.Fatalf("after restart EnqueueWithKey = %q, %v, %v; want %q, false, nil", id, isNew, err, ids[0])
	}
	_, _, err = q2.EnqueueWithKey("", []byte("x"))
	wantErr(t, err, ErrInvalidArgument)
}

func TestStage4_FencingTokenStrictlyIncreases(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{LeaseDuration: 5 * time.Second})
	mustEnqueue(t, q, "x")
	var last int64
	for i := range 5 {
		l := mustDequeue(t, q, "w")
		if l.Token <= last {
			t.Fatalf("claim %d token %d, want > %d", i+1, l.Token, last)
		}
		last = l.Token
		clock.Advance(5 * time.Second)
	}
}
