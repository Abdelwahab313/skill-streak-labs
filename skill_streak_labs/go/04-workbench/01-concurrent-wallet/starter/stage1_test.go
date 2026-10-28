package wallet

import "testing"

func TestStage1_CreateAndBalance(t *testing.T) {
	s := New()
	mustCreate(t, s, "alice")
	wantBalance(t, s, "alice", 0)
	wantErr(t, s.Create("alice"), ErrWalletExists)
	_, err := s.Balance("nobody")
	wantErr(t, err, ErrWalletNotFound)
}

func TestStage1_DepositWithdraw(t *testing.T) {
	s := New()
	mustCreate(t, s, "alice")
	mustDeposit(t, s, "alice", 1000)
	if err := s.Withdraw("alice", 300); err != nil {
		t.Fatalf("Withdraw: %v", err)
	}
	wantBalance(t, s, "alice", 700)
}

func TestStage1_OverdraftRejected(t *testing.T) {
	s := New()
	mustCreate(t, s, "alice")
	mustDeposit(t, s, "alice", 100)
	wantErr(t, s.Withdraw("alice", 101), ErrInsufficientFunds)
	wantBalance(t, s, "alice", 100)
}

func TestStage1_NonPositiveAmountRejected(t *testing.T) {
	s := New()
	mustCreate(t, s, "alice")
	mustDeposit(t, s, "alice", 50)
	for _, amount := range []int64{0, -1, -500} {
		wantErr(t, s.Deposit("alice", amount), ErrInvalidAmount)
		wantErr(t, s.Withdraw("alice", amount), ErrInvalidAmount)
	}
	wantBalance(t, s, "alice", 50)
}

func TestStage1_UnknownWallet(t *testing.T) {
	s := New()
	wantErr(t, s.Deposit("ghost", 10), ErrWalletNotFound)
	wantErr(t, s.Withdraw("ghost", 10), ErrWalletNotFound)
}
