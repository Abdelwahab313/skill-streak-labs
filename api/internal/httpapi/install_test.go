package httpapi

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"skillstreak/api/db/sqlc"
	"skillstreak/api/internal/config"
	"skillstreak/api/internal/testutil"
)

const dayMs = int64(86_400_000)

func dayRec(day string, doneAt int64, zone any) map[string]any {
	return map[string]any{"local_day": day, "done_at": doneAt, "time_zone": zone}
}

func installBody(install string, days []any, signals []any) map[string]any {
	if days == nil {
		days = []any{}
	}
	if signals == nil {
		signals = []any{}
	}
	return map[string]any{"install_id": install, "days": days, "signals": signals}
}

func postInstall(t *testing.T, h http.Handler, body any, opts ...reqOpt) response {
	t.Helper()
	return call(t, h, "POST", "/v1/install/sync", "", body, opts...)
}

func countInstallRows(t *testing.T, table, install string) int {
	t.Helper()
	var n int
	if err := testutil.Pool.QueryRow(context.Background(),
		fmt.Sprintf("SELECT count(*) FROM %s WHERE install_id = $1", table), install).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func ptr(s string) *string { return &s }

func installPlatform(t *testing.T, install string) *string {
	t.Helper()
	var p *string
	if err := testutil.Pool.QueryRow(context.Background(), "SELECT platform FROM install WHERE id = $1", install).Scan(&p); err != nil {
		t.Fatal(err)
	}
	return p
}

func TestInstall(t *testing.T) {
	h, _ := newTestAPI(t, "")
	ctx := context.Background()
	base := int64(1_797_840_000_000) // 2026-12-21T00:00:00Z
	threeDays := []any{
		dayRec("2026-12-21", base+10*3_600_000, "Europe/Berlin"),
		dayRec("2026-12-22", base+dayMs+10*3_600_000, "Europe/Berlin"),
		dayRec("2026-12-23", base+2*dayMs+10*3_600_000, "Europe/Berlin"),
	}

	t.Run("SC-003 same batch three times plus a re-send leaves one row per day", func(t *testing.T) {
		install := newID()
		for i := range 4 { // 3 sends, the first one re-sent as a dropped confirmation
			if res := postInstall(t, h, installBody(install, threeDays, nil)); res.status != http.StatusOK {
				t.Fatalf("send %d: %d %s", i, res.status, res.raw)
			}
		}
		if n := countInstallRows(t, "install_day_done", install); n != 3 {
			t.Errorf("install_day_done has %d rows, want 3", n)
		}
		// A changed done_at on a re-send is ignored: the first write wins.
		changed := []any{dayRec("2026-12-21", base+20*3_600_000, "Europe/Berlin")}
		if res := postInstall(t, h, installBody(install, changed, nil)); res.status != http.StatusOK {
			t.Fatalf("re-send: %d %s", res.status, res.raw)
		}
		var doneAt int64
		testutil.Pool.QueryRow(ctx, "SELECT (extract(epoch from done_at) * 1000)::bigint FROM install_day_done WHERE install_id = $1 AND local_day = '2026-12-21'", install).Scan(&doneAt)
		if doneAt != base+10*3_600_000 {
			t.Errorf("done_at changed to %d", doneAt)
		}
	})

	t.Run("null time zone is stored, empty is rejected", func(t *testing.T) {
		install := newID()
		if res := postInstall(t, h, installBody(install, []any{dayRec("2026-09-20", base, nil)}, nil)); res.status != http.StatusOK {
			t.Fatalf("null zone: %d %s", res.status, res.raw)
		}
		var zone *string
		testutil.Pool.QueryRow(ctx, "SELECT time_zone FROM install_day_done WHERE install_id = $1", install).Scan(&zone)
		if zone != nil {
			t.Errorf("zone stored as %q, want NULL", *zone)
		}
		if res := postInstall(t, h, installBody(install, []any{dayRec("2026-09-21", base, "")}, nil)); res.status != http.StatusBadRequest || res.errorCode() != "bad_request" {
			t.Errorf("empty zone: %d %s", res.status, res.raw)
		}
		if n := countInstallRows(t, "install_day_done", install); n != 1 {
			t.Errorf("rows after rejected batch: %d, want 1", n)
		}
	})

	t.Run("FR-002 any invalid item rejects the whole batch and stores nothing", func(t *testing.T) {
		good := dayRec("2026-12-21", base, "Europe/Berlin")
		sig := func(kind string, extra map[string]any) map[string]any {
			m := map[string]any{"id": newID(), "kind": kind, "at": base}
			for k, v := range extra {
				m[k] = v
			}
			return m
		}
		many := make([]any, 501)
		for i := range many {
			many[i] = dayRec(fmt.Sprintf("2026-%02d-%02d", 1+i/28, 1+i%28), base, "UTC")
		}
		cases := map[string]map[string]any{
			"bad install id":         installBody("nope", []any{good}, nil),
			"bad local_day":          installBody(newID(), []any{dayRec("2026-13-40", base, "UTC")}, nil),
			"done_at zero":           installBody(newID(), []any{dayRec("2026-12-21", 0, "UTC")}, nil),
			"repeated local_day":     installBody(newID(), []any{good, dayRec("2026-12-21", base+1, "UTC")}, nil),
			"bad signal id":          installBody(newID(), []any{good}, []any{map[string]any{"id": "x", "kind": "fake_door_tap", "door": "pro", "at": base}}),
			"unknown kind":           installBody(newID(), []any{good}, []any{sig("upsell", map[string]any{"door": "pro"})}),
			"tap without door":       installBody(newID(), []any{good}, []any{sig("fake_door_tap", nil)}),
			"tap with bad door":      installBody(newID(), []any{good}, []any{sig("fake_door_tap", map[string]any{"door": "gold"})}),
			"work_domain with door":  installBody(newID(), []any{good}, []any{sig("work_domain", map[string]any{"door": "pro", "domain": "acme.example"})}),
			"invite without email":   installBody(newID(), []any{good}, []any{sig("fake_door_invite", map[string]any{"door": "pro"})}),
			"invite email without @": installBody(newID(), []any{good}, []any{sig("fake_door_invite", map[string]any{"door": "pro", "email": "nope"})}),
			"domain with @":          installBody(newID(), []any{good}, []any{sig("work_domain", map[string]any{"domain": "a@b"})}),
			"work_domain no domain":  installBody(newID(), []any{good}, []any{sig("work_domain", nil)}),
			"signal at zero":         installBody(newID(), []any{good}, []any{map[string]any{"id": newID(), "kind": "fake_door_tap", "door": "pro", "at": 0}}),
			"501 days":               installBody(newID(), many, nil),
			"not json":               nil,
		}
		for name, body := range cases {
			var res response
			if body == nil {
				res = postInstall(t, h, []byte("{"))
			} else {
				res = postInstall(t, h, body)
			}
			if res.status != http.StatusBadRequest || res.errorCode() != "bad_request" {
				t.Errorf("%s: got %d %s, want 400 bad_request", name, res.status, res.raw)
			}
			if body != nil {
				if id, ok := body["install_id"].(string); ok && id != "nope" {
					if n := countInstallRows(t, "install_day_done", id) + countInstallRows(t, "payer_signal", id); n != 0 {
						t.Errorf("%s: %d rows stored", name, n)
					}
					var exists bool
					testutil.Pool.QueryRow(ctx, "SELECT EXISTS (SELECT 1 FROM install WHERE id = $1)", id).Scan(&exists)
					if exists {
						t.Errorf("%s: install row created", name)
					}
				}
			}
		}
	})

	t.Run("FR-021 payer signals stored lower-cased, re-send of the same id is a no-op", func(t *testing.T) {
		install := newID()
		tapID, invID, domID := newID(), newID(), newID()
		signals := []any{
			map[string]any{"id": tapID, "kind": "fake_door_tap", "door": "pro", "at": base},
			map[string]any{"id": invID, "kind": "fake_door_invite", "door": "team", "email": "Ada@Example.COM", "at": base + 1},
			map[string]any{"id": domID, "kind": "work_domain", "domain": "Acme.Example", "at": base + 2},
		}
		for range 2 {
			if res := postInstall(t, h, installBody(install, nil, signals)); res.status != http.StatusOK {
				t.Fatalf("signals: %d %s", res.status, res.raw)
			}
		}
		if n := countInstallRows(t, "payer_signal", install); n != 3 {
			t.Errorf("payer_signal has %d rows, want 3", n)
		}
		var email, domain string
		testutil.Pool.QueryRow(ctx, "SELECT email FROM payer_signal WHERE id = $1", invID).Scan(&email)
		testutil.Pool.QueryRow(ctx, "SELECT domain FROM payer_signal WHERE id = $1", domID).Scan(&domain)
		if email != "ada@example.com" || domain != "acme.example" {
			t.Errorf("stored %q %q, want lower-cased", email, domain)
		}
		// Same id, different content: no effect.
		changed := []any{map[string]any{"id": tapID, "kind": "fake_door_tap", "door": "team", "at": base}}
		postInstall(t, h, installBody(install, nil, changed))
		var door string
		testutil.Pool.QueryRow(ctx, "SELECT door FROM payer_signal WHERE id = $1", tapID).Scan(&door)
		if door != "pro" {
			t.Errorf("door changed to %q", door)
		}
	})

	t.Run("creates the install row and never touches an existing link", func(t *testing.T) {
		h, f := newTestAPI(t, "")
		fresh := newID()
		if res := postInstall(t, h, installBody(fresh, threeDays[:1], nil)); res.status != http.StatusOK {
			t.Fatalf("fresh: %d %s", res.status, res.raw)
		}
		var exists bool
		testutil.Pool.QueryRow(ctx, "SELECT EXISTS (SELECT 1 FROM install WHERE id = $1 AND learner_id IS NULL)", fresh).Scan(&exists)
		if !exists {
			t.Error("install row missing or linked")
		}

		learner, linked := newID(), newID()
		signUp(t, h, f, learner, linked)
		if res := postInstall(t, h, installBody(linked, threeDays[:1], nil)); res.status != http.StatusOK {
			t.Fatalf("linked: %d %s", res.status, res.raw)
		}
		var owner *string
		testutil.Pool.QueryRow(ctx, "SELECT learner_id::text FROM install WHERE id = $1", linked).Scan(&owner)
		if owner == nil || *owner != learner {
			t.Errorf("link changed to %v", owner)
		}
	})

	// 012 FR-020: install.platform is set at first sight and never moves.
	t.Run("platform stored at first sight", func(t *testing.T) {
		web, ios, odd := newID(), newID(), newID()
		for _, c := range []struct{ install, platform string }{{web, "web"}, {ios, "ios"}, {ios, "web"}, {odd, "tv"}} {
			if res := postInstall(t, h, installBody(c.install, threeDays[:1], nil), withPlatform(c.platform)); res.status != http.StatusOK {
				t.Fatalf("%s as %s: %d %s", c.install, c.platform, res.status, res.raw)
			}
		}
		for install, want := range map[string]*string{web: ptr("web"), ios: ptr("ios"), odd: nil} {
			if got := installPlatform(t, install); (got == nil) != (want == nil) || (got != nil && *got != *want) {
				t.Errorf("%s: platform %v, want %v", install, testutil.Deref(got), testutil.Deref(want))
			}
		}
	})

	t.Run("426 for an old app, nothing stored", func(t *testing.T) {
		h, _ := newTestAPI(t, "2.0.0")
		install := newID()
		res := postInstall(t, h, installBody(install, threeDays, nil), withVersion("1.9.9"))
		if res.status != http.StatusUpgradeRequired || res.errorCode() != "app_too_old" {
			t.Errorf("got %d %s", res.status, res.raw)
		}
		if n := countInstallRows(t, "install_day_done", install); n != 0 {
			t.Errorf("%d rows stored", n)
		}
	})

	t.Run("an Authorization header is ignored", func(t *testing.T) {
		install := newID()
		res := postInstall(t, h, installBody(install, threeDays[:1], nil), func(r *http.Request) {
			r.Header.Set("Authorization", "Bearer not-a-token")
		})
		if res.status != http.StatusOK {
			t.Errorf("got %d %s", res.status, res.raw)
		}
	})

	t.Run("a body over 1 MiB gets 413", func(t *testing.T) {
		body := []byte(`{"install_id":"` + newID() + `","days":[],"signals":[],"pad":"` + strings.Repeat("x", maxSyncBody) + `"}`)
		if res := postInstall(t, h, body); res.status != http.StatusRequestEntityTooLarge || res.errorCode() != "too_large" {
			t.Errorf("got %d %s", res.status, res.raw)
		}
	})
}

// SC-004 server half: days 0-3 done unsigned, then sign-in uploads the same days as
// daily_session rows. The learner key holds exactly 4 distinct days.
func TestSignInAfterUnsignedDays(t *testing.T) {
	h, f := newTestAPI(t, "")
	ctx := context.Background()
	install, learner := newID(), newID()
	base := int64(1_797_840_000_000)
	var days []any
	var sessions []any
	for i := range 4 {
		day := fmt.Sprintf("2026-12-%02d", 21+i)
		doneAt := base + int64(i)*dayMs + 10*3_600_000
		days = append(days, dayRec(day, doneAt, "Europe/Berlin"))
		sessions = append(sessions, map[string]any{
			"id": newID(), "local_day": day, "card_ids": []string{"go-a"}, "created_at": doneAt - 60_000,
			"done_at": doneAt, "time_zone": "Europe/Berlin",
		})
	}
	if res := postInstall(t, h, installBody(install, days, nil)); res.status != http.StatusOK {
		t.Fatalf("install sync: %d %s", res.status, res.raw)
	}
	tok := signUp(t, h, f, learner, install)
	b := emptyBatch(install)
	b["sessions"] = sessions
	mustSync(t, h, tok, b)

	// Sign-in copied nothing: the install-only rows are still 4 and still keyed by the install.
	if n := countInstallRows(t, "install_day_done", install); n != 4 {
		t.Errorf("install_day_done has %d rows, want 4", n)
	}
	rows, err := sqlc.New(testutil.Pool).ServerDoneRows(ctx)
	if err != nil {
		t.Fatal(err)
	}
	distinct := map[string]bool{}
	total := 0
	for _, r := range rows {
		if uuidString(r.Key) == learner {
			distinct[dayString(r.LocalDay)] = true
			total++
		}
	}
	if len(distinct) != 4 || total != 8 {
		t.Errorf("learner key has %d distinct days over %d rows, want 4 over 8", len(distinct), total)
	}
}

// 004 FR-012: nothing-due days and the push registration ride on the install route.
func TestInstallStreakPush(t *testing.T) {
	h, _ := newTestAPI(t, "")
	ctx := context.Background()
	push := func(token, platform, zone string) map[string]any {
		return map[string]any{"token": token, "platform": platform, "time_zone": zone}
	}
	with := func(install string, extra map[string]any) map[string]any {
		b := installBody(install, nil, nil)
		for k, v := range extra {
			b[k] = v
		}
		return b
	}

	t.Run("empty_days are stored once, a re-send is a no-op, and they never reach install_day_done", func(t *testing.T) {
		install := newID()
		body := with(install, map[string]any{"empty_days": []any{"2026-12-22", "2026-12-25"}})
		for range 2 {
			if res := postInstall(t, h, body); res.status != http.StatusOK {
				t.Fatalf("%d %s", res.status, res.raw)
			}
		}
		if n := countInstallRows(t, "install_day_empty", install); n != 2 {
			t.Errorf("install_day_empty rows = %d, want 2", n)
		}
		if n := countInstallRows(t, "install_day_done", install); n != 0 {
			t.Errorf("install_day_done rows = %d, want 0", n)
		}
	})

	t.Run("push upserts one token per install; a new token re-enables a disabled one", func(t *testing.T) {
		install := newID()
		if res := postInstall(t, h, with(install, map[string]any{"push": push("ExponentPushToken[a]", "android", "Europe/Berlin")})); res.status != http.StatusOK {
			t.Fatalf("%d %s", res.status, res.raw)
		}
		if _, err := testutil.Pool.Exec(ctx, "UPDATE push_token SET disabled_at = now() WHERE install_id = $1", install); err != nil {
			t.Fatal(err)
		}
		if res := postInstall(t, h, with(install, map[string]any{"push": push("ExponentPushToken[b]", "android", "Asia/Tokyo")})); res.status != http.StatusOK {
			t.Fatalf("%d %s", res.status, res.raw)
		}
		var token, zone string
		var disabled *string
		if err := testutil.Pool.QueryRow(ctx, "SELECT token, time_zone, disabled_at::text FROM push_token WHERE install_id = $1", install).Scan(&token, &zone, &disabled); err != nil {
			t.Fatal(err)
		}
		if token != "ExponentPushToken[b]" || zone != "Asia/Tokyo" || disabled != nil {
			t.Errorf("got %s %s %v", token, zone, disabled)
		}
		if n := countInstallRows(t, "push_token", install); n != 1 {
			t.Errorf("push_token rows = %d", n)
		}
	})

	long := strings.Repeat("x", 513)
	tooMany := make([]any, maxSyncItems+1)
	for i := range tooMany {
		tooMany[i] = fmt.Sprintf("2026-%02d-%02d", 1+i/28%12, 1+i%28)
	}
	for name, extra := range map[string]map[string]any{
		"bad date":       {"empty_days": []any{"2026-13-01"}},
		"repeated date":  {"empty_days": []any{"2026-12-22", "2026-12-22"}},
		"too many":       {"empty_days": tooMany},
		"empty token":    {"push": push("", "android", "Europe/Berlin")},
		"token too long": {"push": push(long, "android", "Europe/Berlin")},
		"web platform":   {"push": push("t", "web", "Europe/Berlin")},
		"empty zone":     {"push": push("t", "ios", "")},
	} {
		t.Run("rejects "+name, func(t *testing.T) {
			install := newID()
			if res := postInstall(t, h, with(install, extra)); res.status != http.StatusBadRequest || res.errorCode() != "bad_request" {
				t.Errorf("got %d %s", res.status, res.raw)
			}
			if n := countInstallRows(t, "install_day_empty", install) + countInstallRows(t, "push_token", install); n != 0 {
				t.Errorf("stored %d rows", n)
			}
		})
	}
}

// 012 SC-014: a learner who uses only the web sends nothing-due days on the install route with
// X-Platform: web, and the streak of record carries over them without using a freeze.
func TestWebEmptyDaysKeepFreezes(t *testing.T) {
	h, f, s := newTestAPIConfig(t, config.Config{})
	s.now = func() time.Time { return time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC) }
	base := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC).UnixMilli()
	streakAfter := func(emptyDays []any) map[string]any {
		t.Helper()
		learner, install := newID(), newID()
		body := map[string]any{
			"install_id": install, "signals": []any{},
			"days": []any{dayRec("2026-12-01", base, "UTC"), dayRec("2026-12-03", base+2*dayMs, "UTC")},
		}
		if emptyDays != nil {
			body["empty_days"] = emptyDays
		}
		if res := postInstall(t, h, body, withPlatform("web")); res.status != http.StatusOK {
			t.Fatalf("install sync: %d %s", res.status, res.raw)
		}
		if p := installPlatform(t, install); p == nil || *p != "web" {
			t.Fatalf("install platform = %v, want web", p)
		}
		tok := signUp(t, h, f, learner, install)
		me := call(t, h, "PUT", "/v1/me", tok, map[string]string{"install_id": install}, withPlatform("web"))
		summary, _ := me.body["summary"].(map[string]any)
		st, _ := summary["streak"].(map[string]any)
		return st
	}

	withEmpty := streakAfter([]any{"2026-12-02"})
	if withEmpty["days"] != float64(2) || withEmpty["freezes"] != float64(1) || withEmpty["restarts"] != float64(0) {
		t.Errorf("with the empty day: %v, want days 2, freezes 1, restarts 0", withEmpty)
	}
	missed := streakAfter(nil)
	if missed["freezes"] != float64(0) {
		t.Errorf("without it the missed day should use the freeze: %v", missed)
	}
}
