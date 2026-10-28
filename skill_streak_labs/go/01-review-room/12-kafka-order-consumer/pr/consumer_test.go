package orders

import (
	"context"
	"sync"
	"testing"
	"time"
)

type fakeBroker struct {
	mu        sync.Mutex
	msgs      []Message
	next      int
	committed []int64
}

func (b *fakeBroker) Write(_ context.Context, topic string, key, value []byte) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.msgs = append(b.msgs, Message{Topic: topic, Offset: int64(len(b.msgs)), Key: key, Value: value})
	return nil
}

func (b *fakeBroker) Fetch(ctx context.Context) (Message, error) {
	for {
		b.mu.Lock()
		if b.next < len(b.msgs) {
			m := b.msgs[b.next]
			b.next++
			b.mu.Unlock()
			return m, nil
		}
		b.mu.Unlock()
		select {
		case <-ctx.Done():
			return Message{}, ctx.Err()
		case <-time.After(5 * time.Millisecond):
		}
	}
}

func (b *fakeBroker) Commit(_ context.Context, m Message) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.committed = append(b.committed, m.Offset)
	return nil
}

type fakeMailer struct {
	mu   sync.Mutex
	sent []string
}

func (f *fakeMailer) SendOrderUpdate(_ context.Context, _, orderID, status string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.sent = append(f.sent, orderID+":"+status)
	return nil
}

func (f *fakeMailer) count() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.sent)
}

type fakeStore struct {
	mu     sync.Mutex
	status map[string]string
}

func (s *fakeStore) ApplyStatus(_ context.Context, id, status string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.status[id] = status
	return nil
}

func TestProcessesPublishedOrders(t *testing.T) {
	broker := &fakeBroker{}
	mailer := &fakeMailer{}
	store := &fakeStore{status: map[string]string{}}
	pub := NewPublisher(broker)

	for _, id := range []string{"o1", "o2", "o3"} {
		if err := pub.Publish(context.Background(), OrderEvent{OrderID: id, Status: "created", Email: id + "@example.com"}); err != nil {
			t.Fatal(err)
		}
	}

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error)
	go func() { done <- NewProcessor(broker, mailer, store, 4).Run(ctx) }()

	deadline := time.Now().Add(2 * time.Second)
	for mailer.count() < 3 && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	cancel()
	if err := <-done; err != nil {
		t.Fatal(err)
	}

	if got := mailer.count(); got != 3 {
		t.Fatalf("emails sent = %d, want 3", got)
	}
	store.mu.Lock()
	defer store.mu.Unlock()
	if store.status["o2"] != "created" {
		t.Fatalf("o2 status = %q", store.status["o2"])
	}
}
