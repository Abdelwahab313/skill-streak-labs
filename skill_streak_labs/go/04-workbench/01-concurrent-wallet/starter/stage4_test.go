package wallet

import (
	"errors"
	"fmt"
	"math/rand/v2"
	"sync"
	"sync/atomic"
	"testing"
)

func TestStage4_CurrenciesIsolated(t *testing.T) {
	s := New()
	mustCreate(t, s, "a")
	mustDepositIn(t, s, "a", Money{100, USD})
	mustDepositIn(t, s, "a", Money{50, EUR})
	wantBalanceIn(t, s, "a", USD, 100)
	wantBalanceIn(t, s, "a", EUR, 50)
	wantBalanceIn(t, s, "a", GBP, 0)
	wantErr(t, s.WithdrawIn("a", Money{60, EUR}), ErrInsufficientFunds)
	wantBalanceIn(t, s, "a", EUR, 50)
	wantErr(t, s.DepositIn("a", Money{10, ""}), ErrInvalidCurrency)
}

func TestStage4_SingleCurrencyAPIIsUSD(t *testing.T) {
	s := New()
	mustCreate(t, s, "a")
	mustDeposit(t, s, "a", 70)
	wantBalanceIn(t, s, "a", USD, 70)
	wantBalanceIn(t, s, "a", EUR, 0)
}

func TestStage4_TransferInMovesOnlyThatCurrency(t *testing.T) {
	s := New()
	mustCreate(t, s, "a", "b")
	mustDepositIn(t, s, "a", Money{100, USD})
	mustDepositIn(t, s, "a", Money{100, EUR})
	if err := s.TransferIn("a", "b", Money{40, EUR}); err != nil {
		t.Fatalf("TransferIn: %v", err)
	}
	wantBalanceIn(t, s, "a", EUR, 60)
	wantBalanceIn(t, s, "b", EUR, 40)
	wantBalanceIn(t, s, "a", USD, 100)
	wantBalanceIn(t, s, "b", USD, 0)
	wantErr(t, s.TransferIn("a", "b", Money{1, GBP}), ErrInsufficientFunds)
}

func TestStage4_ConvertFloorsAndRejectsDust(t *testing.T) {
	s := New()
	mustCreate(t, s, "a")
	mustDepositIn(t, s, "a", Money{1016, USD})
	if err := s.SetRate(USD, EUR, 9, 10); err != nil {
		t.Fatalf("SetRate: %v", err)
	}

	got, err := s.Convert("a", Money{1000, USD}, EUR)
	if err != nil || got != (Money{900, EUR}) {
		t.Fatalf("Convert 1000 USD = %+v, %v; want {900 EUR}, nil", got, err)
	}
	got, err = s.Convert("a", Money{15, USD}, EUR)
	if err != nil || got != (Money{13, EUR}) {
		t.Fatalf("Convert 15 USD = %+v, %v; want {13 EUR} (13.5 floored), nil", got, err)
	}
	_, err = s.Convert("a", Money{1, USD}, EUR)
	wantErr(t, err, ErrInvalidAmount)

	wantBalanceIn(t, s, "a", USD, 1)
	wantBalanceIn(t, s, "a", EUR, 913)

	_, err = s.Convert("a", Money{1, USD}, GBP)
	wantErr(t, err, ErrUnknownRate)
	_, err = s.Convert("a", Money{100, USD}, EUR)
	wantErr(t, err, ErrInsufficientFunds)
	wantErr(t, s.SetRate(USD, GBP, 0, 1), ErrInvalidAmount)
}

func TestStage4_ConcurrentMultiCurrencyConservation(t *testing.T) {
	s := New()
	ids := make([]string, 5)
	for i := range ids {
		ids[i] = fmt.Sprintf("w%d", i)
		mustCreate(t, s, ids[i])
		mustDepositIn(t, s, ids[i], Money{1000, USD})
		mustDepositIn(t, s, ids[i], Money{1000, EUR})
	}
	currencies := []Currency{USD, EUR}
	var wg sync.WaitGroup
	var ok atomic.Int64
	var unexpected atomic.Pointer[error]
	for g := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			r := rand.New(rand.NewPCG(uint64(g), 7))
			for range 300 {
				from, to := ids[r.IntN(len(ids))], ids[r.IntN(len(ids))]
				c := currencies[r.IntN(2)]
				err := s.TransferIn(from, to, Money{int64(1 + r.IntN(30)), c})
				switch {
				case err == nil:
					ok.Add(1)
				case errors.Is(err, ErrInsufficientFunds), errors.Is(err, ErrSameWallet):
				default:
					unexpected.CompareAndSwap(nil, &err)
				}
			}
		}()
	}
	wg.Wait()
	if e := unexpected.Load(); e != nil {
		t.Fatalf("transfer failed with %v; only ErrInsufficientFunds or ErrSameWallet are expected", *e)
	}
	if n := ok.Load(); n < 15_000 {
		t.Fatalf("only %d of 30000 transfers succeeded; transfers must not fail under contention", n)
	}
	for _, c := range currencies {
		var total int64
		for _, id := range ids {
			b, err := s.BalanceIn(id, c)
			if err != nil {
				t.Fatalf("BalanceIn: %v", err)
			}
			if b < 0 {
				t.Fatalf("%s %s negative: %d", id, c, b)
			}
			total += b
		}
		if total != 5000 {
			t.Fatalf("%s total = %d, want 5000", c, total)
		}
	}
}
