package wallet

import (
	"errors"
	"fmt"
	"math/rand/v2"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestStage3_ConcurrentDepositsNoLostUpdates(t *testing.T) {
	s := New()
	mustCreate(t, s, "a")
	var wg sync.WaitGroup
	var failures atomic.Int64
	for range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for range 1000 {
				if s.Deposit("a", 1) != nil {
					failures.Add(1)
				}
			}
		}()
	}
	wg.Wait()
	if n := failures.Load(); n != 0 {
		t.Fatalf("%d deposits failed", n)
	}
	wantBalance(t, s, "a", 100_000)
}

func TestStage3_ConcurrentWithdrawsNeverOverdraw(t *testing.T) {
	s := New()
	mustCreate(t, s, "a")
	mustDeposit(t, s, "a", 1000)
	var wg sync.WaitGroup
	var ok, insufficient, other atomic.Int64
	for range 200 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			err := s.Withdraw("a", 10)
			switch {
			case err == nil:
				ok.Add(1)
			case errors.Is(err, ErrInsufficientFunds):
				insufficient.Add(1)
			default:
				other.Add(1)
			}
		}()
	}
	wg.Wait()
	if ok.Load() != 100 || insufficient.Load() != 100 || other.Load() != 0 {
		t.Fatalf("ok=%d insufficient=%d other=%d, want 100/100/0", ok.Load(), insufficient.Load(), other.Load())
	}
	wantBalance(t, s, "a", 0)
}

func TestStage3_RandomTransfersConserveTotal(t *testing.T) {
	s := New()
	ids := make([]string, 10)
	for i := range ids {
		ids[i] = fmt.Sprintf("w%d", i)
		mustCreate(t, s, ids[i])
		mustDeposit(t, s, ids[i], 1000)
	}
	var wg sync.WaitGroup
	var ok atomic.Int64
	var unexpected atomic.Pointer[error]
	for g := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			r := rand.New(rand.NewPCG(uint64(g), 42))
			for range 500 {
				from, to := ids[r.IntN(len(ids))], ids[r.IntN(len(ids))]
				err := s.Transfer(from, to, int64(1+r.IntN(50)))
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
	if n := ok.Load(); n < 25_000 {
		t.Fatalf("only %d of 50000 transfers succeeded; transfers must not fail under contention", n)
	}
	var total int64
	for _, id := range ids {
		b, err := s.Balance(id)
		if err != nil {
			t.Fatalf("Balance: %v", err)
		}
		if b < 0 {
			t.Fatalf("%s went negative: %d", id, b)
		}
		total += b
	}
	if total != 10_000 {
		t.Fatalf("total = %d, want 10000 (money created or destroyed)", total)
	}
}

func TestStage3_OppositeTransfersDoNotDeadlock(t *testing.T) {
	s := New()
	mustCreate(t, s, "a", "b")
	mustDeposit(t, s, "a", 1_000_000)
	mustDeposit(t, s, "b", 1_000_000)
	done := make(chan struct{})
	go func() {
		var wg sync.WaitGroup
		for g := range 100 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				from, to := "a", "b"
				if g%2 == 1 {
					from, to = "b", "a"
				}
				for range 1000 {
					_ = s.Transfer(from, to, 1)
				}
			}()
		}
		wg.Wait()
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(10 * time.Second):
		t.Fatal("transfers did not finish in 10s: likely deadlock (lock ordering)")
	}
	a, _ := s.Balance("a")
	b, _ := s.Balance("b")
	if a+b != 2_000_000 {
		t.Fatalf("a+b = %d, want 2000000", a+b)
	}
}
