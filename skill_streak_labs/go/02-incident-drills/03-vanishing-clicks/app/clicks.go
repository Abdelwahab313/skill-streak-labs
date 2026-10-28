package app

import (
	"context"
	"log"
	"net/http"
	"sync"
	"time"
)

// Sink receives aggregated click counts, e.g. an INSERT ... ON CONFLICT DO UPDATE batch.
type Sink interface {
	Write(batch map[string]int64) error
}

type MemorySink struct {
	mu     sync.Mutex
	totals map[string]int64
}

func NewMemorySink() *MemorySink { return &MemorySink{totals: map[string]int64{}} }

func (m *MemorySink) Write(batch map[string]int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for k, v := range batch {
		m.totals[k] += v
	}
	return nil
}

func (m *MemorySink) Total(key string) int64 {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.totals[key]
}

type Counter struct {
	counts map[string]int64
	sink   Sink
}

func NewCounter(sink Sink) *Counter {
	return &Counter{counts: map[string]int64{}, sink: sink}
}

func (c *Counter) Inc(campaign string) {
	c.counts[campaign]++
}

func (c *Counter) Snapshot() map[string]int64 {
	out := make(map[string]int64, len(c.counts))
	for k, v := range c.counts {
		out[k] = v
	}
	return out
}

func (c *Counter) Flush() error {
	batch := c.counts
	c.counts = map[string]int64{}
	if len(batch) == 0 {
		return nil
	}
	return c.sink.Write(batch)
}

// Run flushes every interval until ctx is done, then flushes once more.
func (c *Counter) Run(ctx context.Context, interval time.Duration) {
	t := time.NewTicker(interval)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			if err := c.Flush(); err != nil {
				log.Printf("final flush: %v", err)
			}
			return
		case <-t.C:
			if err := c.Flush(); err != nil {
				log.Printf("flush: %v", err)
			}
		}
	}
}

// Handler serves POST /click?campaign=<id>.
func (c *Counter) Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		campaign := r.URL.Query().Get("campaign")
		if campaign == "" {
			http.Error(w, "campaign required", http.StatusBadRequest)
			return
		}
		c.Inc(campaign)
		w.WriteHeader(http.StatusAccepted)
	})
}
