package inventory

import (
	"errors"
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

// gateClock pauses the first Now() call after arm() until release().
type gateClock struct {
	*fakeClock
	mu      sync.Mutex
	armed   bool
	entered chan struct{}
	release chan struct{}
}

func newGateClock() *gateClock { return &gateClock{fakeClock: newFakeClock()} }

func (c *gateClock) arm() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.armed = true
	c.entered = make(chan struct{})
	c.release = make(chan struct{})
}

func (c *gateClock) Now() time.Time {
	c.mu.Lock()
	gate := c.armed
	c.armed = false
	entered, release := c.entered, c.release
	c.mu.Unlock()
	if gate {
		close(entered)
		<-release
	}
	return c.fakeClock.Now()
}

func mustAdd(t *testing.T, s *Service, sku string, qty int64) {
	t.Helper()
	if err := s.AddStock(sku, qty); err != nil {
		t.Fatalf("AddStock(%q, %d): %v", sku, qty, err)
	}
}

func mustReserve(t *testing.T, s *Service, sku string, qty int64) string {
	t.Helper()
	id, err := s.Reserve(sku, qty)
	if err != nil {
		t.Fatalf("Reserve(%q, %d): %v", sku, qty, err)
	}
	if id == "" {
		t.Fatal("Reserve returned an empty ID")
	}
	return id
}

func wantStock(t *testing.T, s *Service, sku string, want Stock) {
	t.Helper()
	got, err := s.Stock(sku)
	if err != nil {
		t.Fatalf("Stock(%q): %v", sku, err)
	}
	if got != want {
		t.Fatalf("Stock(%q) = %+v, want %+v", sku, got, want)
	}
}

func assertInvariant(t *testing.T, s *Service, sku string) Stock {
	t.Helper()
	st, err := s.Stock(sku)
	if err != nil {
		t.Fatalf("Stock(%q): %v", sku, err)
	}
	if st.Available < 0 || st.Reserved < 0 || st.Sold < 0 {
		t.Fatalf("%s: negative counter %+v", sku, st)
	}
	if st.Supplied != st.Available+st.Reserved+st.Sold {
		t.Fatalf("%s: invariant broken: supplied %d != available %d + reserved %d + sold %d",
			sku, st.Supplied, st.Available, st.Reserved, st.Sold)
	}
	return st
}

func wantState(t *testing.T, s *Service, id string, want State) {
	t.Helper()
	got, err := s.State(id)
	if err != nil {
		t.Fatalf("State(%q): %v", id, err)
	}
	if got != want {
		t.Fatalf("State(%q) = %q, want %q", id, got, want)
	}
}

func wantErr(t *testing.T, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("err = %v, want %v", got, want)
	}
}
