package payments

import (
	"context"
	"errors"
	"testing"
)

func TestStage2_RetryReplaysResponse(t *testing.T) {
	psp := newFakePSP(nil)
	p := New(psp, Config{})
	first := mustCharge(t, p, req("m1", "k1", 1000))
	if first.Status != StatusCaptured || first.ChargeID == "" || first.PaymentID == "" || first.Amount != 1000 {
		t.Fatalf("first response %+v, want captured with charge and payment IDs", first)
	}
	second := mustCharge(t, p, req("m1", "k1", 1000))
	if second != first {
		t.Fatalf("retry response %+v differs from original %+v", second, first)
	}
	if psp.Calls() != 1 {
		t.Fatalf("PSP Charge called %d times, want 1", psp.Calls())
	}
	pay := mustGet(t, p, first.PaymentID)
	if pay.Status != StatusCaptured || pay.ChargeID != first.ChargeID || pay.Captured != 1000 {
		t.Fatalf("payment %+v, want captured with charge %s", pay, first.ChargeID)
	}
}

func TestStage2_DifferentKeysAreDifferentPayments(t *testing.T) {
	psp := newFakePSP(nil)
	p := New(psp, Config{})
	a := mustCharge(t, p, req("m1", "k1", 1000))
	b := mustCharge(t, p, req("m1", "k2", 1000))
	if a.PaymentID == b.PaymentID || psp.TotalCharges() != 2 {
		t.Fatalf("a=%+v b=%+v charges=%d, want two separate payments", a, b, psp.TotalCharges())
	}
}

func TestStage2_SameKeyDifferentBodyRejected(t *testing.T) {
	psp := newFakePSP(nil)
	p := New(psp, Config{})
	mustCharge(t, p, req("m1", "k1", 1000))
	_, err := p.Charge(context.Background(), req("m1", "k1", 2000))
	wantErr(t, err, ErrIdempotencyMismatch)
	r := req("m1", "k1", 1000)
	r.Currency = "EUR"
	_, err = p.Charge(context.Background(), r)
	wantErr(t, err, ErrIdempotencyMismatch)
	if psp.Calls() != 1 {
		t.Fatalf("PSP calls = %d, want 1", psp.Calls())
	}
}

func TestStage2_KeyScopedPerMerchant(t *testing.T) {
	psp := newFakePSP(nil)
	p := New(psp, Config{})
	a := mustCharge(t, p, req("merchant-a", "order-1", 1000))
	b := mustCharge(t, p, req("merchant-b", "order-1", 2500))
	if a.PaymentID == b.PaymentID || b.Amount != 2500 {
		t.Fatalf("merchant B got %+v, merchant A got %+v: keys leaked across merchants", b, a)
	}
	if psp.Calls() != 2 {
		t.Fatalf("PSP calls = %d, want 2", psp.Calls())
	}
}

func TestStage2_DeclineIsReplayedNotRetried(t *testing.T) {
	psp := newFakePSP(func(int, PSPCharge) outcome { return pspDecline })
	p := New(psp, Config{})
	resp, err := p.Charge(context.Background(), req("m1", "k1", 1000))
	wantErr(t, err, ErrDeclined)
	if resp.Status != StatusFailed || resp.PaymentID == "" {
		t.Fatalf("decline response %+v, want failed with a payment ID", resp)
	}
	resp2, err2 := p.Charge(context.Background(), req("m1", "k1", 1000))
	wantErr(t, err2, ErrDeclined)
	if resp2 != resp || psp.Calls() != 1 {
		t.Fatalf("retry after decline: %+v, PSP calls %d; want same response and 1 call", resp2, psp.Calls())
	}
	if pay := mustGet(t, p, resp.PaymentID); pay.Status != StatusFailed {
		t.Fatalf("payment status %q, want failed", pay.Status)
	}
}

func TestStage2_LostResponseRecoveredByLookup(t *testing.T) {
	psp := newFakePSP(func(call int, _ PSPCharge) outcome {
		if call == 1 {
			return pspLostResponse
		}
		return pspOK
	})
	p := New(psp, Config{})
	_, err := p.Charge(context.Background(), req("m1", "k1", 1000))
	if err == nil || errors.Is(err, ErrDeclined) {
		t.Fatalf("first attempt err = %v, want an unknown-outcome error", err)
	}
	resp := mustCharge(t, p, req("m1", "k1", 1000))
	if resp.Status != StatusCaptured || resp.ChargeID == "" {
		t.Fatalf("retry response %+v, want captured", resp)
	}
	if n := psp.ChargesFor("m1", "k1"); n != 1 {
		t.Fatalf("card charged %d times, want 1 (retry must look up before charging)", n)
	}
	if psp.Lookups() == 0 {
		t.Fatal("retry after an unknown outcome never called Lookup")
	}
}

func TestStage2_TimeoutBeforeChargeRetriesCharge(t *testing.T) {
	psp := newFakePSP(func(call int, _ PSPCharge) outcome {
		if call == 1 {
			return pspFailNoCharge
		}
		return pspOK
	})
	p := New(psp, Config{})
	if _, err := p.Charge(context.Background(), req("m1", "k1", 1000)); err == nil {
		t.Fatal("first attempt succeeded, want an unknown-outcome error")
	}
	resp := mustCharge(t, p, req("m1", "k1", 1000))
	if resp.Status != StatusCaptured || psp.ChargesFor("m1", "k1") != 1 || psp.Calls() != 2 {
		t.Fatalf("resp %+v charges %d calls %d; want captured, 1 charge, 2 calls",
			resp, psp.ChargesFor("m1", "k1"), psp.Calls())
	}
}

func TestStage2_Validation(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	_, err := p.Charge(context.Background(), req("m1", "", 1000))
	wantErr(t, err, ErrInvalidArgument)
	_, err = p.Charge(context.Background(), req("m1", "k1", 0))
	wantErr(t, err, ErrInvalidAmount)
}
