package httpapi

import (
	"bytes"
	"context"
	"net/http"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"skillstreak/api/db/sqlc"
	"skillstreak/api/internal/testutil"
)

// ensureAuthUsers creates the stand-in for Supabase's auth.users in a test database.
// Never a goose migration (ADR-0006): the report only reads it.
func ensureAuthUsers(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	ctx := context.Background()
	for _, sql := range []string{
		"CREATE SCHEMA IF NOT EXISTS auth",
		"CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY, email text)",
	} {
		if _, err := pool.Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
}

func addAuthUser(t *testing.T, pool *pgxpool.Pool, id, email string) {
	t.Helper()
	if _, err := pool.Exec(context.Background(), "INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING", id, email); err != nil {
		t.Fatal(err)
	}
}

func exclusions(t *testing.T) map[string]sqlc.CohortExclusion {
	t.Helper()
	rows, err := sqlc.New(testutil.Pool).ListExclusions(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	out := map[string]sqlc.CohortExclusion{}
	for _, r := range rows {
		out[r.Kind+":"+r.Value] = r
	}
	return out
}

func TestExclude(t *testing.T) {
	ctx := context.Background()
	ensureAuthUsers(t, testutil.Pool)
	run := func(args ...string) (string, error) {
		var out bytes.Buffer
		err := runExclude(ctx, testutil.Pool, args, &out)
		return out.String(), err
	}

	t.Run("add lower-cases and infers the kind", func(t *testing.T) {
		if _, err := run("add", "Founder@Example.com", "--note", "founder"); err != nil {
			t.Fatal(err)
		}
		install := newID()
		if _, err := run("add", strings.ToUpper(install)); err != nil {
			t.Fatal(err)
		}
		if _, err := run("add", "nonsense"); err == nil {
			t.Error("a value that is neither a UUID nor an email was accepted")
		}
		if _, err := run("add", "two@at@signs"); err == nil {
			t.Error("two @ accepted")
		}
		got := exclusions(t)
		if r, ok := got["email:founder@example.com"]; !ok || r.Note.String != "founder" {
			t.Errorf("email row: %+v", r)
		}
		if _, ok := got["install:"+install]; !ok {
			t.Errorf("install row missing: %v", got)
		}
	})

	t.Run("a second add updates the note without a duplicate", func(t *testing.T) {
		before := len(exclusions(t))
		if _, err := run("add", "founder@example.com", "--note", "still the founder"); err != nil {
			t.Fatal(err)
		}
		got := exclusions(t)
		if len(got) != before || got["email:founder@example.com"].Note.String != "still the founder" {
			t.Errorf("rows %d (was %d), note %q", len(got), before, got["email:founder@example.com"].Note.String)
		}
	})

	t.Run("remove deletes, and a missing value is an error", func(t *testing.T) {
		if _, err := run("add", "gone@example.com"); err != nil {
			t.Fatal(err)
		}
		if _, err := run("remove", "Gone@Example.com"); err != nil {
			t.Fatal(err)
		}
		if _, ok := exclusions(t)["email:gone@example.com"]; ok {
			t.Error("row still there after remove")
		}
		if _, err := run("remove", "gone@example.com"); err == nil || !strings.Contains(err.Error(), "not found") {
			t.Errorf("second remove: %v", err)
		}
	})

	t.Run("list shows each row and whether an email matches auth.users", func(t *testing.T) {
		learner := newID()
		addAuthUser(t, testutil.Pool, learner, "Matched@Example.com")
		if _, err := run("add", "matched@example.com"); err != nil {
			t.Fatal(err)
		}
		if _, err := run("add", "nobody@example.com"); err != nil {
			t.Fatal(err)
		}
		out, err := run("list")
		if err != nil {
			t.Fatal(err)
		}
		for _, want := range []string{"email", "founder@example.com", "still the founder", "matched@example.com", learner, "nobody@example.com", "no account"} {
			if !strings.Contains(out, want) {
				t.Errorf("list output lacks %q:\n%s", want, out)
			}
		}
	})

	t.Run("account deletion leaves exclusion rows in place", func(t *testing.T) {
		h, f := newTestAPI(t, "")
		learner, install := newID(), newID()
		addAuthUser(t, testutil.Pool, learner, "leaver@example.com")
		tok := signUp(t, h, f, learner, install)
		if _, err := run("add", "leaver@example.com"); err != nil {
			t.Fatal(err)
		}
		if _, err := run("add", install); err != nil {
			t.Fatal(err)
		}
		if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		got := exclusions(t)
		if _, ok := got["email:leaver@example.com"]; !ok {
			t.Error("email exclusion removed by account deletion")
		}
		if _, ok := got["install:"+install]; !ok {
			t.Error("install exclusion removed by account deletion")
		}
	})

	t.Run("unknown command or missing value is an error", func(t *testing.T) {
		for _, args := range [][]string{{}, {"frobnicate"}, {"add"}, {"remove"}} {
			if _, err := run(args...); err == nil {
				t.Errorf("%v accepted", args)
			}
		}
	})
}
