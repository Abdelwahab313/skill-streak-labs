package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"slices"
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
	// 003's seven tables, 005's three, 007's one and 004's three. Other features add their own tables
	// in their own migrations; every public table must have RLS on, listed here or not.
	want := map[string]bool{"learner": true, "install": true, "review": true, "daily_session": true,
		"track_event": true, "active_track": true, "timezone_change": true,
		"install_day_done": true, "payer_signal": true, "cohort_exclusion": true,
		"beta_signup": true, "install_day_empty": true, "push_token": true, "push_send": true}
	seen := 0
	for rows.Next() {
		var name string
		var rls bool
		if err := rows.Scan(&name, &rls); err != nil {
			t.Fatal(err)
		}
		if want[name] {
			seen++
		}
		if !rls {
			t.Errorf("table %s has row level security off", name)
		}
	}
	if seen != len(want) {
		t.Errorf("found %d of %d tables", seen, len(want))
	}

	// 004: the reminder setting lives on the learner row; its Down and Up run cleanly.
	for _, col := range []string{"reminder_on", "reminder_minute"} {
		var n int
		err := pool.QueryRow(ctx, `SELECT count(*) FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = 'learner' AND column_name = $1`, col).Scan(&n)
		if err != nil {
			t.Fatal(err)
		}
		if n != 1 {
			t.Errorf("learner.%s missing", col)
		}
	}
	if _, err := p.DownTo(ctx, 5); err != nil {
		t.Fatalf("down to 5: %v", err)
	}
	if _, err := p.Up(ctx); err != nil {
		t.Fatalf("up again: %v", err)
	}

	// 005 extends install with the erasure and PostHog deletion state; 012 adds the platform.
	for _, col := range []string{"erased_at", "posthog_deleted_at", "platform"} {
		var n int
		err := pool.QueryRow(ctx, `SELECT count(*) FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = 'install' AND column_name = $1`, col).Scan(&n)
		if err != nil {
			t.Fatal(err)
		}
		if n != 1 {
			t.Errorf("install.%s missing", col)
		}
	}

	// 007: beta_signup holds exactly email, source, created_at (no address, agent or learner column).
	cols, err := pool.Query(ctx, `SELECT column_name FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'beta_signup' ORDER BY ordinal_position`)
	if err != nil {
		t.Fatal(err)
	}
	defer cols.Close()
	var got []string
	for cols.Next() {
		var c string
		if err := cols.Scan(&c); err != nil {
			t.Fatal(err)
		}
		got = append(got, c)
	}
	if want := []string{"email", "source", "created_at"}; !slices.Equal(got, want) {
		t.Errorf("beta_signup columns %v, want %v", got, want)
	}

	// 012: both platform checks accept web and nothing else new.
	for _, tb := range []string{"learner", "install"} {
		if _, err := pool.Exec(ctx, fmt.Sprintf("INSERT INTO %s (id, platform) VALUES (gen_random_uuid(), 'web')", tb)); err != nil {
			t.Errorf("%s.platform refuses web: %v", tb, err)
		}
		if _, err := pool.Exec(ctx, fmt.Sprintf("INSERT INTO %s (id, platform) VALUES (gen_random_uuid(), 'tv')", tb)); err == nil {
			t.Errorf("%s.platform accepts tv", tb)
		}
	}
}
