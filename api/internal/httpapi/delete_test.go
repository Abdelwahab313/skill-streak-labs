package httpapi

import (
	"context"
	"net/http"
	"skillstreak/api/internal/testutil"
	"slices"
	"testing"
	"time"
)

// cascadingTables lists every public table whose learner_id FK cascades on delete.
func cascadingTables(t *testing.T) []string {
	t.Helper()
	rows, err := testutil.Pool.Query(context.Background(), `
		SELECT DISTINCT tc.table_name
		FROM information_schema.referential_constraints rc
		JOIN information_schema.table_constraints tc
		  ON tc.constraint_name = rc.constraint_name AND tc.constraint_schema = rc.constraint_schema
		JOIN information_schema.key_column_usage kcu
		  ON kcu.constraint_name = tc.constraint_name AND kcu.constraint_schema = tc.constraint_schema
		WHERE tc.table_schema = 'public' AND rc.delete_rule = 'CASCADE' AND kcu.column_name = 'learner_id'
		ORDER BY 1`)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var n string
		rows.Scan(&n)
		out = append(out, n)
	}
	if len(out) < 5 {
		t.Fatalf("found only %d cascading tables: %v", len(out), out)
	}
	return out
}

func assertGone(t *testing.T, learner, install string) {
	t.Helper()
	for _, tb := range append(cascadingTables(t), "learner") {
		col := "learner_id"
		if tb == "learner" {
			col = "id"
		}
		var n int
		testutil.Pool.QueryRow(context.Background(), "SELECT count(*) FROM "+tb+" WHERE "+col+" = $1", learner).Scan(&n)
		if n != 0 {
			t.Errorf("%s still has %d rows for the learner", tb, n)
		}
	}
	var owner *string
	testutil.Pool.QueryRow(context.Background(), "SELECT learner_id::text FROM install WHERE id = $1", install).Scan(&owner)
	if owner != nil {
		t.Errorf("install still linked to %s", *owner)
	}
}

// assertInstallState checks the 005 columns: erased_at set, and posthog_deleted_at set or not.
func assertInstallState(t *testing.T, install string, erased, posthogDone bool) {
	t.Helper()
	var gotErased, gotDone bool
	err := testutil.Pool.QueryRow(context.Background(),
		"SELECT erased_at IS NOT NULL, posthog_deleted_at IS NOT NULL FROM install WHERE id = $1", install).Scan(&gotErased, &gotDone)
	if err != nil {
		t.Fatalf("install %s: %v", install, err)
	}
	if gotErased != erased || gotDone != posthogDone {
		t.Errorf("install %s erased=%v posthog_deleted=%v, want %v %v", install, gotErased, gotDone, erased, posthogDone)
	}
}

