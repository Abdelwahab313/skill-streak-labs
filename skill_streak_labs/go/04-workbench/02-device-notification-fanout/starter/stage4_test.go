package notify

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"sync/atomic"
	"testing"
	"time"
)

var errUnavailable = errors.New("provider: 503 unavailable")

func TestStage4_TransientErrorRetriedWithBackoff(t *testing.T) {
	var n atomic.Int64
	p := newFakeProvider(func(token string, _ Notification) error {
		if n.Add(1) <= 2 {
			return errUnavailable
		}
		return nil
	})
	clock := newFakeClock()
	s := New(p, clock, Config{MaxAttempts: 5, BaseBackoff: 100 * time.Millisecond})
	mustRegister(t, s, "u1", "t1")
	r, err := s.Send(context.Background(), note("n1", "u1"))
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Delivered: 1})
	if p.Calls("t1") != 3 {
		t.Fatalf("provider calls = %d, want 3", p.Calls("t1"))
	}
	sl := clock.Sleeps()
	if len(sl) != 2 {
		t.Fatalf("sleeps = %v, want 2 backoff sleeps", sl)
	}
	if sl[0] < 100*time.Millisecond || sl[0] > 150*time.Millisecond {
		t.Fatalf("1st backoff = %v, want in [100ms, 150ms]", sl[0])
	}
	if sl[1] < 200*time.Millisecond || sl[1] > 300*time.Millisecond {
		t.Fatalf("2nd backoff = %v, want in [200ms, 300ms]", sl[1])
	}
}

func TestStage4_InvalidTokenRemovedNotRetried(t *testing.T) {
	p := newFakeProvider(func(token string, _ Notification) error {
		if token == "dead" {
			return fmt.Errorf("%w: BadDeviceToken", ErrInvalidToken)
		}
		return nil
	})
	clock := newFakeClock()
	s := New(p, clock, Config{MaxAttempts: 5, BaseBackoff: 100 * time.Millisecond})
	mustRegister(t, s, "u1", "alive", "dead")
	r, err := s.Send(context.Background(), note("n1", "u1"))
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Delivered: 1, Failed: 1})
	if p.Calls("dead") != 1 {
		t.Fatalf("dead token called %d times, want 1 (permanent errors are not retried)", p.Calls("dead"))
	}
	if len(clock.Sleeps()) != 0 {
		t.Fatalf("backed off on a permanent error: %v", clock.Sleeps())
	}
	if got := s.Devices("u1"); !slices.Equal(got, []string{"alive"}) {
		t.Fatalf("Devices = %v, want [alive] (dead token removed)", got)
	}
}

func TestStage4_MaxAttemptsThenFail(t *testing.T) {
	p := newFakeProvider(func(string, Notification) error { return errUnavailable })
	clock := newFakeClock()
	s := New(p, clock, Config{MaxAttempts: 3, BaseBackoff: 10 * time.Millisecond})
	mustRegister(t, s, "u1", "t1")
	r, err := s.Send(context.Background(), note("n1", "u1"))
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Failed: 1})
	if p.Calls("t1") != 3 || len(clock.Sleeps()) != 2 {
		t.Fatalf("calls=%d sleeps=%d, want 3 calls and 2 sleeps", p.Calls("t1"), len(clock.Sleeps()))
	}
	if got := s.Devices("u1"); len(got) != 1 {
		t.Fatalf("transient failures must not remove the token; Devices = %v", got)
	}
}

func TestStage4_ExpiredNotificationDropped(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{})
	mustRegister(t, s, "u1", "t1", "t2")
	n := note("n1", "u1")
	n.CreatedAt = t0.Add(-2 * time.Hour)
	n.TTL = time.Hour
	r, err := s.Send(context.Background(), n)
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Expired: 2})
	if p.TotalCalls() != 0 {
		t.Fatal("expired notification reached the provider")
	}
}

func TestStage4_ExpiresDuringRetries(t *testing.T) {
	p := newFakeProvider(func(string, Notification) error { return errUnavailable })
	s := New(p, newFakeClock(), Config{MaxAttempts: 10, BaseBackoff: 100 * time.Millisecond})
	mustRegister(t, s, "u1", "t1")
	n := note("n1", "u1")
	n.TTL = 250 * time.Millisecond
	r, err := s.Send(context.Background(), n)
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Expired: 1})
	if p.Calls("t1") != 2 {
		t.Fatalf("calls = %d, want 2 (attempt at t0, at ~100-150ms, then TTL passes)", p.Calls("t1"))
	}
}

func TestStage4_ZeroTTLNeverExpires(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{})
	mustRegister(t, s, "u1", "t1")
	n := note("n1", "u1")
	n.CreatedAt = t0.Add(-24 * 365 * time.Hour)
	r, _ := s.Send(context.Background(), n)
	wantReport(t, r, Report{Delivered: 1})
}
