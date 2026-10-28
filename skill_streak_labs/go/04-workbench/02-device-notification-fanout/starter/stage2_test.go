package notify

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"
)

func TestStage2_OptOutPerCategory(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{Concurrency: 2})
	mustRegister(t, s, "u1", "t1", "t2", "t3")
	s.SetPreference("u1", "marketing", false)

	n := note("n1", "u1")
	n.Category = "marketing"
	r, err := s.Send(context.Background(), n)
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Skipped: 3})
	if p.TotalCalls() != 0 {
		t.Fatal("opted-out category reached the provider")
	}

	n2 := note("n2", "u1")
	n2.Category = "security"
	r, _ = s.Send(context.Background(), n2)
	wantReport(t, r, Report{Delivered: 3})

	s.SetPreference("u1", "marketing", true)
	n3 := note("n3", "u1")
	n3.Category = "marketing"
	r, _ = s.Send(context.Background(), n3)
	wantReport(t, r, Report{Delivered: 3})
}

func TestStage2_PreferenceCheckedAtSendTime(t *testing.T) {
	var s *Service
	var once sync.Once
	p := newFakeProvider(func(token string, n Notification) error {
		once.Do(func() { s.SetPreference("u1", n.Category, false) })
		return nil
	})
	s = New(p, newFakeClock(), Config{Concurrency: 1})
	mustRegister(t, s, "u1", tokens("t", 5)...)
	r, err := s.Send(context.Background(), note("n1", "u1"))
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Delivered: 1, Skipped: 4})
}

func TestStage2_CancelStopsRemainingSends(t *testing.T) {
	started := make(chan struct{})
	release := make(chan struct{})
	var once sync.Once
	p := newFakeProvider(func(token string, n Notification) error {
		first := false
		once.Do(func() { first = true; close(started) })
		if first {
			<-release
		}
		return nil
	})
	s := New(p, newFakeClock(), Config{Concurrency: 1})
	mustRegister(t, s, "u1", tokens("t", 10)...)

	type result struct {
		r   Report
		err error
	}
	done := make(chan result, 1)
	go func() {
		r, err := s.Send(context.Background(), note("n1", "u1"))
		done <- result{r, err}
	}()
	select {
	case <-started:
	case <-time.After(2 * time.Second):
		t.Fatal("provider never called")
	}
	s.Cancel("n1")
	close(release)
	select {
	case res := <-done:
		if !errors.Is(res.err, ErrCancelled) {
			t.Fatalf("err = %v, want ErrCancelled", res.err)
		}
		wantReport(t, res.r, Report{Delivered: 1, Skipped: 9})
	case <-time.After(2 * time.Second):
		t.Fatal("Send did not return after cancel")
	}
}

func TestStage2_CancelBeforeSend(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{Concurrency: 2})
	mustRegister(t, s, "u1", "t1", "t2")
	s.Cancel("n1")
	r, err := s.Send(context.Background(), note("n1", "u1"))
	if !errors.Is(err, ErrCancelled) {
		t.Fatalf("err = %v, want ErrCancelled", err)
	}
	wantReport(t, r, Report{Skipped: 2})
	if p.TotalCalls() != 0 {
		t.Fatal("cancelled notification reached the provider")
	}
	r, err = s.Send(context.Background(), note("n2", "u1"))
	if err != nil {
		t.Fatalf("other notification affected by cancel: %v", err)
	}
	wantReport(t, r, Report{Delivered: 2})
}
