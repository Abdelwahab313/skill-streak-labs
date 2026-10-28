package shard

import (
	"context"
	"testing"
	"time"
)

func TestRepo_CreateAndListByAuthor(t *testing.T) {
	ctx := context.Background()
	repo := NewRepo(&MemNode{}, &MemNode{}, &MemNode{})
	base := time.Date(2026, 10, 1, 12, 0, 0, 0, time.UTC)

	for i := range 5 {
		if _, err := repo.Create(ctx, Post{AuthorID: 42, Body: "hi", CreatedAt: base.Add(time.Duration(i) * time.Minute)}); err != nil {
			t.Fatal(err)
		}
	}
	got, err := repo.ByAuthor(ctx, 42, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 5 {
		t.Fatalf("got %d posts, want 5", len(got))
	}
	if !got[0].CreatedAt.After(got[4].CreatedAt) {
		t.Fatal("want newest first")
	}
}

func TestRepo_RecentFirstPage(t *testing.T) {
	ctx := context.Background()
	repo := NewRepo(&MemNode{}, &MemNode{}, &MemNode{})
	base := time.Date(2026, 10, 1, 12, 0, 0, 0, time.UTC)

	for i := range 30 {
		if _, err := repo.Create(ctx, Post{AuthorID: int64(i), CreatedAt: base.Add(time.Duration(i) * time.Second)}); err != nil {
			t.Fatal(err)
		}
	}
	got, err := repo.Recent(ctx, 10, 0)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 10 || !got[0].CreatedAt.Equal(base.Add(29*time.Second)) {
		t.Fatalf("unexpected first page: %d items, first=%v", len(got), got[0].CreatedAt)
	}
}
