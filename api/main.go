package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/lock"

	"skillstreak/api/db"
)

type config struct {
	DatabaseURL        string
	MigrateDatabaseURL string
	SupabaseURL        string
	SupabaseSecretKey  string
	MinAppVersion      string
	Port               string
	// PostHog private API (005 contracts/api.md "Config"). All three or none.
	PostHogHost      string
	PostHogProjectID string
	PostHogKey       string
	PostHogTimeout   time.Duration // zero means 5 s
	// The static site's origin, no trailing slash (007 contracts/api.md "Config").
	SiteURL string
	// The web client's origin for CORS and its minimum version (012 contracts/content-api.md
	// "Config"); both optional.
	WebOrigin     string
	MinWebVersion string
	// 004 contracts/api.md "Config": `expo` (default) or `off`; the optional Expo access token.
	PushProvider    string
	ExpoAccessToken string
}

func loadConfig() config {
	c := config{
		DatabaseURL:        os.Getenv("DATABASE_URL"),
		MigrateDatabaseURL: os.Getenv("MIGRATE_DATABASE_URL"),
		SupabaseURL:        os.Getenv("SUPABASE_URL"),
		SupabaseSecretKey:  os.Getenv("SUPABASE_SECRET_KEY"),
		MinAppVersion:      os.Getenv("MIN_APP_VERSION"),
		Port:               os.Getenv("PORT"),
		PostHogHost:        os.Getenv("POSTHOG_HOST"),
		PostHogProjectID:   os.Getenv("POSTHOG_PROJECT_ID"),
		PostHogKey:         os.Getenv("POSTHOG_PERSONAL_API_KEY"),
		SiteURL:            strings.TrimSuffix(os.Getenv("SITE_URL"), "/"),
		WebOrigin:          strings.TrimSuffix(os.Getenv("WEB_ORIGIN"), "/"),
		MinWebVersion:      os.Getenv("MIN_WEB_VERSION"),
		PushProvider:       os.Getenv("PUSH_PROVIDER"),
		ExpoAccessToken:    os.Getenv("EXPO_ACCESS_TOKEN"),
	}
	if c.MigrateDatabaseURL == "" {
		c.MigrateDatabaseURL = c.DatabaseURL
	}
	if c.Port == "" {
		c.Port = "8080"
	}
	return c
}

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: api serve | api migrate | api report --launch YYYY-MM-DD [--as-of YYYY-MM-DD] | api exclude add|remove|list | api delete-learner <email> [--dry-run]")
		os.Exit(2)
	}
	cfg := loadConfig()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var err error
	switch os.Args[1] {
	case "serve":
		err = serve(ctx, cfg)
	case "migrate":
		err = migrate(ctx, cfg.MigrateDatabaseURL)
	case "report":
		err = report(ctx, cfg, os.Args[2:])
	case "exclude":
		err = exclude(ctx, cfg, os.Args[2:])
	case "delete-learner":
		err = deleteLearnerCmd(ctx, cfg, os.Args[2:])
	default:
		err = fmt.Errorf("unknown command %q", os.Args[1])
	}
	if err != nil {
		log.Fatal(err)
	}
}

func newProvider(sqlDB *sql.DB, withLock bool) (*goose.Provider, error) {
	migrations, err := fs.Sub(db.Migrations, "migrations")
	if err != nil {
		return nil, err
	}
	var opts []goose.ProviderOption
	if withLock {
		locker, err := lock.NewPostgresSessionLocker()
		if err != nil {
			return nil, err
		}
		opts = append(opts, goose.WithSessionLocker(locker))
	}
	return goose.NewProvider(goose.DialectPostgres, sqlDB, migrations, opts...)
}

func migrate(ctx context.Context, url string) error {
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return err
	}
	defer pool.Close()
	sqlDB := stdlib.OpenDBFromPool(pool)
	defer sqlDB.Close()
	p, err := newProvider(sqlDB, true)
	if err != nil {
		return err
	}
	results, err := p.Up(ctx)
	for _, r := range results {
		log.Printf("migrated %s", r)
	}
	return err
}

func serve(ctx context.Context, cfg config) error {
	if cfg.SiteURL == "" {
		return errors.New("SITE_URL is not set: the beta form needs the site origin to redirect to")
	}
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	sqlDB := stdlib.OpenDBFromPool(pool)
	p, err := newProvider(sqlDB, false)
	if err != nil {
		return err
	}
	pending, err := p.HasPending(ctx)
	sqlDB.Close()
	if err != nil {
		return err
	}
	if pending {
		return errors.New("pending migrations: run `api migrate` first")
	}

	api, err := newServer(ctx, pool, cfg)
	if err != nil {
		return err
	}
	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           api.routes(),
		ReadHeaderTimeout: 10 * time.Second,
	}
	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		srv.Shutdown(shutdownCtx)
	}()
	log.Printf("listening on %s", srv.Addr)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
