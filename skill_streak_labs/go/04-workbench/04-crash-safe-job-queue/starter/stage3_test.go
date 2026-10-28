package jobq

import (
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestStage3_NoDoubleClaim(t *testing.T) {
	q := mustOpen(t, "", newFakeClock(), Config{LeaseDuration: time.Hour})
	ids := make([]string, 1000)
	index := map[string]int{}
	for i := range ids {
		ids[i] = mustEnqueue(t, q, fmt.Sprint(i))
		index[ids[i]] = i
	}
	processed := make([]atomic.Int32, len(ids))
	var errs atomic.Int64
	var wg sync.WaitGroup
	for w := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			worker := fmt.Sprintf("w%d", w)
			for {
				l, err := q.Dequeue(worker)
				if errors.Is(err, ErrEmpty) {
					return
				}
				if err != nil {
					errs.Add(1)
					return
				}
				processed[index[l.JobID]].Add(1)
				if q.Ack(l) != nil {
					errs.Add(1)
				}
			}
		}()
	}
	wg.Wait()
	if errs.Load() != 0 {
		t.Fatalf("%d dequeue/ack errors", errs.Load())
	}
	for i, id := range ids {
		if n := processed[i].Load(); n != 1 {
			t.Fatalf("job %s processed %d times, want exactly 1", id, n)
		}
		if j := mustGet(t, q, id); j.State != StateDone {
			t.Fatalf("job %s state %q, want done", id, j.State)
		}
	}
}

func TestStage3_CrashedWorkerJobReclaimed(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{LeaseDuration: 30 * time.Second})
	id := mustEnqueue(t, q, "x")
	first := mustDequeue(t, q, "w1")
	clock.Advance(29 * time.Second)
	wantEmpty(t, q, "w2")
	clock.Advance(time.Second)
	second := mustDequeue(t, q, "w2")
	if second.JobID != id || second.Attempt != 2 || second.Token <= first.Token {
		t.Fatalf("reclaimed lease %+v; want same job, attempt 2, token > %d", second, first.Token)
	}
}

func TestStage3_StaleOwnerIsFencedOut(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{LeaseDuration: 30 * time.Second})
	id := mustEnqueue(t, q, "x")
	a := mustDequeue(t, q, "w1")
	clock.Advance(31 * time.Second) // w1 is slow; its lease lapses
	b := mustDequeue(t, q, "w2")

	wantErr(t, q.Ack(a), ErrLeaseLost)
	wantErr(t, q.Fail(a, "late"), ErrLeaseLost)
	wantErr(t, q.Heartbeat(a), ErrLeaseLost)
	j := mustGet(t, q, id)
	if j.State != StateInProgress || j.Owner != "w2" {
		t.Fatalf("stale owner changed the job: %+v", j)
	}
	if err := q.Ack(b); err != nil {
		t.Fatalf("current owner Ack: %v", err)
	}
}

func TestStage3_HeartbeatKeepsLease(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{LeaseDuration: 30 * time.Second})
	mustEnqueue(t, q, "x")
	l := mustDequeue(t, q, "w1")
	for range 5 {
		clock.Advance(20 * time.Second)
		if err := q.Heartbeat(l); err != nil {
			t.Fatalf("Heartbeat: %v", err)
		}
		wantEmpty(t, q, "w2")
	}
	if err := q.Ack(l); err != nil {
		t.Fatalf("Ack after heartbeats: %v", err)
	}
}

func TestStage3_ConcurrentReclaimHasSingleOwner(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{LeaseDuration: 10 * time.Second})
	mustEnqueue(t, q, "x")
	mustDequeue(t, q, "crashed")
	clock.Advance(10 * time.Second)

	var winners, empties, other atomic.Int64
	var wg sync.WaitGroup
	for w := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := q.Dequeue(fmt.Sprintf("w%d", w))
			switch {
			case err == nil:
				winners.Add(1)
			case errors.Is(err, ErrEmpty):
				empties.Add(1)
			default:
				other.Add(1)
			}
		}()
	}
	wg.Wait()
	if winners.Load() != 1 || empties.Load() != 99 || other.Load() != 0 {
		t.Fatalf("winners=%d empty=%d other=%d, want 1/99/0", winners.Load(), empties.Load(), other.Load())
	}
}
