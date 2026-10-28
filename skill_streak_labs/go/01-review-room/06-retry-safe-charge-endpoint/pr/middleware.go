package idempotency

import (
	"bytes"
	"net/http"
	"sync"
)

const Header = "Idempotency-Key"

type Record struct {
	Body []byte
}

type Store interface {
	Get(key string) (Record, bool)
	Set(key string, rec Record)
}

// Middleware replays the stored response when a request repeats an
// Idempotency-Key, so a mobile retry doesn't create a second charge.
func Middleware(store Store) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			key := r.Header.Get(Header)
			if key == "" {
				next.ServeHTTP(w, r)
				return
			}

			if rec, ok := store.Get(key); ok {
				w.Header().Set("Content-Type", "application/json")
				w.Header().Set("Idempotent-Replayed", "true")
				_, _ = w.Write(rec.Body)
				return
			}

			cw := &captureWriter{ResponseWriter: w}
			next.ServeHTTP(cw, r)
			store.Set(key, Record{Body: cw.buf.Bytes()})
		})
	}
}

type captureWriter struct {
	http.ResponseWriter
	buf bytes.Buffer
}

func (c *captureWriter) Write(p []byte) (int, error) {
	c.buf.Write(p)
	return c.ResponseWriter.Write(p)
}

// MemoryStore is the default store; each instance keeps its own map.
type MemoryStore struct {
	mu   sync.RWMutex
	recs map[string]Record
}

func NewMemoryStore() *MemoryStore {
	return &MemoryStore{recs: map[string]Record{}}
}

func (m *MemoryStore) Get(key string) (Record, bool) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	rec, ok := m.recs[key]
	return rec, ok
}

func (m *MemoryStore) Set(key string, rec Record) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.recs[key] = rec
}
