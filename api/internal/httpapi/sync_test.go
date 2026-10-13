package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"reflect"
	"skillstreak/api/internal/config"
	"skillstreak/api/internal/testutil"
	"strings"
	"testing"
	"time"
)

// fixture is api/testdata/history-30d.json, written by packages/core/scripts/history.ts
// in device SQLite shape (0/1 booleans, card_ids as JSON text, `uid` ids).
type fixture struct {
	InstallID    string           `json:"install_id"`
	Zones        []map[string]any `json:"zones"`
	ActiveTracks []map[string]any `json:"active_tracks"`
	TrackEvents  []map[string]any `json:"track_events"`
	Sessions     []map[string]any `json:"sessions"`
	Reviews      []map[string]any `json:"reviews"`
	Expected     struct {
		DoneDays []string `json:"done_days"`
	} `json:"expected"`
}

func loadFixture(t *testing.T) fixture {
	t.Helper()
	raw, err := os.ReadFile("../../testdata/history-30d.json")
	if err != nil {
		t.Fatal(err)
	}
	var f fixture
	if err := json.Unmarshal(raw, &f); err != nil {
		t.Fatal(err)
	}
	return f
}

func asBool(v any) bool {
	switch x := v.(type) {
	case bool:
		return x
	case float64:
		return x != 0
	}
	return false
}

func fixtureReview(r map[string]any) map[string]any {
	return map[string]any{
		"id": r["uid"], "card_id": r["card_id"], "track": r["track"], "local_day": r["local_day"],
		"answered_at": r["answered_at"], "verdict": r["verdict"], "overruled": asBool(r["overruled"]),
		"overruled_at": r["overruled_at"], "self_graded": asBool(r["self_graded"]),
		"ms_taken": r["ms_taken"], "bundle_version": r["bundle_version"],
	}
}

func fixtureSession(t *testing.T, s map[string]any) map[string]any {
	var ids []string
	if err := json.Unmarshal([]byte(s["card_ids"].(string)), &ids); err != nil {
		t.Fatal(err)
	}
	return map[string]any{
		"id": s["uid"], "local_day": s["local_day"], "card_ids": ids,
		"created_at": s["created_at"], "done_at": s["done_at"], "time_zone": s["time_zone"],
	}
}

func fixtureEvent(e map[string]any) map[string]any {
	return map[string]any{
		"id": e["uid"], "kind": e["kind"], "track": e["track"], "old_goal": e["old_goal"],
		"new_goal": e["new_goal"], "at": e["at"], "local_day": e["local_day"],
	}
}

// withFreshIDs copies the fixture with new row ids, so a second learner can upload it.
func (f fixture) withFreshIDs() fixture {
	remap := func(rows []map[string]any) []map[string]any {
		out := make([]map[string]any, len(rows))
		for i, r := range rows {
			c := map[string]any{}
			for k, v := range r {
				c[k] = v
			}
			c["uid"] = newID()
			out[i] = c
		}
		return out
	}
	f.Reviews, f.Sessions, f.TrackEvents = remap(f.Reviews), remap(f.Sessions), remap(f.TrackEvents)
	f.InstallID = newID()
	return f
}

// batches splits the fixture into POST /v1/sync bodies with at most size items per array.
// The first batch carries the first zone and the last batch the last zone.
func (f fixture) batches(t *testing.T, size int) []map[string]any {
	var reviews, sessions, events []any
	for _, r := range f.Reviews {
		reviews = append(reviews, fixtureReview(r))
	}
	for _, s := range f.Sessions {
		sessions = append(sessions, fixtureSession(t, s))
	}
	for _, e := range f.TrackEvents {
		events = append(events, fixtureEvent(e))
	}
	chunk := func(all []any, i int) []any {
		lo, hi := i*size, (i+1)*size
		if lo >= len(all) {
			return []any{}
		}
		return all[lo:min(hi, len(all))]
	}
	n := max((len(reviews)+size-1)/size, (len(sessions)+size-1)/size, (len(events)+size-1)/size, len(f.Zones))
	var out []map[string]any
	for i := range n {
		b := map[string]any{
			"install_id":    f.InstallID,
			"active_tracks": f.ActiveTracks,
			"reviews":       chunk(reviews, i),
			"sessions":      chunk(sessions, i),
			"track_events":  chunk(events, i),
		}
		if i == 0 {
			b["time_zone"] = f.Zones[0]
		}
		if i == n-1 {
			b["time_zone"] = f.Zones[len(f.Zones)-1]
		}
		out = append(out, b)
	}
	return out
}

