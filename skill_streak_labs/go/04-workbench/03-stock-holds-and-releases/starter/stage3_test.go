package inventory

import (
	"errors"
	"math/rand/v2"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestStage3_NoOversellOnHotSKU(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "hot", 100)
	var wg sync.WaitGroup
	var ok, insufficient, other atomic.Int64
	for range 1000 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := s.Reserve("hot", 1)
			switch {
			case err == nil:
				ok.Add(1)
			case errors.Is(err, ErrInsufficientStock):
				insufficient.Add(1)
			default:
				other.Add(1)
			}
		}()
	}
	wg.Wait()
	if ok.Load() != 100 || insufficient.Load() != 900 || other.Load() != 0 {
		t.Fatalf("ok=%d insufficient=%d other=%d, want 100/900/0", ok.Load(), insufficient.Load(), other.Load())
	}
	wantStock(t, s, "hot", Stock{Supplied: 100, Reserved: 100})
}

func TestStage3_ConfirmVsCancelRaceHasOneWinner(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 1000)
	ids := make([]string, 1000)
	for i := range ids {
		ids[i] = mustReserve(t, s, "A", 1)
	}
	confirmErr := make([]error, len(ids))
	cancelErr := make([]error, len(ids))
	var wg sync.WaitGroup
	for i, id := range ids {
		wg.Add(2)
		go func() { defer wg.Done(); confirmErr[i] = s.Confirm(id) }()
		go func() { defer wg.Done(); cancelErr[i] = s.Cancel(id) }()
	}
	wg.Wait()
	var sold int64
	for i, id := range ids {
		c, x := confirmErr[i] == nil, cancelErr[i] == nil
		if c == x {
			t.Fatalf("%s: confirm ok=%v cancel ok=%v, want exactly one winner", id, c, x)
		}
		if loser := errors.Join(confirmErr[i], cancelErr[i]); !errors.Is(loser, ErrInvalidTransition) {
			t.Fatalf("%s: losing call returned %v, want ErrInvalidTransition", id, loser)
		}
		if c {
			sold++
			wantState(t, s, id, StateConfirmed)
		} else {
			wantState(t, s, id, StateCancelled)
		}
	}
	st := assertInvariant(t, s, "A")
	if st.Sold != sold || st.Reserved != 0 {
		t.Fatalf("stock %+v, want sold=%d reserved=0", st, sold)
	}
}

func TestStage3_RandomOpsKeepInvariant(t *testing.T) {
	s := New(newFakeClock(), 0)
	skus := []string{"A", "B", "C"}
	for _, k := range skus {
		mustAdd(t, s, k, 500)
	}
	var sold [3]atomic.Int64
	var wg sync.WaitGroup
	for g := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			r := rand.New(rand.NewPCG(uint64(g), 99))
			for range 200 {
				k := r.IntN(3)
				qty := int64(1 + r.IntN(5))
				id, err := s.Reserve(skus[k], qty)
				if err != nil {
					continue
				}
				switch r.IntN(4) {
				case 0:
					if s.Confirm(id) == nil {
						sold[k].Add(qty)
					}
				case 1:
					_ = s.Cancel(id)
				case 2:
					_ = s.Cancel(id)
					_ = s.Cancel(id)
				case 3:
					if s.Confirm(id) == nil {
						sold[k].Add(qty)
					}
					_ = s.Confirm(id)
				}
			}
		}()
	}
	wg.Wait()
	for k, name := range skus {
		st := assertInvariant(t, s, name)
		if st.Sold != sold[k].Load() || st.Reserved != 0 {
			t.Fatalf("%s: %+v, want sold=%d reserved=0", name, st, sold[k].Load())
		}
	}
}

func TestStage3_ReserveManyIsAllOrNothing(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	mustAdd(t, s, "B", 1)
	_, err := s.ReserveMany([]Item{{"A", 5}, {"B", 2}})
	wantErr(t, err, ErrInsufficientStock)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 10})
	_, err = s.ReserveMany([]Item{{"A", 1}, {"Z", 1}})
	wantErr(t, err, ErrUnknownSKU)
	_, err = s.ReserveMany([]Item{{"A", 6}, {"A", 6}})
	wantErr(t, err, ErrInsufficientStock) // same SKU twice counts as 12
	_, err = s.ReserveMany(nil)
	wantErr(t, err, ErrInvalidQuantity)

	id, err := s.ReserveMany([]Item{{"A", 5}, {"B", 1}})
	if err != nil {
		t.Fatalf("ReserveMany: %v", err)
	}
	if err := s.Confirm(id); err != nil {
		t.Fatalf("Confirm: %v", err)
	}
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 5, Sold: 5})
	wantStock(t, s, "B", Stock{Supplied: 1, Sold: 1})
}

func TestStage3_DistinctSKUsDoNotSerialize(t *testing.T) {
	clock := newGateClock()
	s := New(clock, time.Hour)
	mustAdd(t, s, "A", 10)
	mustAdd(t, s, "B", 10)

	// Pause a Reserve on A inside its clock read, then reserve B meanwhile.
	clock.arm()
	aDone := make(chan error, 1)
	go func() { _, err := s.Reserve("A", 1); aDone <- err }()
	select {
	case <-clock.entered:
	case err := <-aDone:
		if err != nil {
			t.Fatalf("Reserve(A): %v", err)
		}
		t.Skip("Reserve never reads the clock yet; this check runs once reservations record their creation time (stage 4)")
	case <-time.After(5 * time.Second):
		t.Fatal("Reserve(A) neither returned nor read the clock within 5s")
	}

	bDone := make(chan error, 1)
	go func() { _, err := s.Reserve("B", 1); bDone <- err }()
	select {
	case err := <-bDone:
		if err != nil {
			t.Fatalf("Reserve(B): %v", err)
		}
	case <-time.After(5 * time.Second):
		close(clock.release)
		<-aDone
		t.Fatal("Reserve(B) waited for an unrelated Reserve(A): one lock serializes every SKU")
	}
	close(clock.release)
	if err := <-aDone; err != nil {
		t.Fatalf("Reserve(A): %v", err)
	}
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 9, Reserved: 1})
	wantStock(t, s, "B", Stock{Supplied: 10, Available: 9, Reserved: 1})
}

func TestStage3_OppositeOrderMultiSKUNoDeadlock(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 1_000_000)
	mustAdd(t, s, "B", 1_000_000)
	done := make(chan struct{})
	go func() {
		var wg sync.WaitGroup
		for g := range 100 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				items := []Item{{"A", 1}, {"B", 1}}
				if g%2 == 1 {
					items = []Item{{"B", 1}, {"A", 1}}
				}
				for range 200 {
					if id, err := s.ReserveMany(items); err == nil {
						_ = s.Cancel(id)
					}
				}
			}()
		}
		wg.Wait()
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(10 * time.Second):
		t.Fatal("multi-SKU reservations did not finish in 10s: likely deadlock (lock ordering)")
	}
	wantStock(t, s, "A", Stock{Supplied: 1_000_000, Available: 1_000_000})
	wantStock(t, s, "B", Stock{Supplied: 1_000_000, Available: 1_000_000})
}
