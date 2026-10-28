package app

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"
)

type EntryType string

const (
	EntryDeposit EntryType = "deposit"
	EntryRefund  EntryType = "refund"
)

var (
	ErrInvalidAmount  = errors.New("amount must be positive")
	ErrPSPUnavailable = errors.New("psp unavailable")
)

type LedgerEntry struct {
	ID          string
	AccountID   string
	RefundID    string
	Type        EntryType
	AmountCents int64
	CreatedAt   time.Time
}

// Store stands in for two tables: ledger_entries and wallets.
type Store struct {
	mu             sync.Mutex
	ledger         []LedgerEntry
	balances       map[string]int64
	appliedRefunds map[string]bool
}

func NewStore() *Store {
	return &Store{balances: map[string]int64{}, appliedRefunds: map[string]bool{}}
}

func (s *Store) InsertLedgerEntry(e LedgerEntry) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.ledger = append(s.ledger, e)
	return nil
}

// CreditWallet is safe to call more than once for the same refund.
func (s *Store) CreditWallet(accountID, refundID string, amount int64) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.appliedRefunds[refundID] {
		return nil
	}
	s.appliedRefunds[refundID] = true
	s.balances[accountID] += amount
	return nil
}

func (s *Store) Deposit(id, accountID string, amount int64, at time.Time) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.ledger = append(s.ledger, LedgerEntry{ID: id, AccountID: accountID, Type: EntryDeposit, AmountCents: amount, CreatedAt: at})
	s.balances[accountID] += amount
}

func (s *Store) Balance(accountID string) int64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.balances[accountID]
}

func (s *Store) Entries(accountID string) []LedgerEntry {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out []LedgerEntry
	for _, e := range s.ledger {
		if e.AccountID == accountID {
			out = append(out, e)
		}
	}
	return out
}

// Drift is what the nightly reconciliation job reports: SUM(ledger) - wallet balance.
func (s *Store) Drift(accountID string) int64 {
	var sum int64
	for _, e := range s.Entries(accountID) {
		sum += e.AmountCents
	}
	return sum - s.Balance(accountID)
}

type PSP interface {
	ConfirmRefund(ctx context.Context, refundID string, amount int64) error
}

type RefundRequest struct {
	RefundID    string
	AccountID   string
	AmountCents int64
}

type Service struct {
	store *Store
	psp   PSP
	now   func() time.Time
	mu    sync.Mutex
	seq   int
}

func NewService(store *Store, psp PSP) *Service {
	return &Service{store: store, psp: psp, now: time.Now}
}

func (s *Service) newID() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.seq++
	return fmt.Sprintf("le_%06d", s.seq)
}

func (s *Service) Refund(ctx context.Context, req RefundRequest) error {
	if req.AmountCents <= 0 {
		return ErrInvalidAmount
	}
	entry := LedgerEntry{
		ID:          s.newID(),
		AccountID:   req.AccountID,
		RefundID:    req.RefundID,
		Type:        EntryRefund,
		AmountCents: req.AmountCents,
		CreatedAt:   s.now(),
	}
	if err := s.store.InsertLedgerEntry(entry); err != nil {
		return fmt.Errorf("ledger: %w", err)
	}
	if err := s.store.CreditWallet(req.AccountID, req.RefundID, req.AmountCents); err != nil {
		return fmt.Errorf("wallet: %w", err)
	}
	if err := s.psp.ConfirmRefund(ctx, req.RefundID, req.AmountCents); err != nil {
		return fmt.Errorf("psp confirm: %w", err)
	}
	return nil
}

func retryable(err error) bool {
	return errors.Is(err, ErrPSPUnavailable) || errors.Is(err, context.DeadlineExceeded)
}

// RefundWithRetry is what the refund worker calls for each queued refund.
func (s *Service) RefundWithRetry(ctx context.Context, req RefundRequest, attempts int) error {
	var err error
	for i := 0; i < attempts; i++ {
		if err = s.Refund(ctx, req); err == nil || !retryable(err) {
			return err
		}
	}
	return err
}
