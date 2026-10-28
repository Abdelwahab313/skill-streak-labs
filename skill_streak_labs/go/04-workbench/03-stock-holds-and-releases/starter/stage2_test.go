package inventory

import "testing"

func TestStage2_ConfirmMovesReservedToSold(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 3)
	wantState(t, s, id, StateReserved)
	if err := s.Confirm(id); err != nil {
		t.Fatalf("Confirm: %v", err)
	}
	wantState(t, s, id, StateConfirmed)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 7, Sold: 3})
}

func TestStage2_CancelReturnsStock(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 3)
	if err := s.Cancel(id); err != nil {
		t.Fatalf("Cancel: %v", err)
	}
	wantState(t, s, id, StateCancelled)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 10})
}

func TestStage2_DoubleCancelIsIdempotent(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 3)
	for range 3 {
		if err := s.Cancel(id); err != nil {
			t.Fatalf("Cancel: %v", err)
		}
	}
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 10})
}

func TestStage2_DoubleConfirmIsIdempotent(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	id := mustReserve(t, s, "A", 3)
	for range 3 {
		if err := s.Confirm(id); err != nil {
			t.Fatalf("Confirm: %v", err)
		}
	}
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 7, Sold: 3})
}

func TestStage2_IllegalTransitionsRejected(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	cancelled := mustReserve(t, s, "A", 2)
	confirmed := mustReserve(t, s, "A", 3)
	if err := s.Cancel(cancelled); err != nil {
		t.Fatalf("Cancel: %v", err)
	}
	if err := s.Confirm(confirmed); err != nil {
		t.Fatalf("Confirm: %v", err)
	}
	wantErr(t, s.Confirm(cancelled), ErrInvalidTransition)
	wantErr(t, s.Cancel(confirmed), ErrInvalidTransition)
	wantState(t, s, cancelled, StateCancelled)
	wantState(t, s, confirmed, StateConfirmed)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 7, Sold: 3})
}

func TestStage2_UnknownReservation(t *testing.T) {
	s := New(newFakeClock(), 0)
	wantErr(t, s.Confirm("nope"), ErrUnknownReservation)
	wantErr(t, s.Cancel("nope"), ErrUnknownReservation)
	_, err := s.State("nope")
	wantErr(t, err, ErrUnknownReservation)
}