func TestDelete(t *testing.T) {
	t.Run("SC-007 hard delete and admin call", func(t *testing.T) {
		h, f := newTestAPI(t, "")
		fx := loadFixture(t).withFreshIDs()
		learner := newID()
		tok := signUp(t, h, f, learner, fx.InstallID)
		uploadFixture(t, h, tok, fx)

		res := call(t, h, "DELETE", "/v1/me", tok, nil)
		if res.status != http.StatusNoContent {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		assertGone(t, learner, fx.InstallID)
		if len(f.deletes) != 1 || f.deletes[0] != learner || f.deleteAPIKeys[0] != testSecretKey {
			t.Errorf("admin deletes %v with keys %v", f.deletes, f.deleteAPIKeys)
		}
	})

	t.Run("404 from auth counts as done", func(t *testing.T) {
		h, f := newTestAPI(t, "")
		learner, install := newID(), newID()
		tok := signUp(t, h, f, learner, install)
		f.setDeleteStatus(http.StatusNotFound)
		if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
			t.Errorf("got %d %s", res.status, res.raw)
		}
		assertGone(t, learner, install)
	})

	t.Run("004 SC-007 push tokens, sends and nothing-due days go with the account; others stay", func(t *testing.T) {
		h, f := newTestAPI(t, "")
		ctx := context.Background()
		learner, a, b, other := newID(), newID(), newID(), newID()
		tok := signUp(t, h, f, learner, a)
		signUp(t, h, f, learner, b)
		signUp(t, h, f, newID(), other)
		for _, install := range []string{a, b, other} {
			res := postInstall(t, h, map[string]any{"install_id": install, "days": []any{}, "signals": []any{},
				"empty_days": []any{"2026-12-22"},
				"push":       map[string]any{"token": "ExponentPushToken[" + install + "]", "platform": "ios", "time_zone": "UTC"}})
			if res.status != http.StatusOK {
				t.Fatalf("install sync: %d %s", res.status, res.raw)
			}
			if _, err := testutil.Pool.Exec(ctx, "INSERT INTO push_send (id, install_id, local_day) VALUES ($1, $2, '2026-12-22')", newID(), install); err != nil {
				t.Fatal(err)
			}
		}
		if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		for _, table := range []string{"push_token", "push_send", "install_day_empty"} {
			for install, want := range map[string]int{a: 0, b: 0, other: 1} {
				if n := countInstallRows(t, table, install); n != want {
					t.Errorf("%s rows for %s = %d, want %d", table, install, n, want)
				}
			}
		}
	})

	t.Run("SC-006 install records, signals and PostHog persons go with the account", func(t *testing.T) {
		ph := newFakePostHog(t)
		h, f, _ := newTestAPIWith(t, "", ph)
		learner, a, b := newID(), newID(), newID()
		tok := signUp(t, h, f, learner, a)
		signUp(t, h, f, learner, b)
		for _, install := range []string{a, b} {
			body := installBody(install,
				[]any{dayRec("2026-12-21", 1_797_876_000_000, "Europe/Berlin")},
				[]any{map[string]any{"id": newID(), "kind": "fake_door_tap", "door": "pro", "at": 1_797_876_000_000}})
			if res := postInstall(t, h, body); res.status != http.StatusOK {
				t.Fatalf("install sync: %d %s", res.status, res.raw)
			}
		}
		fx := loadFixture(t).withFreshIDs()
		fx.InstallID = a
		uploadFixture(t, h, tok, fx)

		if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		assertGone(t, learner, a)
		for _, install := range []string{a, b} {
			if n := countInstallRows(t, "install_day_done", install) + countInstallRows(t, "payer_signal", install); n != 0 {
				t.Errorf("install %s still has %d 005 rows", install, n)
			}
			assertInstallState(t, install, true, true)
		}
		calls := ph.deleteCalls()
		if len(calls) != 1 {
			t.Fatalf("%d bulk_delete calls, want 1", len(calls))
		}
		// The one request covers both installs (and any left pending by earlier
		// deletions in the shared database, FR-027) with their events.
		if !slices.Contains(calls[0].DistinctIDs, a) || !slices.Contains(calls[0].DistinctIDs, b) || !calls[0].DeleteEvents {
			t.Errorf("bulk_delete ids %v delete_events %v", calls[0].DistinctIDs, calls[0].DeleteEvents)
		}
		if calls[0].Auth != "Bearer "+testPostHogKey || calls[0].ContentType != "application/json" {
			t.Errorf("headers: %q %q", calls[0].Auth, calls[0].ContentType)
		}
	})

	t.Run("SC-010 PostHog failures leave installs pending; a later deletion clears them", func(t *testing.T) {
		ph := newFakePostHog(t)
		h, f, _ := newTestAPIWith(t, "", ph)
		failures := []struct {
			name   string
			status int
			body   string
			hang   time.Duration
		}{
			{"500", http.StatusInternalServerError, `{"detail":"boom"}`, 0},
			{"timeout", http.StatusAccepted, `{"deletion_errors":[]}`, time.Second},
			{"deletion_errors", http.StatusAccepted, `{"persons_found":1,"deletion_errors":["x"]}`, 0},
		}
		var pending []string
		for _, c := range failures {
			ph.setDelete(c.status, c.body, c.hang)
			learner, install := newID(), newID()
			tok := signUp(t, h, f, learner, install)
			postInstall(t, h, installBody(install, []any{dayRec("2026-12-21", 1_797_876_000_000, "UTC")}, nil))
			if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
				t.Errorf("%s: got %d %s, want 204", c.name, res.status, res.raw)
			}
			assertGone(t, learner, install)
			if n := countInstallRows(t, "install_day_done", install); n != 0 {
				t.Errorf("%s: %d install rows left", c.name, n)
			}
			assertInstallState(t, install, true, false)
			pending = append(pending, install)
		}

		ph.setDelete(http.StatusAccepted, `{"persons_found":0,"deletion_errors":[]}`, 0)
		learner, install := newID(), newID()
		tok := signUp(t, h, f, learner, install)
		before := len(ph.deleteCalls())
		if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		for _, id := range append(pending, install) {
			assertInstallState(t, id, true, true)
		}
		calls := ph.deleteCalls()[before:]
		if len(calls) != 1 {
			t.Fatalf("%d bulk_delete calls on the clearing delete, want 1", len(calls))
		}
		for _, id := range append(pending, install) {
			if !slices.Contains(calls[0].DistinctIDs, id) {
				t.Errorf("clearing bulk_delete misses %s", id)
			}
		}
	})

	t.Run("no PostHog configured: 204, installs stay pending", func(t *testing.T) {
		ph := newFakePostHog(t)
		h, f := newTestAPI(t, "")
		learner, install := newID(), newID()
		tok := signUp(t, h, f, learner, install)
		if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		assertInstallState(t, install, true, false)
		if n := len(ph.deleteCalls()); n != 0 {
			t.Errorf("fake received %d calls", n)
		}
	})

	t.Run("an erased install can still upload; the rows are stored", func(t *testing.T) {
		ph := newFakePostHog(t)
		h, f, _ := newTestAPIWith(t, "", ph)
		learner, install := newID(), newID()
		tok := signUp(t, h, f, learner, install)
		if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		if res := postInstall(t, h, installBody(install, []any{dayRec("2026-12-22", 1_797_962_400_000, "UTC")}, nil)); res.status != http.StatusOK {
			t.Errorf("erased install upload: %d %s", res.status, res.raw)
		}
		if n := countInstallRows(t, "install_day_done", install); n != 1 {
			t.Errorf("%d rows, want 1", n)
		}
		assertInstallState(t, install, true, true)
	})

	t.Run("auth failure gives 502 with rows gone; retry gives 204", func(t *testing.T) {
		h, f := newTestAPI(t, "")
		fx := loadFixture(t).withFreshIDs()
		learner := newID()
		tok := signUp(t, h, f, learner, fx.InstallID)
		uploadFixture(t, h, tok, fx)

		f.setDeleteStatus(http.StatusInternalServerError)
		res := call(t, h, "DELETE", "/v1/me", tok, nil)
		if res.status != http.StatusBadGateway {
			t.Errorf("got %d %s, want 502", res.status, res.raw)
		}
		assertGone(t, learner, fx.InstallID)

		f.setDeleteStatus(http.StatusOK)
		if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
			t.Errorf("retry: got %d %s", res.status, res.raw)
		}
		if len(f.deletes) != 2 {
			t.Errorf("%d admin deletes, want 2", len(f.deletes))
		}
	})
}
