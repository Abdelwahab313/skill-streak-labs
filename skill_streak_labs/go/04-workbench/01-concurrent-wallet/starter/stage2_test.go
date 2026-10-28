package wallet

import "testing"

func TestStage2_Transfer(t *testing.T) {
	s := New()
	mustCreate(t, s, "a", "b")
	mustDeposit(t, s, "a", 500)
	if err := s.Transfer("a", "b", 200); err != nil {
		t.Fatalf("Transfer: %v", err)
	}
	wantBalance(t, s, "a", 300)
	wantBalance(t, s, "b", 200)
}

func TestStage2_UnknownDestinationLeavesSourceUntouched(t *testing.T) {
	s := New()
	mustCreate(t, s, "a")
	mustDeposit(t, s, "a", 500)
	wantErr(t, s.Transfer("a", "ghost", 200), ErrWalletNotFound)
	wantBalance(t, s, "a", 500)
}

func TestStage2_UnknownSource(t *testing.T) {
	s := New()
	mustCreate(t, s, "b")
	wantErr(t, s.Transfer("ghost", "b", 1), ErrWalletNotFound)
	wantBalance(t, s, "b", 0)
}

func TestStage2_InsufficientFundsChangesNothing(t *testing.T) {
	s := New()
	mustCreate(t, s, "a", "b")
	mustDeposit(t, s, "a", 100)
	mustDeposit(t, s, "b", 7)
	wantErr(t, s.Transfer("a", "b", 101), ErrInsufficientFunds)
	wantBalance(t, s, "a", 100)
	wantBalance(t, s, "b", 7)
}

func TestStage2_SelfTransferRejected(t *testing.T) {
	s := New()
	mustCreate(t, s, "a")
	mustDeposit(t, s, "a", 100)
	wantErr(t, s.Transfer("a", "a", 10), ErrSameWallet)
	wantBalance(t, s, "a", 100)
}

func TestStage2_NonPositiveTransferRejected(t *testing.T) {
	s := New()
	mustCreate(t, s, "a", "b")
	mustDeposit(t, s, "a", 100)
	wantErr(t, s.Transfer("a", "b", 0), ErrInvalidAmount)
	wantErr(t, s.Transfer("a", "b", -5), ErrInvalidAmount)
	wantBalance(t, s, "a", 100)
	wantBalance(t, s, "b", 0)
}
