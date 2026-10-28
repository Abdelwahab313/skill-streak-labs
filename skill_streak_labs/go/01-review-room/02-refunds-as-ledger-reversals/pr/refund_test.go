package refunds

import (
	"context"
	"errors"
	"testing"
	"time"
)

type fakePSP struct{ calls int }

func (f *fakePSP) Refund(_ context.Context, _ string, amount float64) (RefundResult, error) {
	f.calls++
	return RefundResult{ID: "re_123", SettledAmount: amount}, nil
}

func newService(psp PSP, ch *MemCharges, l *MemLedger) *Service {
	return &Service{PSP: psp, Charges: ch, Ledger: l, Now: func() time.Time { return time.Unix(1_700_000_000, 0) }}
}

func TestRefund_WritesReversingEntry(t *testing.T) {
	charges := NewMemCharges(Charge{ID: "ch_1", PSPRef: "psp_ch_1", Customer: "cus_9", Currency: "EUR", Captured: 100})
	ledger := &MemLedger{}
	psp := &fakePSP{}

	id, err := newService(psp, charges, ledger).Refund(context.Background(), "ch_1", 40)
	if err != nil {
		t.Fatal(err)
	}
	if id != "re_123" || psp.calls != 1 {
		t.Fatalf("id=%q calls=%d", id, psp.calls)
	}
	if len(ledger.Entries) != 1 || ledger.Entries[0].Amount != -40 {
		t.Fatalf("ledger = %+v", ledger.Entries)
	}
	c, _ := charges.Get(context.Background(), "ch_1")
	if c.Refunded != 40 {
		t.Fatalf("refunded = %v, want 40", c.Refunded)
	}
}

func TestRefund_RejectsOverRefund(t *testing.T) {
	charges := NewMemCharges(Charge{ID: "ch_1", Captured: 100, Refunded: 80})
	_, err := newService(&fakePSP{}, charges, &MemLedger{}).Refund(context.Background(), "ch_1", 30)
	if !errors.Is(err, ErrExceedsRefundable) {
		t.Fatalf("err = %v, want ErrExceedsRefundable", err)
	}
}