func mustSync(t *testing.T, h http.Handler, tok string, batch map[string]any) {
	t.Helper()
	if res := call(t, h, "POST", "/v1/sync", tok, batch); res.status != http.StatusOK {
		t.Fatalf("sync: %d %s", res.status, res.raw)
	}
}

func emptyBatch(install string) map[string]any {
	return map[string]any{
		"install_id": install, "active_tracks": []any{},
		"reviews": []any{}, "sessions": []any{}, "track_events": []any{},
	}
}

func review(id, card, day string, answeredAt int64, verdict string) map[string]any {
	return map[string]any{
		"id": id, "card_id": card, "track": "go", "local_day": day, "answered_at": answeredAt,
		"verdict": verdict, "overruled": false, "overruled_at": nil, "self_graded": false,
		"ms_taken": 1000, "bundle_version": "v1",
	}
}

var learnerTables = []string{"review", "daily_session", "track_event", "active_track", "timezone_change"}

func TestSync(t *testing.T) {
	h, f := newTestAPI(t, "")
	ctx := context.Background()
	fx := loadFixture(t)

	t.Run("SC-002 idempotent upload", func(t *testing.T) {
		for _, size := range []int{500, 50} {
			fx := fx
			if size != 500 {
				fx = fx.withFreshIDs()
			}
			learner := newID()
			tok := signUp(t, h, f, learner, fx.InstallID)
			batches := fx.batches(t, size)
			for range 3 {
				for i, b := range batches {
					mustSync(t, h, tok, b)
					if i == 0 {
						mustSync(t, h, tok, b) // dropped confirmation: the app re-sends
					}
				}
			}
			want := map[string]int{
				"review": len(fx.Reviews), "daily_session": len(fx.Sessions), "track_event": len(fx.TrackEvents),
				"active_track": len(fx.ActiveTracks), "timezone_change": len(fx.Zones),
			}
			for _, tb := range learnerTables {
				if n := countRows(t, tb, learner); n != want[tb] {
					t.Errorf("size %d: %s has %d rows, want %d", size, tb, n, want[tb])
				}
			}
		}
	})

	t.Run("FR-009 earlier answer is the review of record in either order", func(t *testing.T) {
		for _, order := range []string{"late-first", "early-first"} {
			learner := newID()
			tok := signUp(t, h, f, learner, newID())
			early, late := newID(), newID()
			rEarly := review(early, "go-q1", "2026-10-10", 1791600000000, "pass")
			rLate := review(late, "go-q1", "2026-10-10", 1791600060000, "fail")
			b1, b2 := emptyBatch(newID()), emptyBatch(newID())
			if order == "late-first" {
				b1["reviews"], b2["reviews"] = []any{rLate}, []any{rEarly}
			} else {
				b1["reviews"], b2["reviews"] = []any{rEarly}, []any{rLate}
			}
			mustSync(t, h, tok, b1)
			mustSync(t, h, tok, b2)
			rows, err := testutil.Pool.Query(ctx, "SELECT id::text FROM review WHERE learner_id = $1 AND NOT duplicate", learner)
			if err != nil {
				t.Fatal(err)
			}
			var ofRecord []string
			for rows.Next() {
				var id string
				rows.Scan(&id)
				ofRecord = append(ofRecord, id)
			}
			rows.Close()
			if len(ofRecord) != 1 || ofRecord[0] != early {
				t.Errorf("%s: reviews of record %v, want [%s]", order, ofRecord, early)
			}
		}
	})

	t.Run("pass never becomes fail; fail becomes overruled pass", func(t *testing.T) {
		learner := newID()
		tok := signUp(t, h, f, learner, newID())
		passID, failID := newID(), newID()
		b := emptyBatch(newID())
		b["reviews"] = []any{review(passID, "go-q1", "2026-10-10", 1791600000000, "pass"),
			review(failID, "go-q2", "2026-10-10", 1791600001000, "fail")}
		mustSync(t, h, tok, b)

		resend := review(passID, "go-q1", "2026-10-10", 1791600000000, "fail")
		over := review(failID, "go-q2", "2026-10-10", 1791600001000, "pass")
		over["overruled"], over["overruled_at"] = true, int64(1791600003000)
		b["reviews"] = []any{resend, over}
		mustSync(t, h, tok, b)

		var v string
		testutil.Pool.QueryRow(ctx, "SELECT verdict FROM review WHERE id = $1", passID).Scan(&v)
		if v != "pass" {
			t.Errorf("pass re-sent as fail became %s", v)
		}
		var overruled bool
		var overruledAt *time.Time
		testutil.Pool.QueryRow(ctx, "SELECT verdict, overruled, overruled_at FROM review WHERE id = $1", failID).
			Scan(&v, &overruled, &overruledAt)
		if v != "pass" || !overruled || overruledAt == nil || overruledAt.UnixMilli() != 1791600003000 {
			t.Errorf("overrule gave %s overruled=%v at %v", v, overruled, overruledAt)
		}
	})

	t.Run("a session re-sent without done_at keeps it", func(t *testing.T) {
		learner := newID()
		tok := signUp(t, h, f, learner, newID())
		id := newID()
		s := map[string]any{"id": id, "local_day": "2026-10-10", "card_ids": []string{"a"},
			"created_at": int64(1791600000000), "done_at": int64(1791600100000), "time_zone": "Europe/Berlin"}
		b := emptyBatch(newID())
		b["sessions"] = []any{s}
		mustSync(t, h, tok, b)
		s["done_at"] = nil
		mustSync(t, h, tok, b)
		var doneAt *time.Time
		testutil.Pool.QueryRow(ctx, "SELECT done_at FROM daily_session WHERE id = $1", id).Scan(&doneAt)
		if doneAt == nil || doneAt.UnixMilli() != 1791600100000 {
			t.Errorf("done_at = %v", doneAt)
		}
	})

	t.Run("active tracks are replaced", func(t *testing.T) {
		learner := newID()
		tok := signUp(t, h, f, learner, newID())
		b := emptyBatch(newID())
		b["active_tracks"] = []any{map[string]any{"track": "go", "goal": "learn", "position": 0},
			map[string]any{"track": "rust", "goal": "polish", "position": 1}}
		mustSync(t, h, tok, b)
		b["active_tracks"] = []any{map[string]any{"track": "kubernetes", "goal": "refresh", "position": 0}}
		mustSync(t, h, tok, b)
		var tracks string
		testutil.Pool.QueryRow(ctx, "SELECT string_agg(track || ':' || goal, ',') FROM active_track WHERE learner_id = $1", learner).Scan(&tracks)
		if tracks != "kubernetes:refresh" {
			t.Errorf("active tracks %q", tracks)
		}
	})

	t.Run("FR-013 time zone", func(t *testing.T) {
		learner := newID()
		tok := signUp(t, h, f, learner, newID())
		b := emptyBatch(newID())
		b["time_zone"] = map[string]any{"zone": "Europe/Berlin", "since": int64(1791612000000)}
		mustSync(t, h, tok, b)
		delete(b, "time_zone")
		mustSync(t, h, tok, b)
		var zone *string
		testutil.Pool.QueryRow(ctx, "SELECT time_zone FROM learner WHERE id = $1", learner).Scan(&zone)
		if zone == nil || *zone != "Europe/Berlin" || countRows(t, "timezone_change", learner) != 1 {
			t.Errorf("zone %v, %d changes", zone, countRows(t, "timezone_change", learner))
		}
		b["time_zone"] = map[string]any{"zone": "America/New_York", "since": int64(1793275200000)}
		mustSync(t, h, tok, b)
		testutil.Pool.QueryRow(ctx, "SELECT time_zone FROM learner WHERE id = $1", learner).Scan(&zone)
		if *zone != "America/New_York" || countRows(t, "timezone_change", learner) != 2 {
			t.Errorf("after move: zone %v, %d changes", *zone, countRows(t, "timezone_change", learner))
		}
	})

	t.Run("FR-015 sync bookkeeping", func(t *testing.T) {
		learner := newID()
		tok := signUp(t, h, f, learner, newID())
		b := emptyBatch(newID())
		b["reviews"] = []any{review(newID(), "go-q1", "2026-10-10", 1791600000000, "pass")}
		mustSync(t, h, tok, b)
		var appVersion, platform *string
		var lastSync, received *time.Time
		testutil.Pool.QueryRow(ctx, "SELECT app_version, platform, last_sync_at FROM learner WHERE id = $1", learner).
			Scan(&appVersion, &platform, &lastSync)
		testutil.Pool.QueryRow(ctx, "SELECT received_at FROM review WHERE learner_id = $1", learner).Scan(&received)
		if appVersion == nil || *appVersion != "1.0.0" || platform == nil || *platform != "android" ||
			lastSync == nil || received == nil {
			t.Errorf("app_version %v platform %v last_sync %v received %v", appVersion, platform, lastSync, received)
		}
	})

	// 012 FR-020: web is a platform on the learner (every sync) and the install (first sight).
	t.Run("web platform on learner and install", func(t *testing.T) {
		learner, install, other := newID(), newID(), newID()
		tok := f.token(t, learner, nil)
		if res := call(t, h, "PUT", "/v1/me", tok, map[string]string{"install_id": install}, withPlatform("web")); res.status != http.StatusOK {
			t.Fatalf("PUT /v1/me: %d %s", res.status, res.raw)
		}
		if res := call(t, h, "POST", "/v1/sync", tok, emptyBatch(other), withPlatform("web")); res.status != http.StatusOK {
			t.Fatalf("sync: %d %s", res.status, res.raw)
		}
		var platform *string
		testutil.Pool.QueryRow(ctx, "SELECT platform FROM learner WHERE id = $1", learner).Scan(&platform)
		if platform == nil || *platform != "web" {
			t.Errorf("learner.platform %v, want web", testutil.Deref(platform))
		}
		for _, id := range []string{install, other} {
			if got := installPlatform(t, id); got == nil || *got != "web" {
				t.Errorf("install %s platform %v, want web", id, testutil.Deref(got))
			}
		}
		// A later sign-in from a phone on the same install keeps the first platform.
		call(t, h, "PUT", "/v1/me", tok, map[string]string{"install_id": install}, withPlatform("ios"))
		if got := installPlatform(t, install); got == nil || *got != "web" {
			t.Errorf("install platform moved to %v", testutil.Deref(got))
		}
	})

	t.Run("an invalid item rejects the whole batch", func(t *testing.T) {
		learner := newID()
		tok := signUp(t, h, f, learner, newID())
		bad := map[string]func(map[string]any){
			"bad uuid":       func(r map[string]any) { r["id"] = "not-a-uuid" },
			"bad verdict":    func(r map[string]any) { r["verdict"] = "maybe" },
			"bad day":        func(r map[string]any) { r["local_day"] = "2026-13-40" },
			"negative ms":    func(r map[string]any) { r["ms_taken"] = -1 },
			"empty card id":  func(r map[string]any) { r["card_id"] = "" },
			"overruled fail": func(r map[string]any) { r["overruled"], r["verdict"] = true, "fail" },
		}
		for name, mutate := range bad {
			b := emptyBatch(newID())
			broken := review(newID(), "go-q2", "2026-10-10", 1791600000000, "pass")
			mutate(broken)
			b["reviews"] = []any{review(newID(), "go-q1", "2026-10-10", 1791600000000, "pass"), broken}
			b["active_tracks"] = []any{map[string]any{"track": "go", "goal": "learn", "position": 0}}
			res := call(t, h, "POST", "/v1/sync", tok, b)
			if res.status != http.StatusBadRequest || res.errorCode() != "bad_request" {
				t.Errorf("%s: got %d %s", name, res.status, res.raw)
			}
		}
		for name, mutate := range map[string]func(map[string]any){
			"bad kind": func(b map[string]any) {
				b["track_events"] = []any{map[string]any{"id": newID(), "kind": "boom", "track": "go",
					"old_goal": nil, "new_goal": "learn", "at": 1791600000000, "local_day": "2026-10-10"}}
			},
			"bad goal": func(b map[string]any) {
				b["active_tracks"] = []any{map[string]any{"track": "go", "goal": "master", "position": 0}}
			},
			"bad install": func(b map[string]any) { b["install_id"] = "x" },
			"bad session day": func(b map[string]any) {
				b["sessions"] = []any{map[string]any{"id": newID(), "local_day": "10/10/2026", "card_ids": []string{},
					"created_at": 1791600000000, "done_at": nil, "time_zone": "Europe/Berlin"}}
			},
			"too many items": func(b map[string]any) {
				var rs []any
				for i := range 501 {
					rs = append(rs, review(newID(), "go-q"+strings.Repeat("x", i%3), "2026-10-10", 1791600000000, "pass"))
				}
				b["reviews"] = rs
			},
		} {
			b := emptyBatch(newID())
			mutate(b)
			res := call(t, h, "POST", "/v1/sync", tok, b)
			if res.status != http.StatusBadRequest {
				t.Errorf("%s: got %d %s", name, res.status, res.raw)
			}
		}
		for _, tb := range learnerTables {
			if n := countRows(t, tb, learner); n != 0 {
				t.Errorf("rejected batches wrote %d %s rows", n, tb)
			}
		}

		big := []byte(`{"install_id":"` + newID() + `","pad":"` + strings.Repeat("x", 1<<20) + `"}`)
		res := call(t, h, "POST", "/v1/sync", tok, big)
		if res.status != http.StatusRequestEntityTooLarge || res.errorCode() != "too_large" {
			t.Errorf("1 MiB body: got %d %s", res.status, res.raw)
		}
	})
}

