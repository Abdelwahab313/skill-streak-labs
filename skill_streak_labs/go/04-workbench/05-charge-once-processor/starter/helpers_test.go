package payments

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"
	"time"
)

var errTimeout = errors.New("psp: read timeout")

type outcome int

const (
	pspOK           outcome = iota
	pspDecline              // definitive decline, nothing charged
	pspLostResponse         // card charged, but the response never arrives
	pspFailNoCharge         // timeout before the PSP charged anything
)

// fakePSP does NOT deduplicate by idempotency key: every Charge call that
// succeeds creates a new charge, so processor bugs show up as double charges.
type fakePSP struct {
	delay  time.Duration
	script func(call int, req PSPCharge) outcome

	// hold(key): Charge calls for that key close entered, then wait for release.
	heldKey     string
	entered     chan struct{}
	release     chan struct{}
	enteredOnce sync.Once

	mu      sync.Mutex
	calls   int
	lookups int
	next    int
	charges map[string][]string // merchant/key -> charge IDs
}

func newFakePSP(script func(call int, req PSPCharge) outcome) *fakePSP {
	return &fakePSP{script: script, charges: map[string][]string{}}
}

// hold must be called before any Charge runs.
func (f *fakePSP) hold(key string) {
	f.heldKey = key
	f.entered = make(chan struct{})
	f.release = make(chan struct{})
}

// waitEntered blocks until a held Charge is in flight at the PSP; held carries
// the result of the processor call that should get there.
func (f *fakePSP) waitEntered(t *testing.T, held <-chan error) {
	t.Helper()
	select {
	case <-f.entered:
	case err := <-held:
		t.Fatalf("Charge for key %q returned before reaching the PSP: %v", f.heldKey, err)
	case <-time.After(5 * time.Second):
		t.Fatalf("no Charge for key %q reached the PSP within 5s", f.heldKey)
	}
}

func (f *fakePSP) Charge(ctx context.Context, req PSPCharge) (string, error) {
	f.mu.Lock()
	f.calls++
	n := f.calls
	f.mu.Unlock()
	if f.heldKey != "" && req.IdempotencyKey == f.heldKey {
		f.enteredOnce.Do(func() { close(f.entered) })
		<-f.release
	}
	if f.delay > 0 {
		time.Sleep(f.delay)
	}
	o := pspOK
	if f.script != nil {
		o = f.script(n, req)
	}
	switch o {
	case pspDecline:
		return "", fmt.Errorf("%w: insufficient funds", ErrDeclined)
	case pspFailNoCharge:
		return "", errTimeout
	}
	f.mu.Lock()
	f.next++
	id := fmt.Sprintf("ch_%d", f.next)
	k := req.MerchantID + "/" + req.IdempotencyKey
	f.charges[k] = append(f.charges[k], id)
	f.mu.Unlock()
	if o == pspLostResponse {
		return "", errTimeout
	}
	return id, nil
}

func (f *fakePSP) Lookup(ctx context.Context, merchantID, key string) (string, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.lookups++
	ids := f.charges[merchantID+"/"+key]
	if len(ids) == 0 {
		return "", false, nil
	}
	return ids[0], true, nil
}

func (f *fakePSP) Calls() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.calls
}

func (f *fakePSP) Lookups() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.lookups
}

func (f *fakePSP) ChargesFor(merchant, key string) int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.charges[merchant+"/"+key])
}

func (f *fakePSP) TotalCharges() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	n := 0
	for _, ids := range f.charges {
		n += len(ids)
	}
	return n
}

func req(merchant, key string, amount int64) ChargeRequest {
	return ChargeRequest{MerchantID: merchant, IdempotencyKey: key, Amount: amount, Currency: "USD"}
}

func mustCreate(t *testing.T, p *Processor, amount int64) Payment {
	t.Helper()
	pay, err := p.Create("m1", amount, "USD")
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	return pay
}

// mustStep(t, "Capture")(p.Capture(id)) fails the test on error and returns the payment.
func mustStep(t *testing.T, name string) func(Payment, error) Payment {
	return func(pay Payment, err error) Payment {
		t.Helper()
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		return pay
	}
}

func mustCharge(t *testing.T, p *Processor, r ChargeRequest) ChargeResponse {
	t.Helper()
	resp, err := p.Charge(context.Background(), r)
	if err != nil {
		t.Fatalf("Charge(%+v): %v", r, err)
	}
	return resp
}

func mustGet(t *testing.T, p *Processor, id string) Payment {
	t.Helper()
	pay, err := p.Get(id)
	if err != nil {
		t.Fatalf("Get(%q): %v", id, err)
	}
	return pay
}

func wantErr(t *testing.T, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("err = %v, want %v", got, want)
	}
}
