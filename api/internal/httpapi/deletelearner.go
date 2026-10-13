package httpapi

// api delete-learner <email> [--dry-run]: the founder-run deletion for requests that
// arrive by email (007 FR-009, plan.md "Founder-run deletion"). It resolves the email
// through auth.users the way `api exclude list` does and then runs the same deletion
// as DELETE /v1/me. No HTTP route, no UI.

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"

	"skillstreak/api/internal/config"
)

const deleteLearnerUsage = "usage: api delete-learner <email> [--dry-run]"

func DeleteLearner(ctx context.Context, cfg config.Config, args []string) error {
	if cfg.DatabaseURL == "" {
		return errors.New("DATABASE_URL is not set")
	}
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	s, err := New(ctx, pool, cfg)
	if err != nil {
		return err
	}
	return runDeleteLearner(ctx, s, args, os.Stdout)
}

func runDeleteLearner(ctx context.Context, s *Server, args []string, out io.Writer) error {
	var email string
	dryRun := false
	for _, a := range args {
		switch {
		case a == "--dry-run":
			dryRun = true
		case strings.HasPrefix(a, "-") || email != "":
			return errors.New(deleteLearnerUsage)
		default:
			email = a
		}
	}
	if email == "" {
		return errors.New(deleteLearnerUsage)
	}
	kind, lowered, err := exclusionKind(email)
	if err != nil || kind != "email" {
		return fmt.Errorf("%q is not an email address", email)
	}
	id, err := learnerByEmail(ctx, s.pool, lowered)
	if err != nil {
		return err
	}
	if id == "" {
		return fmt.Errorf("no user with email %s", lowered)
	}
	learner, _ := parseUUID(id)
	days, err := s.q.DaysDone(ctx, learner)
	if err != nil {
		return err
	}
	var installs int
	if err := s.pool.QueryRow(ctx, "SELECT count(*) FROM install WHERE learner_id = $1", learner).Scan(&installs); err != nil {
		return err
	}
	fmt.Fprintf(out, "learner %s: %d days done, %d installs\n", id, days, installs)
	if dryRun {
		fmt.Fprintln(out, "dry run: nothing changed")
		return nil
	}
	if err := s.DeleteLearner(ctx, learner); err != nil {
		return err
	}
	fmt.Fprintf(out, "deleted learner %s: server rows removed, %d installs erased, PostHog deletion requested, auth user deleted\n", id, installs)
	return nil
}
