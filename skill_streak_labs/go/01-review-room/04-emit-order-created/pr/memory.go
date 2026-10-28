package checkout

import (
	"context"
	"sync"
)

type MemDB struct {
	mu     sync.Mutex
	Orders map[string]Order
}

func NewMemDB() *MemDB { return &MemDB{Orders: map[string]Order{}} }

func (m *MemDB) Begin(context.Context) (Tx, error) {
	return &memTx{db: m, pending: map[string]Order{}}, nil
}

type memTx struct {
	db      *MemDB
	pending map[string]Order
}

func (t *memTx) InsertOrder(_ context.Context, o Order) error {
	t.pending[o.ID] = o
	return nil
}

func (t *memTx) ReserveStock(context.Context, []LineItem) error { return nil }

func (t *memTx) Commit() error {
	t.db.mu.Lock()
	defer t.db.mu.Unlock()
	for id, o := range t.pending {
		t.db.Orders[id] = o
	}
	return nil
}

func (t *memTx) Rollback() error {
	t.pending = nil
	return nil
}

type Message struct {
	Topic      string
	Key, Value []byte
}

type MemPublisher struct {
	mu       sync.Mutex
	Messages []Message
}

func (p *MemPublisher) Publish(_ context.Context, topic string, key, value []byte) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.Messages = append(p.Messages, Message{Topic: topic, Key: key, Value: value})
	return nil
}
