package metrics

import (
	"context"
	"sort"
	"sync"
	"time"
)

// MemStore mirrors the SQL queries against the events table.
type MemStore struct {
	mu     sync.Mutex
	Events []Event
}

func (m *MemStore) window(userID int64, from, to time.Time) []Event {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Event
	for _, e := range m.Events {
		if e.UserID == userID && !e.CreatedAt.Before(from) && e.CreatedAt.Before(to) {
			out = append(out, e)
		}
	}
	return out
}

func (m *MemStore) CountSessions(_ context.Context, userID int64, from, to time.Time) (int, error) {
	n := 0
	for _, e := range m.window(userID, from, to) {
		if e.Type == "session_start" {
			n++
		}
	}
	return n, nil
}

func (m *MemStore) CountByType(_ context.Context, userID int64, from, to time.Time) (map[string]int, error) {
	out := map[string]int{}
	for _, e := range m.window(userID, from, to) {
		out[e.Type]++
	}
	return out, nil
}

func (m *MemStore) RecentEvents(_ context.Context, userID int64, from, to time.Time, limit int) ([]Event, error) {
	es := m.window(userID, from, to)
	sort.Slice(es, func(i, j int) bool { return es[i].CreatedAt.After(es[j].CreatedAt) })
	if len(es) > limit {
		es = es[:limit]
	}
	return es, nil
}
