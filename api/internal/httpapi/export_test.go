package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"reflect"
	"skillstreak/api/internal/testutil"
	"testing"
	"time"
)

func uploadFixture(t *testing.T, h http.Handler, tok string, fx fixture) {
	t.Helper()
	for _, b := range fx.batches(t, 500) {
		mustSync(t, h, tok, b)
	}
}

// normalize round-trips v through JSON so maps compare with float64 numbers and []any lists.
func normalize(t *testing.T, v any) any {
	t.Helper()
	raw, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	var out any
	json.Unmarshal(raw, &out)
	return out
}

func byID(t *testing.T, rows any) map[string]any {
	out := map[string]any{}
	for _, r := range normalize(t, rows).([]any) {
		m := r.(map[string]any)
		out[m["id"].(string)] = m
	}
	return out
}

func TestExport(t *testing.T) {
	h, f := newTestAPI(t, "")
	ctx := context.Background()
	fx := loadFixture(t).withFreshIDs()
	learner := newID()
	tok := signUp(t, h, f, learner, fx.InstallID)
	uploadFixture(t, h, tok, fx)

	res := call(t, h, "GET", "/v1/me/export", tok, nil)
	if res.status != http.StatusOK {
		t.Fatalf("export: %d %s", res.status, res.raw)
	}

	t.Run("SC-001 server half: export equals the uploaded rows", func(t *testing.T) {
		var wantReviews, wantSessions, wantEvents []any
		for _, r := range fx.Reviews {
			wantReviews = append(wantReviews, fixtureReview(r))
		}
		for _, s := range fx.Sessions {
			wantSessions = append(wantSessions, fixtureSession(t, s))
		}
		for _, e := range fx.TrackEvents {
			wantEvents = append(wantEvents, fixtureEvent(e))
		}
		for name, pair := range map[string][2]any{
			"reviews":      {wantReviews, res.body["reviews"]},
			"sessions":     {wantSessions, res.body["sessions"]},
			"track_events": {wantEvents, res.body["track_events"]},
		} {
			want, got := byID(t, pair[0]), byID(t, pair[1])
			if len(want) != len(got) {
				t.Errorf("%s: %d rows exported, want %d", name, len(got), len(want))
			}
			for id, w := range want {
				if !reflect.DeepEqual(w, got[id]) {
					t.Errorf("%s %s:\n got  %v\n want %v", name, id, got[id], w)
					break
				}
			}
		}
		if !reflect.DeepEqual(normalize(t, fx.ActiveTracks), res.body["active_tracks"]) {
			t.Errorf("active_tracks %v, want %v", res.body["active_tracks"], fx.ActiveTracks)
		}
		last := fx.Zones[len(fx.Zones)-1]["zone"]
		if res.body["time_zone"] != last {
			t.Errorf("time_zone %v, want %v", res.body["time_zone"], last)
		}
	})

	t.Run("export holds reviews of record only", func(t *testing.T) {
		b := emptyBatch(fx.InstallID)
		b["active_tracks"] = fx.ActiveTracks
		b["reviews"] = []any{review(newID(), fx.Reviews[0]["card_id"].(string), fx.Reviews[0]["local_day"].(string),
			int64(fx.Reviews[0]["answered_at"].(float64))+60000, "fail")}
		mustSync(t, h, tok, b)
		again := call(t, h, "GET", "/v1/me/export", tok, nil)
		if n := len(again.body["reviews"].([]any)); n != len(fx.Reviews) {
			t.Errorf("%d reviews exported after a duplicate, want %d", n, len(fx.Reviews))
		}
	})

	t.Run("SC-006 done days across the zone change and DST end", func(t *testing.T) {
		rows, err := testutil.Pool.Query(ctx, `SELECT DISTINCT local_day FROM daily_session
			WHERE learner_id = $1 AND done_at IS NOT NULL ORDER BY 1`, learner)
		if err != nil {
			t.Fatal(err)
		}
		defer rows.Close()
		var got []string
		for rows.Next() {
			var d time.Time
			rows.Scan(&d)
			got = append(got, d.Format(time.DateOnly))
		}
		if !reflect.DeepEqual(got, fx.Expected.DoneDays) {
			t.Errorf("done days\n got  %v\n want %v", got, fx.Expected.DoneDays)
		}
	})
}

func TestDeleteData(t *testing.T) {
	h, f := newTestAPI(t, "")
	fx := loadFixture(t).withFreshIDs()
	learner := newID()
	tok := signUp(t, h, f, learner, fx.InstallID)
	uploadFixture(t, h, tok, fx)

	res := call(t, h, "DELETE", "/v1/me/data", tok, nil)
	if res.status != http.StatusNoContent {
		t.Fatalf("delete data: %d %s", res.status, res.raw)
	}
	for _, tb := range learnerTables {
		if n := countRows(t, tb, learner); n != 0 {
			t.Errorf("%s still has %d rows", tb, n)
		}
	}
	if n := countRows(t, "install", learner); n != 1 {
		t.Errorf("install link count %d, want 1", n)
	}
	if res := call(t, h, "PUT", "/v1/me", tok, map[string]string{"install_id": fx.InstallID}); res.status != http.StatusOK {
		t.Fatalf("learner row gone after delete data: %d %s", res.status, res.raw)
	}

	uploadFixture(t, h, tok, fx)
	if n := countRows(t, "review", learner); n != len(fx.Reviews) {
		t.Errorf("re-upload stored %d reviews, want %d", n, len(fx.Reviews))
	}
}
