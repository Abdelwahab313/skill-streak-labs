package wallet

import (
	"errors"
	"testing"
)

func mustCreate(t *testing.T, s *Service, ids ...string) {
	t.Helper()
	for _, id := range ids {
		if err := s.Create(id); err != nil {
			t.Fatalf("Create(%q): %v", id, err)
		}
	}
}

func mustDeposit(t *testing.T, s *Service, id string, amount int64) {
	t.Helper()
	if err := s.Deposit(id, amount); err != nil {
		t.Fatalf("Deposit(%q, %d): %v", id, amount, err)
	}
}

func mustDepositIn(t *testing.T, s *Service, id string, m Money) {
	t.Helper()
	if err := s.DepositIn(id, m); err != nil {
		t.Fatalf("DepositIn(%q, %+v): %v", id, m, err)
	}
}

func wantBalance(t *testing.T, s *Service, id string, want int64) {
	t.Helper()
	got, err := s.Balance(id)
	if err != nil {
		t.Fatalf("Balance(%q): %v", id, err)
	}
	if got != want {
		t.Fatalf("Balance(%q) = %d, want %d", id, got, want)
	}
}

func wantBalanceIn(t *testing.T, s *Service, id string, c Currency, want int64) {
	t.Helper()
	got, err := s.BalanceIn(id, c)
	if err != nil {
		t.Fatalf("BalanceIn(%q, %s): %v", id, c, err)
	}
	if got != want {
		t.Fatalf("BalanceIn(%q, %s) = %d, want %d", id, c, got, want)
	}
}

func wantErr(t *testing.T, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("err = %v, want %v", got, want)
	}
}
