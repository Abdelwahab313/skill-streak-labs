package main

import (
	"context"
	"net/http"
	"testing"
)

// cascadingTables lists every public table whose learner_id FK cascades on delete.
func cascadingTables(t *testing.T) []string {
	t.Helper()
	rows, err := testPool.Query(context.Background(), `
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
		testPool.QueryRow(context.Background(), "SELECT count(*) FROM "+tb+" WHERE "+col+" = $1", learner).Scan(&n)
		if n != 0 {
			t.Errorf("%s still has %d rows for the learner", tb, n)
		}
	}
	var owner *string
	testPool.QueryRow(context.Background(), "SELECT learner_id::text FROM install WHERE id = $1", install).Scan(&owner)
	if owner != nil {
		t.Errorf("install still linked to %s", *owner)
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
