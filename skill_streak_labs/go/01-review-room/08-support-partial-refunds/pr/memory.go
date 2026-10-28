package refunds

import (
	"context"
	"sync"
)

type MemStore struct {
	mu      sync.Mutex
	charges map[string]Charge
	Refunds []Refund
}

func NewMemStore(cs ...Charge) *MemStore {
	m := &MemStore{charges: map[string]Charge{}}
	for _, c := range cs {
		m.charges[c.ID] = c
	}
	return m
}

func (m *MemStore) GetCharge(_ context.Context, id string) (Charge, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	c, ok := m.charges[id]
	if !ok {
		return Charge{}, ErrNotFound
	}
	return c, nil
}

func (m *MemStore) AddRefunded(_ context.Context, chargeID string, amount float64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	c, ok := m.charges[chargeID]
	if !ok {
		return ErrNotFound
	}
	c.Refunded += amount
	m.charges[chargeID] = c
	return nil
}

func (m *MemStore) SaveRefund(_ context.Context, r Refund) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.Refunds = append(m.Refunds, r)
	return nil
}
