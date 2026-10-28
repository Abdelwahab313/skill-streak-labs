package shard

import (
	"context"
	"errors"
	"sort"
	"time"
)

var ErrNotFound = errors.New("post not found")

type Post struct {
	ID        int64
	AuthorID  int64
	Body      string
	CreatedAt time.Time
}

// Node is one Postgres shard holding a `posts` table with id BIGSERIAL.
type Node interface {
	Insert(ctx context.Context, p Post) (int64, error)
	Get(ctx context.Context, id int64) (Post, error)
	ByAuthor(ctx context.Context, authorID int64, limit int) ([]Post, error)
	Recent(ctx context.Context, limit, offset int) ([]Post, error)
}

type Repo struct {
	router *Router
}

func NewRepo(nodes ...Node) *Repo {
	return &Repo{router: NewRouter(nodes)}
}

func (r *Repo) Create(ctx context.Context, p Post) (Post, error) {
	id, err := r.router.For(p.AuthorID).Insert(ctx, p)
	if err != nil {
		return Post{}, err
	}
	p.ID = id
	return p, nil
}

func (r *Repo) ByAuthor(ctx context.Context, authorID int64, limit int) ([]Post, error) {
	return r.router.For(authorID).ByAuthor(ctx, authorID, limit)
}

// Get serves /posts/{id} permalinks.
func (r *Repo) Get(ctx context.Context, id int64) (Post, error) {
	for _, n := range r.router.All() {
		p, err := n.Get(ctx, id)
		if err == nil {
			return p, nil
		}
		if !errors.Is(err, ErrNotFound) {
			return Post{}, err
		}
	}
	return Post{}, ErrNotFound
}

// Recent serves the global "latest posts" page.
func (r *Repo) Recent(ctx context.Context, limit, offset int) ([]Post, error) {
	var all []Post
	for _, n := range r.router.All() {
		ps, err := n.Recent(ctx, limit, offset)
		if err != nil {
			return nil, err
		}
		all = append(all, ps...)
	}
	sort.Slice(all, func(i, j int) bool { return all[i].CreatedAt.After(all[j].CreatedAt) })
	if len(all) > limit {
		all = all[:limit]
	}
	return all, nil
}
