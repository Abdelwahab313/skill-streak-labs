package users

import (
	"context"
	"sync"
)

// MemRepo mirrors the Postgres repo: Save writes every column of the row
// (UPDATE users SET name=$2, email=$3, ... WHERE id=$1); emails are unique.
type MemRepo struct {
	mu   sync.Mutex
	rows map[int64]User
}

func NewMemRepo(us ...User) *MemRepo {
	m := &MemRepo{rows: map[int64]User{}}
	for _, u := range us {
		m.rows[u.ID] = u
	}
	return m
}

func (m *MemRepo) Get(_ context.Context, id int64) (User, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	u, ok := m.rows[id]
	if !ok {
		return User{}, ErrNotFound
	}
	return u, nil
}

func (m *MemRepo) Save(_ context.Context, u User) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for id, other := range m.rows {
		if id != u.ID && other.Email == u.Email {
			return ErrDuplicateEmail
		}
	}
	m.rows[u.ID] = u
	return nil
}
