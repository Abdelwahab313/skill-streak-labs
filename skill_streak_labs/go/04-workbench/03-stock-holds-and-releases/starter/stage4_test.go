package inventory

import (
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestStage4_SweeperExpiresAtTTL(t *testing.T) {
	clock := newFakeClock()
	s := New(clock, 10*time.Minute)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 4)
	clock.Advance(9 * time.Minute)
	if n := s.ExpireDue(); n != 0 {
		t.Fatalf("ExpireDue before TTL = %d, want 0", n)
	}
	clock.Advance(time.Minute)
	if n := s.ExpireDue(); n != 1 {
		t.Fatalf("ExpireDue at TTL = %d, want 1 (expiry is inclusive)", n)
	}
	wantState(t, s, id, StateExpired)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 10})
	if n := s.ExpireDue(); n != 0 {
		t.Fatalf("second ExpireDue = %d, want 0", n)
	}
}

func TestStage4_LazyExpiryOnAccess(t *testing.T) {
	clock := newFakeClock()
	s := New(clock, time.Minute)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 4)
	clock.Advance(2 * time.Minute)
	wantErr(t, s.Confirm(id), ErrExpired)
	wantState(t, s, id, StateExpired)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 10})
}

func TestStage4_CancelAfterExpiryDoesNotReleaseTwice(t *testing.T) {
	clock := newFakeClock()
	s := New(clock, time.Minute)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 4)
	clock.Advance(time.Minute)
	s.ExpireDue()
	if err := s.Cancel(id); err != nil {
		t.Fatalf("Cancel after expiry: %v (want nil: already released)", err)
	}
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 10})
}

func TestStage4_ConfirmedNeverExpires(t *testing.T) {
	clock := newFakeClock()
	s := New(clock, time.Minute)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 4)
	if err := s.Confirm(id); err != nil {
		t.Fatalf("Confirm: %v", err)
	}
	clock.Advance(time.Hour)
	if n := s.ExpireDue(); n != 0 {
		t.Fatalf("ExpireDue = %d, want 0", n)
	}
	wantState(t, s, id, StateConfirmed)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 6, Sold: 4})
}

func TestStage4_ZeroTTLNeverExpires(t *testing.T) {
	clock := newFakeClock()
	s := New(clock, 0)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 4)
	clock.Advance(365 * 24 * time.Hour)
	if n := s.ExpireDue(); n != 0 {
		t.Fatalf("ExpireDue = %d, want 0", n)
	}
	if err := s.Confirm(id); err != nil {
		t.Fatalf("Confirm: %v", err)
	}
}

func TestStage4_ConfirmVsExpireRace(t *testing.T) {
	clock := newFakeClock()
	s := New(clock, time.Minute)
	mustAdd(t, s, "A", 500)
	ids := make([]string, 500)
	for i := range ids {
		ids[i] = mustReserve(t, s, "A", 1)
	}
	// 100 goroutines confirm while a sweeper loops. Each confirms the first half
	// of its share, then all wait at a barrier while the clock jumps past the
	// TTL, then they confirm the second half racing the sweeper.
	outcome := make([]atomic.Int32, len(ids)) // 1 = confirm ok, 2 = ErrExpired
	var firstHalf sync.WaitGroup
	firstHalf.Add(100)
	advanced := make(chan struct{})
	go func() {
		firstHalf.Wait()
		clock.Advance(time.Minute)
		close(advanced)
	}()
	stop := make(chan struct{})
	sweeperDone := make(chan struct{})
	go func() {
		defer close(sweeperDone)
		for {
			select {
			case <-stop:
				return
			default:
				s.ExpireDue()
			}
		}
	}()
	var wg sync.WaitGroup
	for w := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := w; i < len(ids); i += 100 {
				if i >= len(ids)/2 && i-100 < len(ids)/2 {
					firstHalf.Done()
					<-advanced
				}
				err := s.Confirm(ids[i])
				switch {
				case err == nil:
					outcome[i].Store(1)
				case errors.Is(err, ErrExpired):
					outcome[i].Store(2)
				default:
					t.Errorf("Confirm(%s): unexpected %v", ids[i], err)
				}
			}
		}()
	}
	wg.Wait()
	close(stop)
	<-sweeperDone
	s.ExpireDue()

	var confirmed, expired int64
	for i, id := range ids {
		switch outcome[i].Load() {
		case 1:
			confirmed++
			wantState(t, s, id, StateConfirmed)
		case 2:
			expired++
			wantState(t, s, id, StateExpired)
		}
	}
	if confirmed != 250 || expired != 250 {
		t.Fatalf("confirmed=%d expired=%d, want 250 confirmed before the TTL and 250 expired after it", confirmed, expired)
	}
	st := assertInvariant(t, s, "A")
	if st.Sold != confirmed || st.Reserved != 0 || st.Available != expired {
		t.Fatalf("stock %+v, want sold=%d reserved=0 available=%d", st, confirmed, expired)
	}
}
