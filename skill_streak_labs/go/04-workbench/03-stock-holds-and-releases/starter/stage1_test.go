package inventory

import "testing"

func TestStage1_ReserveWithinStock(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	mustReserve(t, s, "A", 3)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 7, Reserved: 3})
}

func TestStage1_ReserveBeyondStockRejected(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	mustReserve(t, s, "A", 4)
	_, err := s.Reserve("A", 7)
	wantErr(t, err, ErrInsufficientStock)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 6, Reserved: 4})
}

func TestStage1_AddStockAccumulates(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 5)
	mustReserve(t, s, "A", 5)
	mustAdd(t, s, "A", 5)
	wantStock(t, s, "A", Stock{Supplied: 10, Available: 5, Reserved: 5})
}

func TestStage1_InvalidQuantity(t *testing.T) {
	s := New(newFakeClock(), 0)
	wantErr(t, s.AddStock("A", 0), ErrInvalidQuantity)
	wantErr(t, s.AddStock("A", -3), ErrInvalidQuantity)
	mustAdd(t, s, "A", 5)
	_, err := s.Reserve("A", 0)
	wantErr(t, err, ErrInvalidQuantity)
	_, err = s.Reserve("A", -1)
	wantErr(t, err, ErrInvalidQuantity)
	wantStock(t, s, "A", Stock{Supplied: 5, Available: 5})
}

func TestStage1_UnknownSKU(t *testing.T) {
	s := New(newFakeClock(), 0)
	_, err := s.Reserve("Z", 1)
	wantErr(t, err, ErrUnknownSKU)
	_, err = s.Stock("Z")
	wantErr(t, err, ErrUnknownSKU)
}

func TestStage1_ReservationIDsUnique(t *testing.T) {
	s := New(newFakeClock(), 0)
	mustAdd(t, s, "A", 10)
	seen := map[string]bool{}
	for range 10 {
		id := mustReserve(t, s, "A", 1)
		if seen[id] {
			t.Fatalf("duplicate reservation ID %q", id)
		}
		seen[id] = true
	}
	assertInvariant(t, s, "A")
}
