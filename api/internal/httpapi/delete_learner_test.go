package httpapi

import (
	"bytes"
	"context"
	"net/http"
	"skillstreak/api/internal/testutil"
	"strings"
	"testing"
)

// api delete-learner <email> [--dry-run]: the founder-run deletion for emailed requests
// (007 FR-009, plan.md "Founder-run deletion"). Same effects as DELETE /v1/me.

func TestDeleteLearner(t *testing.T) {
	ctx := context.Background()
	ensureAuthUsers(t, testutil.Pool)
	ph := newFakePostHog(t)
	h, f, s := newTestAPIWith(t, "", ph)

	seed := func(t *testing.T, email string) (learner, a, b string) {
		t.Helper()
		learner, a, b = newID(), newID(), newID()
		addAuthUser(t, testutil.Pool, learner, email)
		tok := signUp(t, h, f, learner, a)
		signUp(t, h, f, learner, b)
		for _, install := range []string{a, b} {
			body := installBody(install, []any{dayRec("2026-12-21", 1_797_876_000_000, "Europe/Berlin")}, nil)
			if res := postInstall(t, h, body); res.status != http.StatusOK {
				t.Fatalf("install sync: %d %s", res.status, res.raw)
			}
		}
		fx := loadFixture(t).withFreshIDs()
		fx.InstallID = a
		uploadFixture(t, h, tok, fx)
		return learner, a, b
	}

	run := func(args ...string) (string, error) {
		var out bytes.Buffer
		err := runDeleteLearner(ctx, s, args, &out)
		return out.String(), err
	}

	t.Run("dry run prints the learner and changes nothing", func(t *testing.T) {
		learner, a, b := seed(t, "Dry@Example.com")
		days := countRows(t, "daily_session", learner)
		out, err := run("dry@example.com", "--dry-run")
		if err != nil {
			t.Fatal(err)
		}
		for _, want := range []string{learner, "2 installs", "dry run"} {
			if !strings.Contains(out, want) {
				t.Errorf("dry-run output lacks %q:\n%s", want, out)
			}
		}
		if !strings.Contains(out, "days done") {
			t.Errorf("dry-run output lacks the days done:\n%s", out)
		}
		if n := countRows(t, "daily_session", learner); n != days || days == 0 {
			t.Errorf("daily_session rows %d, want %d unchanged and non-zero", n, days)
		}
		for _, install := range []string{a, b} {
			assertInstallState(t, install, false, false)
		}
		if len(f.deletes) != 0 || len(ph.deleteCalls()) != 0 {
			t.Errorf("dry run called supabase %d and posthog %d times", len(f.deletes), len(ph.deleteCalls()))
		}
	})

	t.Run("deletes every row, erases both installs and calls both providers once", func(t *testing.T) {
		learner, a, b := seed(t, "Leaver@Example.com")
		before, phBefore := len(f.deletes), len(ph.deleteCalls())
		out, err := run("leaver@example.com")
		if err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(out, learner) {
			t.Errorf("output lacks the learner id:\n%s", out)
		}
		assertGone(t, learner, a)
		for _, install := range []string{a, b} {
			if n := countInstallRows(t, "install_day_done", install); n != 0 {
				t.Errorf("install %s still has %d done rows", install, n)
			}
			assertInstallState(t, install, true, true)
		}
		if got := f.deletes[before:]; len(got) != 1 || got[0] != learner {
			t.Errorf("supabase admin deletes %v, want [%s]", got, learner)
		}
		if got := ph.deleteCalls()[phBefore:]; len(got) != 1 {
			t.Errorf("%d posthog bulk_delete calls, want 1", len(got))
		}
	})

	t.Run("an unknown email is refused", func(t *testing.T) {
		if _, err := run("nobody@example.com"); err == nil || !strings.Contains(err.Error(), "no user") {
			t.Errorf("got %v, want a \"no user\" error", err)
		}
		if _, err := run(); err == nil {
			t.Error("no arguments accepted")
		}
		if _, err := run("not-an-email"); err == nil {
			t.Error("a non-email accepted")
		}
	})
}
