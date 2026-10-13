package httpapi

// api exclude add|remove|list: the founder-run exclusion list (005 FR-009, plan.md
// "Founder-run commands"). No HTTP route, no UI.

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
	"text/tabwriter"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"skillstreak/api/db/sqlc"
	"skillstreak/api/internal/config"
)

const excludeUsage = "usage: api exclude add <email|install-uuid> [--note text] | remove <value> | list"

func Exclude(ctx context.Context, cfg config.Config, args []string) error {
	if cfg.DatabaseURL == "" {
		return errors.New("DATABASE_URL is not set")
	}
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	return runExclude(ctx, pool, args, os.Stdout)
}

// exclusionKind infers the row kind: a UUID is an install id, one @ is an email.
func exclusionKind(value string) (kind, lowered string, err error) {
	lowered = strings.ToLower(strings.TrimSpace(value))
	if _, err := uuid.Parse(lowered); err == nil {
		return "install", lowered, nil
	}
	if strings.Count(lowered, "@") == 1 && len(lowered) >= 3 {
		return "email", lowered, nil
	}
	return "", "", fmt.Errorf("%q is neither an email nor an install uuid", value)
}

func runExclude(ctx context.Context, pool *pgxpool.Pool, args []string, out io.Writer) error {
	if len(args) == 0 {
		return errors.New(excludeUsage)
	}
	q := sqlc.New(pool)
	switch args[0] {
	case "add":
		if len(args) < 2 {
			return errors.New(excludeUsage)
		}
		kind, value, err := exclusionKind(args[1])
		if err != nil {
			return err
		}
		var note pgtype.Text
		for i := 2; i < len(args); i++ {
			if args[i] == "--note" && i+1 < len(args) {
				note = pgtype.Text{String: args[i+1], Valid: true}
				i++
			} else {
				return errors.New(excludeUsage)
			}
		}
		if err := q.AddExclusion(ctx, sqlc.AddExclusionParams{Kind: kind, Value: value, Note: note}); err != nil {
			return err
		}
		fmt.Fprintf(out, "excluded %s %s\n", kind, value)
		return nil
	case "remove":
		if len(args) != 2 {
			return errors.New(excludeUsage)
		}
		kind, value, err := exclusionKind(args[1])
		if err != nil {
			return err
		}
		n, err := q.RemoveExclusion(ctx, sqlc.RemoveExclusionParams{Kind: kind, Value: value})
		if err != nil {
			return err
		}
		if n == 0 {
			return fmt.Errorf("%s %s not found", kind, value)
		}
		fmt.Fprintf(out, "removed %s %s\n", kind, value)
		return nil
	case "list":
		rows, err := q.ListExclusions(ctx)
		if err != nil {
			return err
		}
		w := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
		fmt.Fprintln(w, "kind\tvalue\tadded_at\tnote\taccount")
		for _, r := range rows {
			account := ""
			if r.Kind == "email" {
				id, err := learnerByEmail(ctx, pool, r.Value)
				switch {
				case err != nil:
					return err
				case id == "":
					account = "no account"
				default:
					account = "learner " + id
				}
			}
			fmt.Fprintf(w, "%s\t%s\t%s\t%s\t%s\n", r.Kind, r.Value, r.AddedAt.Time.UTC().Format("2006-01-02 15:04"), r.Note.String, account)
		}
		return w.Flush()
	default:
		return errors.New(excludeUsage)
	}
}

// learnerByEmail resolves an exclusion email through the identity provider's user store
// (research.md section 7). It returns "" when no account has that email.
func learnerByEmail(ctx context.Context, pool *pgxpool.Pool, email string) (string, error) {
	var id pgtype.UUID
	err := pool.QueryRow(ctx, "SELECT id FROM auth.users WHERE lower(email) = $1 LIMIT 1", strings.ToLower(email)).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("auth.users lookup: %w", err)
	}
	return uuidString(id), nil
}
