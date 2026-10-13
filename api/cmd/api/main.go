package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
	_ "time/tzdata" // serve and report must not depend on the host's zoneinfo

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"

	"skillstreak/api/internal/config"
	"skillstreak/api/internal/httpapi"
	"skillstreak/api/internal/migrate"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: api serve | api migrate | api report --launch YYYY-MM-DD [--as-of YYYY-MM-DD] | api exclude add|remove|list | api delete-learner <email> [--dry-run]")
		os.Exit(2)
	}
	cfg := config.Load()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var err error
	switch os.Args[1] {
	case "serve":
		err = serve(ctx, cfg)
	case "migrate":
		err = migrate.Up(ctx, cfg.MigrateDatabaseURL)
	case "report":
		err = httpapi.Report(ctx, cfg, os.Args[2:])
	case "exclude":
		err = httpapi.Exclude(ctx, cfg, os.Args[2:])
	case "delete-learner":
		err = httpapi.DeleteLearner(ctx, cfg, os.Args[2:])
	default:
		err = fmt.Errorf("unknown command %q", os.Args[1])
	}
	if err != nil {
		log.Fatal(err)
	}
}

func serve(ctx context.Context, cfg config.Config) error {
	if cfg.SiteURL == "" {
		return errors.New("SITE_URL is not set: the beta form needs the site origin to redirect to")
	}
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	sqlDB := stdlib.OpenDBFromPool(pool)
	p, err := migrate.Provider(sqlDB, false)
	if err != nil {
		sqlDB.Close()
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

	api, err := httpapi.New(ctx, pool, cfg)
	if err != nil {
		return err
	}
	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           api.Routes(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      120 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdownCtx)
	}()
	log.Printf("listening on %s", srv.Addr)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
