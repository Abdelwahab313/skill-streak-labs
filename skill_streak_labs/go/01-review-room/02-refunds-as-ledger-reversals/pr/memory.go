package refunds

import (
	"context"
	"errors"
	"sync"
)

var ErrNotFound = errors.New("not found")

// MemCharges and MemLedger back local dev and tests; prod uses the
// Postgres implementations in internal/store.
type MemCharges struct {
	mu   sync.Mutex
	rows map[string]Charge
}

func NewMemCharges(cs ...Charge) *MemCharges {
	m := &MemCharges{rows: map[string]Charge{}}
	for _, c := range cs {
		m.rows[c.ID] = c
	}
	return m
}

func (m *MemCharges) Get(_ context.Context, id string) (Charge, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	c, ok := m.rows[id]
	if !ok {
		return Charge{}, ErrNotFound
	}
	return c, nil
}

func (m *MemCharges) SetRefunded(_ context.Context, id string, refunded float64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	c, ok := m.rows[id]
	if !ok {
		return ErrNotFound
	}
	c.Refunded = refunded
	m.rows[id] = c
	return nil
}

type MemLedger struct {
	mu      sync.Mutex
	Entries []LedgerEntry
}

func (m *MemLedger) Insert(_ context.Context, e LedgerEntry) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.Entries = append(m.Entries, e)
	return nil
}
