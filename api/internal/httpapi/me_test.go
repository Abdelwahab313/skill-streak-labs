package httpapi

import (
	"context"
	"net/http"
	"reflect"
	"skillstreak/api/internal/testutil"
	"testing"
	"time"
)

func installLink(t *testing.T, installID string) (learner *string, linkedAt *time.Time) {
	t.Helper()
	err := testutil.Pool.QueryRow(context.Background(),
		"SELECT learner_id::text, linked_at FROM install WHERE id = $1", installID).Scan(&learner, &linkedAt)
	if err != nil {
		t.Fatal(err)
	}
	return learner, linkedAt
}

func TestMe(t *testing.T) {
	h, f := newTestAPI(t, "")
	ctx := context.Background()
	a, b, install := newID(), newID(), newID()

	t.Run("first call creates the learner and links the install", func(t *testing.T) {
		res := call(t, h, "PUT", "/v1/me", f.token(t, a, nil), map[string]string{"install_id": install})
		if res.status != http.StatusOK {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		if res.body["learner_id"] != a {
			t.Errorf("learner_id = %v, want %s", res.body["learner_id"], a)
		}
		owner, linkedAt := installLink(t, install)
		if owner == nil || *owner != a || linkedAt == nil {
			t.Errorf("install link = %v at %v, want %s", owner, linkedAt, a)
		}
	})

	t.Run("second call changes nothing", func(t *testing.T) {
		_, before := installLink(t, install)
		res := call(t, h, "PUT", "/v1/me", f.token(t, a, nil), map[string]string{"install_id": install})
		if res.status != http.StatusOK {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		owner, after := installLink(t, install)
		if *owner != a || !after.Equal(*before) {
			t.Errorf("link changed: %s at %v, was %s at %v", *owner, after, a, before)
		}
		var n int
		testutil.Pool.QueryRow(ctx, "SELECT count(*) FROM learner WHERE id = $1", a).Scan(&n)
		if n != 1 {
			t.Errorf("%d learner rows", n)
		}
	})

	t.Run("the same install used by another learner moves the link", func(t *testing.T) {
		res := call(t, h, "PUT", "/v1/me", f.token(t, b, nil), map[string]string{"install_id": install})
		if res.status != http.StatusOK {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		if owner, _ := installLink(t, install); *owner != b {
			t.Errorf("install linked to %s, want %s", *owner, b)
		}
	})

	t.Run("summary", func(t *testing.T) {
		exec := func(sql string, args ...any) {
			if _, err := testutil.Pool.Exec(ctx, sql, args...); err != nil {
				t.Fatal(err)
			}
		}
		for _, s := range []struct {
			day  string
			done bool
		}{{"2026-10-10", true}, {"2026-10-10", true}, {"2026-10-11", true}, {"2026-10-12", false}} {
			var doneAt any
			if s.done {
				doneAt = time.Now()
			}
			exec(`INSERT INTO daily_session (id, learner_id, install_id, local_day, card_ids, created_at, done_at)
			      VALUES ($1, $2, $3, $4, '{}', now(), $5)`, newID(), a, install, s.day, doneAt)
		}
		exec(`INSERT INTO active_track (learner_id, track, goal, position) VALUES
		      ($1, 'rust', 'learn', 2), ($1, 'go', 'refresh', 0), ($1, 'kubernetes', 'polish', 1)`, a)

		res := call(t, h, "PUT", "/v1/me", f.token(t, a, nil), map[string]string{"install_id": install})
		summary, _ := res.body["summary"].(map[string]any)
		if summary["days_done"] != float64(2) {
			t.Errorf("days_done = %v, want 2", summary["days_done"])
		}
		want := []any{"go", "kubernetes", "rust"}
		if !reflect.DeepEqual(summary["active_tracks"], want) {
			t.Errorf("active_tracks = %v, want %v", summary["active_tracks"], want)
		}

		empty := call(t, h, "PUT", "/v1/me", f.token(t, newID(), nil), map[string]string{"install_id": newID()})
		es, _ := empty.body["summary"].(map[string]any)
		if es["days_done"] != float64(0) || !reflect.DeepEqual(es["active_tracks"], []any{}) {
			t.Errorf("empty summary = %v", es)
		}
	})

	t.Run("bad install id", func(t *testing.T) {
		res := call(t, h, "PUT", "/v1/me", f.token(t, a, nil), map[string]string{"install_id": "nope"})
		if res.status != http.StatusBadRequest || res.errorCode() != "bad_request" {
			t.Errorf("got %d %s", res.status, res.raw)
		}
	})
}

// 014 FR-051: summary.last_day is the learner day of the latest review, or null.
func TestMeLastDay(t *testing.T) {
	h, f := newTestAPI(t, "")
	learner, install := newID(), newID()
	tok := f.token(t, learner, nil)

	res := call(t, h, "PUT", "/v1/me", tok, map[string]string{"install_id": install})
	if res.status != http.StatusOK {
		t.Fatalf("got %d %s", res.status, res.raw)
	}
	summary, _ := res.body["summary"].(map[string]any)
	if v, ok := summary["last_day"]; !ok || v != nil {
		t.Fatalf("no reviews: last_day = %v (present %v), want null", v, ok)
	}

	batch := emptyBatch(install)
	batch["reviews"] = []any{
		review(newID(), "go-L1-01-a-q01", "2026-10-27", 1793000000000, "pass"),
		review(newID(), "go-L1-01-a-q02", "2026-10-20", 1792400000000, "fail"),
	}
	if res := call(t, h, "POST", "/v1/sync", tok, batch); res.status != http.StatusOK {
		t.Fatalf("sync: %d %s", res.status, res.raw)
	}
	res = call(t, h, "PUT", "/v1/me", tok, map[string]string{"install_id": install})
	summary, _ = res.body["summary"].(map[string]any)
	if summary["last_day"] != "2026-10-27" {
		t.Fatalf("last_day = %v, want 2026-10-27", summary["last_day"])
	}
}
