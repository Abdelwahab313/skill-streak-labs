package jobq

import (
	"errors"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 1, 12, 0, 0, 0, time.UTC)

type fakeClock struct {
	mu  sync.Mutex
	now time.Time
}

func newFakeClock() *fakeClock { return &fakeClock{now: t0} }

func (c *fakeClock) Now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.now
}

func (c *fakeClock) Advance(d time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.now = c.now.Add(d)
}

func tempPath(t *testing.T) string {
	return filepath.Join(t.TempDir(), "queue.json")
}

func mustOpen(t *testing.T, path string, c Clock, cfg Config) *Queue {
	t.Helper()
	q, err := Open(path, c, cfg)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	if q == nil {
		t.Fatal("Open returned nil queue")
	}
	return q
}

func mustEnqueue(t *testing.T, q *Queue, payload string) string {
	t.Helper()
	id, err := q.Enqueue([]byte(payload))
	if err != nil {
		t.Fatalf("Enqueue(%q): %v", payload, err)
	}
	return id
}

func mustDequeue(t *testing.T, q *Queue, worker string) Lease {
	t.Helper()
	l, err := q.Dequeue(worker)
	if err != nil {
		t.Fatalf("Dequeue(%q): %v", worker, err)
	}
	return l
}

func mustGet(t *testing.T, q *Queue, id string) Job {
	t.Helper()
	j, err := q.Get(id)
	if err != nil {
		t.Fatalf("Get(%q): %v", id, err)
	}
	return j
}

func wantEmpty(t *testing.T, q *Queue, worker string) {
	t.Helper()
	l, err := q.Dequeue(worker)
	if !errors.Is(err, ErrEmpty) {
		t.Fatalf("Dequeue(%q) = %+v, %v; want ErrEmpty", worker, l, err)
	}
}

func wantErr(t *testing.T, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("err = %v, want %v", got, want)
	}
}
