package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/testcontainers/testcontainers-go/modules/postgres"
)

var (
	containerURL string
	testPool     *pgxpool.Pool
)

func TestMain(m *testing.M) {
	os.Exit(run(m))
}

func run(m *testing.M) int {
	ctx := context.Background()
	c, err := postgres.Run(ctx, "postgres:17-alpine",
		postgres.WithDatabase("skillstreak"),
		postgres.WithUsername("postgres"),
		postgres.WithPassword("postgres"),
		postgres.BasicWaitStrategies(),
	)
	if err != nil {
		log.Printf("start postgres: %v", err)
		return 1
	}
	defer c.Terminate(ctx)

	containerURL, err = c.ConnectionString(ctx, "sslmode=disable")
	if err != nil {
		log.Printf("connection string: %v", err)
		return 1
	}
	if err := migrate(ctx, containerURL); err != nil {
		log.Printf("migrate: %v", err)
		return 1
	}
	testPool, err = pgxpool.New(ctx, containerURL)
	if err != nil {
		log.Printf("pool: %v", err)
		return 1
	}
	defer testPool.Close()
	return m.Run()
}

// freshDB creates an empty database in the shared container and returns its URL.
func freshDB(t *testing.T, name string) string {
	t.Helper()
	ctx := context.Background()
	if _, err := testPool.Exec(ctx, fmt.Sprintf("CREATE DATABASE %s", name)); err != nil {
		t.Fatal(err)
	}
	return strings.Replace(containerURL, "/skillstreak?", "/"+name+"?", 1)
}

func TestMigrations(t *testing.T) {
	ctx := context.Background()
	url := freshDB(t, "migrations_empty")
	if err := migrate(ctx, url); err != nil {
		t.Fatalf("up on empty db: %v", err)
	}

	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	sqlDB := stdlib.OpenDBFromPool(pool)
	defer sqlDB.Close()
	p, err := newProvider(sqlDB, false)
	if err != nil {
		t.Fatal(err)
	}
	pending, err := p.HasPending(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if pending {
		t.Fatal("migrations still pending after Up")
	}

	rows, err := pool.Query(ctx, `
		SELECT c.relname, c.relrowsecurity
		FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
		WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'goose_db_version'`)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	want := map[string]bool{"learner": true, "install": true, "review": true, "daily_session": true,
		"track_event": true, "active_track": true, "timezone_change": true}
	seen := 0
	for rows.Next() {
		var name string
		var rls bool
		if err := rows.Scan(&name, &rls); err != nil {
			t.Fatal(err)
		}
		if !want[name] {
			t.Errorf("unexpected table %s", name)
			continue
		}
		seen++
		if !rls {
			t.Errorf("table %s has row level security off", name)
		}
	}
	if seen != len(want) {
		t.Errorf("found %d of %d tables", seen, len(want))
	}
}
