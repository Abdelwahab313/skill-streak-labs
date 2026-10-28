package notify

import (
	"context"
	"errors"
	"fmt"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestStage3_ConcurrencyNeverExceedsLimit(t *testing.T) {
	var inflight, peak atomic.Int64
	p := newFakeProvider(func(token string, n Notification) error {
		cur := inflight.Add(1)
		for {
			old := peak.Load()
			if cur <= old || peak.CompareAndSwap(old, cur) {
				break
			}
		}
		time.Sleep(200 * time.Microsecond)
		inflight.Add(-1)
		return nil
	})
	s := New(p, newFakeClock(), Config{Concurrency: 20})
	users := make([]string, 2000)
	for i := range users {
		users[i] = fmt.Sprintf("u%04d", i)
		mustRegister(t, s, users[i], tokens(users[i], 5)...)
	}
	r, err := s.SendToUsers(context.Background(), users, note("n1", ""))
	if err != nil {
		t.Fatalf("SendToUsers: %v", err)
	}
	wantReport(t, r, Report{Delivered: 10_000})
	if pk := peak.Load(); pk > 20 {
		t.Fatalf("peak in-flight provider calls = %d, limit is 20", pk)
	} else if pk < 2 {
		t.Fatalf("peak in-flight = %d: delivery is sequential, not concurrent", pk)
	}
}

func TestStage3_AllResultsCollected(t *testing.T) {
	p := newFakeProvider(func(token string, n Notification) error {
		if strings.HasSuffix(token, "0") || strings.HasSuffix(token, "2") || strings.HasSuffix(token, "4") ||
			strings.HasSuffix(token, "6") || strings.HasSuffix(token, "8") {
			return fmt.Errorf("%w: unregistered", ErrInvalidToken)
		}
		return nil
	})
	s := New(p, newFakeClock(), Config{Concurrency: 16, MaxAttempts: 1})
	mustRegister(t, s, "u1", tokens("t", 1000)...)
	r, err := s.Send(context.Background(), note("n1", "u1"))
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Delivered: 500, Failed: 500})
}

func TestStage3_ConcurrentSendsDeliverAtMostOnce(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{Concurrency: 4})
	var wg sync.WaitGroup
	var delivered, errs atomic.Int64
	var firstErr atomic.Value
	record := func(err error) {
		if err != nil {
			errs.Add(1)
			firstErr.CompareAndSwap(nil, err.Error())
		}
	}
	for g := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			user := fmt.Sprintf("u%03d", g)
			for _, tok := range tokens(user, 5) {
				record(s.RegisterDevice(user, tok))
			}
			r, err := s.Send(context.Background(), note(fmt.Sprintf("n%03d", g), user))
			record(err)
			delivered.Add(int64(r.Delivered))
		}()
	}
	wg.Wait()
	if errs.Load() != 0 {
		t.Fatalf("%d calls returned errors, first: %v", errs.Load(), firstErr.Load())
	}
	if delivered.Load() != 500 {
		t.Fatalf("delivered = %d, want 500", delivered.Load())
	}
	sent := p.Sent()
	if len(sent) != 500 {
		t.Fatalf("distinct (notification, token) deliveries = %d, want 500", len(sent))
	}
	for k, c := range sent {
		if c != 1 {
			t.Fatalf("%s delivered %d times, want exactly 1", k, c)
		}
	}
}

func TestStage3_EachDeviceOncePerSend(t *testing.T) {
	// A repeated user in the list must not double-send.
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{Concurrency: 4})
	mustRegister(t, s, "u1", "a", "b")
	mustRegister(t, s, "u2", "c")
	r, err := s.SendToUsers(context.Background(), []string{"u1", "u1", "u2"}, note("n1", ""))
	if err != nil {
		t.Fatalf("SendToUsers: %v", err)
	}
	wantReport(t, r, Report{Delivered: 3})
	for k, c := range p.Sent() {
		if c != 1 {
			t.Fatalf("%s delivered %d times, want 1", k, c)
		}
	}

	// A token that moves from u1 to u2 while the fan-out runs is still sent once.
	var s2 *Service
	var moved atomic.Bool
	p2 := newFakeProvider(func(token string, n Notification) error {
		if token == "shared" && moved.CompareAndSwap(false, true) {
			done := make(chan error, 1)
			go func() { done <- s2.RegisterDevice("u2", "shared") }()
			select {
			case err := <-done:
				if err != nil {
					t.Errorf("RegisterDevice: %v", err)
				}
			case <-time.After(5 * time.Second):
				t.Error("RegisterDevice blocked while a provider call was in flight: don't hold the registry lock across provider calls")
			}
		}
		return nil
	})
	s2 = New(p2, newFakeClock(), Config{Concurrency: 1})
	mustRegister(t, s2, "u1", "shared")
	mustRegister(t, s2, "u2", "x")
	r, err = s2.SendToUsers(context.Background(), []string{"u1", "u2"}, note("n2", ""))
	if err != nil {
		t.Fatalf("SendToUsers: %v", err)
	}
	if c := p2.Sent()["n2/shared"]; c != 1 {
		t.Fatalf("moved token delivered %d times, want 1", c)
	}
	if total := r.Delivered + r.Failed + r.Skipped + r.Expired; total != 2 {
		t.Fatalf("report %+v has %d outcomes, want 2 (one per device)", r, total)
	}
}

func TestStage3_ContextCancelStopsWorkers(t *testing.T) {
	p := newFakeProvider(func(token string, n Notification) error {
		time.Sleep(time.Millisecond)
		return nil
	})
	s := New(p, newFakeClock(), Config{Concurrency: 8})
	mustRegister(t, s, "u1", tokens("t", 5000)...)
	before := runtime.NumGoroutine()

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	r, err := s.Send(ctx, note("n1", "u1"))
	if !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("err = %v, want context.DeadlineExceeded", err)
	}
	if r.Delivered >= 5000 {
		t.Fatalf("delivered all %d despite cancellation", r.Delivered)
	}
	if total := r.Delivered + r.Failed + r.Skipped + r.Expired; total != 5000 || r.Skipped == 0 {
		t.Fatalf("report %+v: want one outcome per device (sum 5000), with undispatched devices counted as Skipped", r)
	}
	deadline := time.Now().Add(2 * time.Second)
	for runtime.NumGoroutine() > before+1 {
		if time.Now().After(deadline) {
			t.Fatalf("goroutines leaked: before=%d now=%d", before, runtime.NumGoroutine())
		}
		time.Sleep(10 * time.Millisecond)
	}
}
