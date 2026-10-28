package app

import (
	"bytes"
	"context"
	"net/http"
	"sync"
	"time"
)

type cachedResponse struct {
	Status    int
	Header    http.Header
	Body      []byte
	ExpiresAt time.Time
}

// Store stands in for Redis: SET key value EX ttl.
type Store struct {
	mu  sync.Mutex
	m   map[string]cachedResponse
	ttl time.Duration
	now func() time.Time
}

func NewStore(ttl time.Duration, now func() time.Time) *Store {
	return &Store{m: map[string]cachedResponse{}, ttl: ttl, now: now}
}

func (s *Store) Get(key string) (cachedResponse, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	c, ok := s.m[key]
	if !ok || s.now().After(c.ExpiresAt) {
		return cachedResponse{}, false
	}
	return c, true
}

func (s *Store) Put(key string, c cachedResponse) {
	s.mu.Lock()
	defer s.mu.Unlock()
	c.ExpiresAt = s.now().Add(s.ttl)
	s.m[key] = c
}

type recorder struct {
	http.ResponseWriter
	status int
	buf    bytes.Buffer
}

func (r *recorder) WriteHeader(code int) {
	r.status = code
	r.ResponseWriter.WriteHeader(code)
}

func (r *recorder) Write(p []byte) (int, error) {
	r.buf.Write(p)
	return r.ResponseWriter.Write(p)
}

// Idempotency replays the stored response when a POST repeats an Idempotency-Key.
func Idempotency(store *Store, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := r.Header.Get("Idempotency-Key")
		if r.Method != http.MethodPost || key == "" {
			next.ServeHTTP(w, r)
			return
		}
		if c, ok := store.Get(key); ok {
			for k, vs := range c.Header {
				for _, v := range vs {
					w.Header().Add(k, v)
				}
			}
			w.Header().Set("Idempotent-Replayed", "true")
			w.WriteHeader(c.Status)
			_, _ = w.Write(c.Body)
			return
		}

		rec := &recorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, r)
		if rec.status < 500 {
			store.Put(key, cachedResponse{
				Status: rec.status,
				Header: w.Header().Clone(),
				Body:   append([]byte(nil), rec.buf.Bytes()...),
			})
		}
	})
}

type tenantKey struct{}

func TenantFrom(ctx context.Context) string {
	t, _ := ctx.Value(tenantKey{}).(string)
	return t
}

// Auth resolves the X-Api-Key header to a tenant id.
func Auth(apiKeys map[string]string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		tenant, ok := apiKeys[r.Header.Get("X-Api-Key")]
		if !ok {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), tenantKey{}, tenant)))
	})
}
