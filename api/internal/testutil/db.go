// Package testutil is the shared bootstrap for the API test binaries: the one
// postgres testcontainer, per-test databases, and the cohort fixture the report and
// metrics tests read. It is only ever linked into tests.
package testutil

import (
	"context"
	"fmt"
	"log"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"skillstreak/api/internal/migrate"
)

var (
	ContainerURL string
	Pool         *pgxpool.Pool
)

// RunMain boots one postgres:17-alpine container, migrates it, opens the shared pool
// and runs the suite. Call it from a package's TestMain.
func RunMain(m *testing.M) int {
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
	defer func() { _ = c.Terminate(ctx) }()

	ContainerURL, err = c.ConnectionString(ctx, "sslmode=disable")
	if err != nil {
		log.Printf("connection string: %v", err)
		return 1
	}
	if err := migrate.Up(ctx, ContainerURL); err != nil {
		log.Printf("migrate: %v", err)
		return 1
	}
	Pool, err = pgxpool.New(ctx, ContainerURL)
	if err != nil {
		log.Printf("pool: %v", err)
		return 1
	}
	defer Pool.Close()
	return m.Run()
}

// FreshDB creates an empty database in the shared container and returns its URL.
func FreshDB(t *testing.T, name string) string {
	t.Helper()
	ctx := context.Background()
	if _, err := Pool.Exec(ctx, fmt.Sprintf("CREATE DATABASE %s", name)); err != nil {
		t.Fatal(err)
	}
	return strings.Replace(ContainerURL, "/skillstreak?", "/"+name+"?", 1)
}
