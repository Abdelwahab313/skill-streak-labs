package jobq

import "testing"

func TestStage1_EnqueueDequeueAck(t *testing.T) {
	q := mustOpen(t, tempPath(t), newFakeClock(), Config{})
	id := mustEnqueue(t, q, "send-email")
	l := mustDequeue(t, q, "w1")
	if l.JobID != id || string(l.Payload) != "send-email" || l.Attempt != 1 || l.Owner != "w1" {
		t.Fatalf("lease = %+v, want job %s payload send-email attempt 1 owner w1", l, id)
	}
	if j := mustGet(t, q, id); j.State != StateInProgress {
		t.Fatalf("state after dequeue = %q, want in_progress", j.State)
	}
	wantEmpty(t, q, "w2")
	if err := q.Ack(l); err != nil {
		t.Fatalf("Ack: %v", err)
	}
	if j := mustGet(t, q, id); j.State != StateDone {
		t.Fatalf("state after ack = %q, want done", j.State)
	}
	wantEmpty(t, q, "w1")
}

func TestStage1_FIFO(t *testing.T) {
	q := mustOpen(t, "", newFakeClock(), Config{})
	for _, p := range []string{"a", "b", "c"} {
		mustEnqueue(t, q, p)
	}
	for _, want := range []string{"a", "b", "c"} {
		if got := string(mustDequeue(t, q, "w").Payload); got != want {
			t.Fatalf("dequeued %q, want %q", got, want)
		}
	}
	wantEmpty(t, q, "w")
}

func TestStage1_JobSurvivesRestart(t *testing.T) {
	path := tempPath(t)
	clock := newFakeClock()
	q := mustOpen(t, path, clock, Config{})
	done := mustEnqueue(t, q, "x")
	if err := q.Ack(mustDequeue(t, q, "w")); err != nil {
		t.Fatalf("Ack: %v", err)
	}
	pending := mustEnqueue(t, q, "y")
	if err := q.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}

	q2 := mustOpen(t, path, clock, Config{})
	if j := mustGet(t, q2, done); j.State != StateDone {
		t.Fatalf("acked job after restart: state %q, want done", j.State)
	}
	l := mustDequeue(t, q2, "w")
	if l.JobID != pending || string(l.Payload) != "y" {
		t.Fatalf("after restart dequeued %+v, want job %s", l, pending)
	}
	id3 := mustEnqueue(t, q2, "z")
	if id3 == done || id3 == pending {
		t.Fatalf("job ID %q reused after restart", id3)
	}
}

func TestStage1_UnackedJobNotLostOnCrash(t *testing.T) {
	path := tempPath(t)
	clock := newFakeClock()
	q := mustOpen(t, path, clock, Config{})
	id := mustEnqueue(t, q, "charge")
	mustDequeue(t, q, "w1")
	_ = q.Close() // worker "crashes" without acking

	q2 := mustOpen(t, path, clock, Config{})
	j := mustGet(t, q2, id)
	if j.State != StateInProgress || j.Attempts != 1 {
		t.Fatalf("after crash: %+v, want in_progress with 1 attempt (not deleted)", j)
	}
}

func TestStage1_UnknownJob(t *testing.T) {
	q := mustOpen(t, "", newFakeClock(), Config{})
	wantEmpty(t, q, "w")
	_, err := q.Get("nope")
	wantErr(t, err, ErrNotFound)
	wantErr(t, q.Ack(Lease{JobID: "nope", Owner: "w", Token: 1}), ErrNotFound)
	_, err = q.Dequeue("")
	wantErr(t, err, ErrInvalidArgument)
}
