package shard

import (
	"context"
	"sort"
	"sync"
)

// MemNode mimics one shard for tests: BIGSERIAL ids, newest-first reads.
type MemNode struct {
	mu    sync.Mutex
	next  int64
	posts []Post
}

func (m *MemNode) Insert(_ context.Context, p Post) (int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.next++
	p.ID = m.next
	m.posts = append(m.posts, p)
	return p.ID, nil
}

func (m *MemNode) Get(_ context.Context, id int64) (Post, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, p := range m.posts {
		if p.ID == id {
			return p, nil
		}
	}
	return Post{}, ErrNotFound
}

func (m *MemNode) ByAuthor(_ context.Context, authorID int64, limit int) ([]Post, error) {
	var out []Post
	for _, p := range m.sorted() {
		if p.AuthorID == authorID {
			out = append(out, p)
		}
	}
	if len(out) > limit {
		out = out[:limit]
	}
	return out, nil
}

func (m *MemNode) Recent(_ context.Context, limit, offset int) ([]Post, error) {
	ps := m.sorted()
	if offset >= len(ps) {
		return nil, nil
	}
	ps = ps[offset:]
	if len(ps) > limit {
		ps = ps[:limit]
	}
	return ps, nil
}

func (m *MemNode) sorted() []Post {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := append([]Post(nil), m.posts...)
	sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt.After(out[j].CreatedAt) })
	return out
}
