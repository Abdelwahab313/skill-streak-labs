package refunds

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"time"
)

var ErrExceedsRefundable = errors.New("refund exceeds refundable amount")

type Charge struct {
	ID       string
	PSPRef   string
	Customer string
	Currency string
	Captured float64
	Refunded float64
}

type RefundResult struct {
	ID            string
	SettledAmount float64
	Fee           float64
}

type PSP interface {
	Refund(ctx context.Context, chargeRef string, amount float64) (RefundResult, error)
}

type Charges interface {
	Get(ctx context.Context, id string) (Charge, error)
	SetRefunded(ctx context.Context, id string, refunded float64) error
}

type LedgerEntry struct {
	TxnID     string
	Account   string
	Amount    float64
	Currency  string
	Memo      string
	CreatedAt time.Time
}

type Ledger interface {
	Insert(ctx context.Context, e LedgerEntry) error
}

type Service struct {
	PSP     PSP
	Charges Charges
	Ledger  Ledger
	Now     func() time.Time
}

// Refund refunds amount of a captured charge and records a reversing
// ledger entry so reconciliation against the PSP settlement report lines up.
func (s *Service) Refund(ctx context.Context, chargeID string, amount float64) (string, error) {
	ch, err := s.Charges.Get(ctx, chargeID)
	if err != nil {
		return "", fmt.Errorf("load charge: %w", err)
	}
	if amount > ch.Captured-ch.Refunded {
		return "", ErrExceedsRefundable
	}

	res, err := s.PSP.Refund(ctx, ch.PSPRef, amount)
	if err != nil {
		return "", fmt.Errorf("psp refund: %w", err)
	}

	entry := LedgerEntry{
		TxnID:     newID(),
		Account:   "customer:" + ch.Customer,
		Amount:    -amount,
		Currency:  ch.Currency,
		Memo:      "refund " + ch.ID,
		CreatedAt: s.Now(),
	}
	if err := s.Ledger.Insert(ctx, entry); err != nil {
		return "", fmt.Errorf("ledger insert: %w", err)
	}

	if err := s.Charges.SetRefunded(ctx, ch.ID, ch.Refunded+amount); err != nil {
		return "", fmt.Errorf("update charge: %w", err)
	}
	return res.ID, nil
}

func newID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
