package catalog

import (
	"context"
	"sync"
	"time"
)

// MemCache stands in for Redis in tests. ttl <= 0 means no expiry, like SET without EX.
type MemCache struct {
	mu   sync.Mutex
	data map[string]memEntry
	Now  func() time.Time
}

type memEntry struct {
	val     []byte
	expires time.Time
}

func NewMemCache() *MemCache {
	return &MemCache{data: map[string]memEntry{}, Now: time.Now}
}

func (c *MemCache) Get(_ context.Context, key string) ([]byte, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.data[key]
	if !ok || (!e.expires.IsZero() && c.Now().After(e.expires)) {
		return nil, ErrMiss
	}
	return e.val, nil
}

func (c *MemCache) Set(_ context.Context, key string, val []byte, ttl time.Duration) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	e := memEntry{val: val}
	if ttl > 0 {
		e.expires = c.Now().Add(ttl)
	}
	c.data[key] = e
	return nil
}
