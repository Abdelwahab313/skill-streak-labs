package jobq

import (
	"testing"
	"time"
)

func wantRunAtIn(t *testing.T, j Job, now time.Time, lo, hi time.Duration) {
	t.Helper()
	d := j.RunAt.Sub(now)
	if d < lo || d > hi {
		t.Fatalf("RunAt = now+%v, want in [%v, %v]", d, lo, hi)
	}
}

func TestStage2_FailRetriesWithExponentialBackoff(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{BaseBackoff: time.Second, MaxBackoff: time.Minute})
	id := mustEnqueue(t, q, "x")

	if err := q.Fail(mustDequeue(t, q, "w"), "boom"); err != nil {
		t.Fatalf("Fail: %v", err)
	}
	j := mustGet(t, q, id)
	if j.State != StateReady || j.Attempts != 1 || j.LastError != "boom" {
		t.Fatalf("after fail: %+v, want ready, 1 attempt, LastError boom", j)
	}
	wantRunAtIn(t, j, clock.Now(), time.Second, 1500*time.Millisecond)
	wantEmpty(t, q, "w")

	clock.Advance(2 * time.Second)
	l := mustDequeue(t, q, "w")
	if l.Attempt != 2 {
		t.Fatalf("attempt = %d, want 2", l.Attempt)
	}
	if err := q.Fail(l, "boom again"); err != nil {
		t.Fatalf("Fail: %v", err)
	}
	wantRunAtIn(t, mustGet(t, q, id), clock.Now(), 2*time.Second, 3*time.Second)
}

func TestStage2_BackoffIsCapped(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{BaseBackoff: time.Second, MaxBackoff: 4 * time.Second})
	id := mustEnqueue(t, q, "x")
	for i := range 6 {
		if i > 0 {
			clock.Advance(time.Hour)
		}
		if err := q.Fail(mustDequeue(t, q, "w"), "boom"); err != nil {
			t.Fatalf("Fail: %v", err)
		}
	}
	// 6th failure: uncapped delay would be 32s; the cap holds it at 4s (+ up to 50% jitter).
	wantRunAtIn(t, mustGet(t, q, id), clock.Now(), 4*time.Second, 6*time.Second)
}

func TestStage2_DelayedJobDoesNotBlockOthers(t *testing.T) {
	clock := newFakeClock()
	q := mustOpen(t, "", clock, Config{BaseBackoff: time.Minute})
	mustEnqueue(t, q, "slow")
	if err := q.Fail(mustDequeue(t, q, "w"), "boom"); err != nil {
		t.Fatalf("Fail: %v", err)
	}
	mustEnqueue(t, q, "fresh")
	fresh := mustDequeue(t, q, "w")
	if string(fresh.Payload) != "fresh" {
		t.Fatalf("dequeued %q, want fresh (slow is backing off)", fresh.Payload)
	}
	if err := q.Ack(fresh); err != nil {
		t.Fatalf("Ack: %v", err)
	}
	wantEmpty(t, q, "w")
	clock.Advance(2 * time.Minute)
	if got := string(mustDequeue(t, q, "w").Payload); got != "slow" {
		t.Fatalf("dequeued %q, want slow after its backoff", got)
	}
}

func TestStage2_AttemptsAndRunAtPersisted(t *testing.T) {
	path := tempPath(t)
	clock := newFakeClock()
	q := mustOpen(t, path, clock, Config{BaseBackoff: time.Minute})
	id := mustEnqueue(t, q, "x")
	if err := q.Fail(mustDequeue(t, q, "w"), "boom"); err != nil {
		t.Fatalf("Fail: %v", err)
	}
	before := mustGet(t, q, id)
	_ = q.Close()

	q2 := mustOpen(t, path, clock, Config{BaseBackoff: time.Minute})
	after := mustGet(t, q2, id)
	if after.Attempts != 1 || !after.RunAt.Equal(before.RunAt) || after.LastError != "boom" {
		t.Fatalf("after restart %+v, want attempts 1, RunAt %v, LastError boom", after, before.RunAt)
	}
	wantEmpty(t, q2, "w")
}
