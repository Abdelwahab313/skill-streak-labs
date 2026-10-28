package payments

import (
	"context"
	"fmt"
	"sync"
	"testing"
	"time"
)

func TestStage3_ConcurrentDuplicatesChargeOnce(t *testing.T) {
	psp := newFakePSP(nil)
	psp.delay = 20 * time.Millisecond
	p := New(psp, Config{})
	resps := make([]ChargeResponse, 100)
	errs := make([]error, 100)
	var wg sync.WaitGroup
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			resps[i], errs[i] = p.Charge(context.Background(), req("m1", "double-tap", 1000))
		}()
	}
	wg.Wait()
	for i := range resps {
		if errs[i] != nil {
			t.Fatalf("goroutine %d: %v", i, errs[i])
		}
		if resps[i] != resps[0] {
			t.Fatalf("goroutine %d got %+v, goroutine 0 got %+v", i, resps[i], resps[0])
		}
	}
	if psp.Calls() != 1 || psp.ChargesFor("m1", "double-tap") != 1 {
		t.Fatalf("PSP calls = %d, charges = %d; want 1 and 1", psp.Calls(), psp.ChargesFor("m1", "double-tap"))
	}
}

func TestStage3_ConcurrentDistinctKeys(t *testing.T) {
	psp := newFakePSP(nil)
	psp.hold("slow")
	p := New(psp, Config{})
	slowDone := make(chan error, 1)
	go func() {
		_, err := p.Charge(context.Background(), req("m1", "slow", 50))
		slowDone <- err
	}()
	psp.waitEntered(t, slowDone)

	// While "slow" is stuck at the PSP, 100 other keys must still complete.
	ids := make([]string, 100)
	allDone := make(chan struct{})
	go func() {
		defer close(allDone)
		var wg sync.WaitGroup
		for i := range 100 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				resp, err := p.Charge(context.Background(), req("m1", fmt.Sprintf("k%d", i), int64(100+i)))
				if err != nil {
					t.Errorf("Charge k%d: %v", i, err)
					return
				}
				ids[i] = resp.PaymentID
			}()
		}
		wg.Wait()
	}()
	select {
	case <-allDone:
	case <-time.After(5 * time.Second):
		close(psp.release)
		<-slowDone
		<-allDone
		t.Fatal("charges on other keys waited for an unrelated in-flight key: one lock serializes every key")
	}
	close(psp.release)
	if err := <-slowDone; err != nil {
		t.Fatalf("Charge slow: %v", err)
	}
	if t.Failed() {
		return
	}
	seen := map[string]bool{}
	for _, id := range ids {
		if id == "" || seen[id] {
			t.Fatalf("payment IDs not unique: %v", ids)
		}
		seen[id] = true
	}
	if psp.TotalCharges() != 101 {
		t.Fatalf("charges = %d, want 101", psp.TotalCharges())
	}
}

func TestStage3_MismatchWhileInProgressRejected(t *testing.T) {
	psp := newFakePSP(nil)
	psp.hold("k1")
	p := New(psp, Config{})
	done := make(chan error, 1)
	go func() {
		_, err := p.Charge(context.Background(), req("m1", "k1", 1000))
		done <- err
	}()
	psp.waitEntered(t, done) // the first request is now in flight at the PSP
	errc := make(chan error, 1)
	go func() {
		_, err := p.Charge(context.Background(), req("m1", "k1", 9999))
		errc <- err
	}()
	select {
	case err := <-errc:
		close(psp.release)
		<-done
		wantErr(t, err, ErrIdempotencyMismatch)
	case <-time.After(5 * time.Second):
		close(psp.release)
		<-done
		t.Fatal("a mismatched body waited for the in-flight request; want ErrIdempotencyMismatch right away")
	}
	if psp.Calls() != 1 {
		t.Fatalf("PSP calls = %d, want 1", psp.Calls())
	}
}

func TestStage3_ConcurrentRetriesAfterLostResponse(t *testing.T) {
	psp := newFakePSP(func(call int, _ PSPCharge) outcome {
		if call == 1 {
			return pspLostResponse
		}
		return pspOK
	})
	p := New(psp, Config{})
	if _, err := p.Charge(context.Background(), req("m1", "k1", 1000)); err == nil {
		t.Fatal("first attempt succeeded, want an unknown-outcome error")
	}
	resps := make([]ChargeResponse, 100)
	errs := make([]error, 100)
	var wg sync.WaitGroup
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			resps[i], errs[i] = p.Charge(context.Background(), req("m1", "k1", 1000))
		}()
	}
	wg.Wait()
	for i := range resps {
		if errs[i] != nil || resps[i] != resps[0] || resps[i].Status != StatusCaptured {
			t.Fatalf("retry %d: %+v, %v; want identical captured responses", i, resps[i], errs[i])
		}
	}
	if n := psp.ChargesFor("m1", "k1"); n != 1 {
		t.Fatalf("card charged %d times, want 1", n)
	}
	if psp.Calls() != 1 {
		t.Fatalf("PSP Charge calls = %d, want 1 (recovery must use Lookup)", psp.Calls())
	}
}
