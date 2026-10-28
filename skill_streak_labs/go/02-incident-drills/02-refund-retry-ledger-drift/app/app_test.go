package app

import (
	"context"
	"errors"
	"testing"
	"time"
)

type okPSP struct{ calls int }

func (p *okPSP) ConfirmRefund(context.Context, string, int64) error { p.calls++; return nil }

func newFixture() (*Store, *Service, *okPSP) {
	st := NewStore()
	st.Deposit("le_seed", "acct_1", 10_000, time.Date(2026, 10, 1, 0, 0, 0, 0, time.UTC))
	psp := &okPSP{}
	return st, NewService(st, psp), psp
}

func TestRefund_CreditsWalletAndLedger(t *testing.T) {
	st, svc, psp := newFixture()
	err := svc.RefundWithRetry(context.Background(), RefundRequest{RefundID: "rf_1", AccountID: "acct_1", AmountCents: 2_500}, 3)
	if err != nil {
		t.Fatal(err)
	}
	if got := st.Balance("acct_1"); got != 12_500 {
		t.Fatalf("balance = %d, want 12500", got)
	}
	if d := st.Drift("acct_1"); d != 0 {
		t.Fatalf("drift = %d, want 0", d)
	}
	if psp.calls != 1 {
		t.Fatalf("psp calls = %d, want 1", psp.calls)
	}
}

func TestRefund_RejectsNonPositiveAmount(t *testing.T) {
	_, svc, _ := newFixture()
	err := svc.Refund(context.Background(), RefundRequest{RefundID: "rf_2", AccountID: "acct_1", AmountCents: 0})
	if !errors.Is(err, ErrInvalidAmount) {
		t.Fatalf("err = %v, want ErrInvalidAmount", err)
	}
}

func TestRefund_TwoDistinctRefunds(t *testing.T) {
	st, svc, _ := newFixture()
	ctx := context.Background()
	for _, id := range []string{"rf_a", "rf_b"} {
		if err := svc.Refund(ctx, RefundRequest{RefundID: id, AccountID: "acct_1", AmountCents: 1_000}); err != nil {
			t.Fatal(err)
		}
	}
	if got := st.Balance("acct_1"); got != 12_000 {
		t.Fatalf("balance = %d, want 12000", got)
	}
}
