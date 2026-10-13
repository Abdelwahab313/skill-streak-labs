package httpapi

import (
	"context"
	"skillstreak/api/internal/migrate"
	"skillstreak/api/internal/testutil"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// TestContentSchema: goose Up on an empty database also creates the 010 question bank
// (schema `content`, five tables, two group roles). The learner tables and their RLS
// assertions stay in TestMigrations.
func TestContentSchema(t *testing.T) {
	ctx := context.Background()
	url := testutil.FreshDB(t, "content_schema")
	if err := migrate.Up(ctx, url); err != nil {
		t.Fatalf("up on empty db: %v", err)
	}
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	rows, err := pool.Query(ctx, `SELECT table_name FROM information_schema.tables WHERE table_schema = 'content'`)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	want := map[string]bool{"track": true, "lesson": true, "question": true, "cross_listing": true, "change_set": true, "bundle": true}
	seen := 0
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			t.Fatal(err)
		}
		if !want[name] {
			t.Errorf("unexpected content table %s", name)
			continue
		}
		seen++
	}
	if seen != len(want) {
		t.Errorf("found %d of %d content tables", seen, len(want))
	}

	for _, role := range []string{"content_reader", "content_writer"} {
		var n int
		if err := pool.QueryRow(ctx, `SELECT count(*) FROM pg_roles WHERE rolname = $1`, role).Scan(&n); err != nil {
			t.Fatal(err)
		}
		if n != 1 {
			t.Errorf("role %s missing", role)
		}
	}
	var writerReads bool
	if err := pool.QueryRow(ctx, `SELECT pg_has_role('content_writer', 'content_reader', 'MEMBER')`).Scan(&writerReads); err != nil {
		t.Fatal(err)
	}
	if !writerReads {
		t.Error("content_writer is not a member of content_reader")
	}

	// 012: the bundle rewrite (delete then insert) runs as content_writer; nothing else is deletable.
	for table, want := range map[string]bool{"content.bundle": true, "content.question": false} {
		var can bool
		if err := pool.QueryRow(ctx, `SELECT has_table_privilege('content_writer', $1, 'DELETE')`, table).Scan(&can); err != nil {
			t.Fatal(err)
		}
		if can != want {
			t.Errorf("content_writer DELETE on %s = %v, want %v", table, can, want)
		}
	}
}
