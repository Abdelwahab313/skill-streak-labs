package notify

import (
	"context"
	"fmt"
	"sync"
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 1, 12, 0, 0, 0, time.UTC)

// fakeClock: Sleep returns immediately and advances Now by d.
type fakeClock struct {
	mu     sync.Mutex
	now    time.Time
	sleeps []time.Duration
}

func newFakeClock() *fakeClock { return &fakeClock{now: t0} }

func (c *fakeClock) Now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.now
}

func (c *fakeClock) Sleep(ctx context.Context, d time.Duration) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.now = c.now.Add(d)
	c.sleeps = append(c.sleeps, d)
	return nil
}

func (c *fakeClock) Sleeps() []time.Duration {
	c.mu.Lock()
	defer c.mu.Unlock()
	return append([]time.Duration(nil), c.sleeps...)
}

// fakeProvider records every call; fn decides the result (nil fn = success).
type fakeProvider struct {
	mu    sync.Mutex
	fn    func(token string, n Notification) error
	calls map[string]int
	sent  map[string]int // key: notificationID/token, successful sends only
}

func newFakeProvider(fn func(token string, n Notification) error) *fakeProvider {
	return &fakeProvider{fn: fn, calls: map[string]int{}, sent: map[string]int{}}
}

func (p *fakeProvider) Send(ctx context.Context, token string, n Notification) error {
	p.mu.Lock()
	p.calls[token]++
	p.mu.Unlock()
	var err error
	if p.fn != nil {
		err = p.fn(token, n)
	}
	if err == nil {
		p.mu.Lock()
		p.sent[n.ID+"/"+token]++
		p.mu.Unlock()
	}
	return err
}

func (p *fakeProvider) Calls(token string) int {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.calls[token]
}

func (p *fakeProvider) TotalCalls() int {
	p.mu.Lock()
	defer p.mu.Unlock()
	n := 0
	for _, c := range p.calls {
		n += c
	}
	return n
}

func (p *fakeProvider) Sent() map[string]int {
	p.mu.Lock()
	defer p.mu.Unlock()
	out := make(map[string]int, len(p.sent))
	for k, v := range p.sent {
		out[k] = v
	}
	return out
}

func mustRegister(t *testing.T, s *Service, user string, tokens ...string) {
	t.Helper()
	for _, tok := range tokens {
		if err := s.RegisterDevice(user, tok); err != nil {
			t.Fatalf("RegisterDevice(%q, %q): %v", user, tok, err)
		}
	}
}

func tokens(prefix string, n int) []string {
	out := make([]string, n)
	for i := range out {
		out[i] = fmt.Sprintf("%s-%04d", prefix, i)
	}
	return out
}

func note(id, user string) Notification {
	return Notification{ID: id, UserID: user, Category: "orders", Body: "hi", CreatedAt: t0}
}

func wantReport(t *testing.T, got, want Report) {
	t.Helper()
	if got != want {
		t.Fatalf("report = %+v, want %+v", got, want)
	}
}