// 004 SC-004, FR-002, FR-012: two installs of one learner get one streak of record, from
// daily sessions, install-only records and nothing-due days together.
func TestSyncStreak(t *testing.T) {
	h, f, s := newTestAPIConfig(t, config.Config{})
	s.now = func() time.Time { return time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC) }
	learner, a, b := newID(), newID(), newID()
	tokA := signUp(t, h, f, learner, a)
	tokB := signUp(t, h, f, learner, b)
	base := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC).UnixMilli()
	session := func(day string, offset int, done bool, cards []string) map[string]any {
		at := base + int64(offset)*dayMs
		var doneAt any
		if done {
			doneAt = at + 60_000
		}
		return map[string]any{"id": newID(), "local_day": day, "card_ids": cards, "created_at": at, "done_at": doneAt, "time_zone": "UTC"}
	}
	withSessions := func(install string, sessions ...map[string]any) map[string]any {
		batch := emptyBatch(install)
		list := []any{}
		for _, x := range sessions {
			list = append(list, x)
		}
		batch["sessions"] = list
		return batch
	}
	want := map[string]any{"days": float64(5), "freezes": float64(1), "longest": float64(5), "last_done_day": "2026-12-06", "extended_today": true, "restarts": float64(0)}

	mustSync(t, h, tokA, withSessions(a, session("2026-12-01", 0, true, []string{"c1"}), session("2026-12-02", 1, true, []string{"c2"})))
	if res := postInstall(t, h, map[string]any{
		"install_id": b, "days": []any{dayRec("2026-12-03", base+2*dayMs, "UTC")}, "signals": []any{},
	}); res.status != http.StatusOK {
		t.Fatalf("install B: %d %s", res.status, res.raw)
	}
	mustSync(t, h, tokB, withSessions(b, session("2026-12-04", 3, true, []string{"c4"})))
	if res := postInstall(t, h, map[string]any{"install_id": a, "days": []any{}, "signals": []any{}, "empty_days": []any{"2026-12-05"}}); res.status != http.StatusOK {
		t.Fatalf("install A: %d %s", res.status, res.raw)
	}

	resB := call(t, h, "POST", "/v1/sync", tokB, withSessions(b, session("2026-12-06", 5, true, []string{"c6"})))
	resA := call(t, h, "POST", "/v1/sync", tokA, withSessions(a, session("2026-12-06", 5, false, []string{"c7"})))
	for name, res := range map[string]response{"B": resB, "A": resA} {
		if res.status != http.StatusOK {
			t.Fatalf("%s: %d %s", name, res.status, res.raw)
		}
		if got := res.body["streak"]; !reflect.DeepEqual(got, want) {
			t.Errorf("%s streak = %v, want %v", name, got, want)
		}
		if got := res.body["reminder"]; !reflect.DeepEqual(got, map[string]any{"on": true, "minute": float64(1140)}) {
			t.Errorf("%s reminder = %v", name, got)
		}
	}

	me := call(t, h, "PUT", "/v1/me", tokA, map[string]string{"install_id": a})
	summary, _ := me.body["summary"].(map[string]any)
	if got := summary["streak"]; !reflect.DeepEqual(got, want) {
		t.Errorf("PUT /v1/me streak = %v, want %v", got, want)
	}

	t.Run("a reminder change is stored and answered", func(t *testing.T) {
		batch := emptyBatch(a)
		batch["reminder"] = map[string]any{"on": false, "minute": 450}
		res := call(t, h, "POST", "/v1/sync", tokA, batch)
		if res.status != http.StatusOK {
			t.Fatalf("%d %s", res.status, res.raw)
		}
		if got := res.body["reminder"]; !reflect.DeepEqual(got, map[string]any{"on": false, "minute": float64(450)}) {
			t.Errorf("reminder = %v", got)
		}
		me := call(t, h, "PUT", "/v1/me", tokB, map[string]string{"install_id": b})
		summary, _ := me.body["summary"].(map[string]any)
		if got := summary["reminder"]; !reflect.DeepEqual(got, map[string]any{"on": false, "minute": float64(450)}) {
			t.Errorf("PUT /v1/me reminder = %v", got)
		}
	})

	t.Run("a minute outside 0..1439 is rejected", func(t *testing.T) {
		batch := emptyBatch(a)
		batch["reminder"] = map[string]any{"on": true, "minute": 1440}
		if res := call(t, h, "POST", "/v1/sync", tokA, batch); res.status != http.StatusBadRequest {
			t.Errorf("got %d", res.status)
		}
	})
}
