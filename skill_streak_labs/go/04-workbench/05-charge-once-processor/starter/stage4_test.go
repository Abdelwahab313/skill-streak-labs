package payments

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
)

var errDBDown = errors.New("db: commit failed")

func eventTypes(evs []Event) []string {
	out := make([]string, len(evs))
	for i, e := range evs {
		out[i] = e.Type
	}
	return out
}

func TestStage4_EventsWrittenWithEachStateChange(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	resp := mustCharge(t, p, req("m1", "k1", 1000))
	mustStep(t, "Refund")(p.Refund(resp.PaymentID, 400))
	evs := p.Pending()
	want := []string{"payment.authorized", "payment.captured", "payment.refunded"}
	if fmt.Sprint(eventTypes(evs)) != fmt.Sprint(want) {
		t.Fatalf("pending events %v, want %v", eventTypes(evs), want)
	}
	for i, e := range evs {
		if e.PaymentID != resp.PaymentID || e.ID == "" {
			t.Fatalf("event %d = %+v, want payment %s and an ID", i, e, resp.PaymentID)
		}
		if i > 0 && e.Seq <= evs[i-1].Seq {
			t.Fatalf("Seq not increasing: %+v", evs)
		}
	}
	// A replayed retry must not emit anything new.
	mustCharge(t, p, req("m1", "k1", 1000))
	if len(p.Pending()) != 3 {
		t.Fatalf("replay emitted events: %v", eventTypes(p.Pending()))
	}
}

func TestStage4_FailedCommitLeavesNoStateAndNoEvent(t *testing.T) {
	var failing atomic.Bool
	p := New(newFakePSP(nil), Config{CommitHook: func(Payment) error {
		if failing.Load() {
			return errDBDown
		}
		return nil
	}})
	pay := mustCreate(t, p, 1000)
	failing.Store(true)
	_, err := p.Authorize(pay.ID)
	wantErr(t, err, errDBDown)
	if got := mustGet(t, p, pay.ID); got.Status != StatusCreated {
		t.Fatalf("status %q after failed commit, want created", got.Status)
	}
	if n := len(p.Pending()); n != 0 {
		t.Fatalf("%d events written for a rolled-back change", n)
	}
	failing.Store(false)
	mustStep(t, "Authorize")(p.Authorize(pay.ID))
	if got := eventTypes(p.Pending()); len(got) != 1 || got[0] != "payment.authorized" {
		t.Fatalf("pending %v, want [payment.authorized]", got)
	}
}

func TestStage4_FailedCommitAfterChargeRecoversWithoutDoubleCharge(t *testing.T) {
	var failNext atomic.Bool
	failNext.Store(true)
	psp := newFakePSP(nil)
	p := New(psp, Config{CommitHook: func(pay Payment) error {
		if pay.Status == StatusCaptured && failNext.CompareAndSwap(true, false) {
			return errDBDown
		}
		return nil
	}})
	resp, err := p.Charge(context.Background(), req("m1", "k1", 1000))
	if err == nil {
		t.Fatal("Charge succeeded although its commit failed")
	}
	if !errors.Is(err, errDBDown) || errors.Is(err, ErrDeclined) {
		t.Fatalf("err = %v, want an unknown-outcome error wrapping the commit hook error", err)
	}
	if resp.PaymentID != "" {
		if got := mustGet(t, p, resp.PaymentID); got.Status == StatusCaptured {
			t.Fatal("payment shows captured although the commit failed")
		}
	}
	if n := len(p.Pending()); n != 0 {
		t.Fatalf("%d events for a failed commit", n)
	}
	resp = mustCharge(t, p, req("m1", "k1", 1000))
	if resp.Status != StatusCaptured || psp.ChargesFor("m1", "k1") != 1 {
		t.Fatalf("retry %+v, charges %d; want captured and exactly 1 charge", resp, psp.ChargesFor("m1", "k1"))
	}
	if got := eventTypes(p.Pending()); fmt.Sprint(got) != "[payment.authorized payment.captured]" {
		t.Fatalf("pending %v, want authorized+captured exactly once", got)
	}
}

func TestStage4_RelayPublishesAndMarksSent(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	mustCharge(t, p, req("m1", "k1", 1000))
	var got []Event
	n, err := p.Relay(context.Background(), func(e Event) error { got = append(got, e); return nil })
	if err != nil || n != 2 || len(got) != 2 {
		t.Fatalf("Relay = %d, %v (published %d); want 2, nil", n, err, len(got))
	}
	if len(p.Pending()) != 0 {
		t.Fatalf("pending after relay: %v", eventTypes(p.Pending()))
	}
	if n, _ := p.Relay(context.Background(), func(Event) error { return nil }); n != 0 {
		t.Fatalf("second Relay published %d, want 0", n)
	}
}

func TestStage4_RelayIsAtLeastOnce(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	mustCharge(t, p, req("m1", "k1", 1000))
	var deliveries []string
	crashOnSecond := true
	publish := func(e Event) error {
		deliveries = append(deliveries, e.ID) // broker accepted it
		if crashOnSecond && len(deliveries) == 2 {
			crashOnSecond = false
			return errors.New("relay crashed before marking sent")
		}
		return nil
	}
	n, err := p.Relay(context.Background(), publish)
	if err == nil || n != 1 {
		t.Fatalf("Relay = %d, %v; want 1 and an error", n, err)
	}
	if len(p.Pending()) != 1 {
		t.Fatalf("pending = %d, want the unmarked event to stay pending", len(p.Pending()))
	}
	if n, err := p.Relay(context.Background(), publish); err != nil || n != 1 {
		t.Fatalf("second Relay = %d, %v; want 1, nil", n, err)
	}
	unique := map[string]bool{}
	for _, id := range deliveries {
		unique[id] = true
	}
	if len(deliveries) != 3 || len(unique) != 2 {
		t.Fatalf("deliveries %v: want 3 deliveries of 2 distinct events (consumer dedups by ID)", deliveries)
	}
}

func TestStage4_ConcurrentChargesAndRelayKeepPerPaymentOrder(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	var mu sync.Mutex
	seen := map[string]bool{}
	order := map[string][]string{} // payment -> event types in publish order
	publish := func(e Event) error {
		mu.Lock()
		defer mu.Unlock()
		if !seen[e.ID] {
			seen[e.ID] = true
			order[e.PaymentID] = append(order[e.PaymentID], e.Type)
		}
		return nil
	}
	stop := make(chan struct{})
	relayDone := make(chan struct{})
	go func() {
		defer close(relayDone)
		for {
			select {
			case <-stop:
				return
			default:
				_, _ = p.Relay(context.Background(), publish)
			}
		}
	}()
	var wg sync.WaitGroup
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := p.Charge(context.Background(), req("m1", fmt.Sprintf("k%d", i), 100)); err != nil {
				t.Errorf("Charge: %v", err)
			}
		}()
	}
	wg.Wait()
	close(stop)
	<-relayDone
	if _, err := p.Relay(context.Background(), publish); err != nil {
		t.Fatalf("final Relay: %v", err)
	}
	if len(seen) != 200 || len(order) != 100 {
		t.Fatalf("published %d events for %d payments, want 200 for 100", len(seen), len(order))
	}
	for pay, types := range order {
		if fmt.Sprint(types) != "[payment.authorized payment.captured]" {
			t.Fatalf("payment %s events published as %v", pay, types)
		}
	}
}
