package httpapi

import (
	"context"
	"net/http"
	"skillstreak/api/internal/config"
	"skillstreak/api/internal/testutil"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func TestAuth(t *testing.T) {
	h, f := newTestAPI(t, "1.0.0")
	learner := newID()

	hs256 := func() string {
		tok := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
			"sub": learner, "iss": f.URL + "/auth/v1", "aud": "authenticated",
			"exp": time.Now().Add(time.Hour).Unix(),
		})
		s, err := tok.SignedString([]byte("legacy-jwt-secret"))
		if err != nil {
			t.Fatal(err)
		}
		return s
	}()
	unknownKid := func() string {
		tok := jwt.NewWithClaims(jwt.SigningMethodES256, jwt.MapClaims{
			"sub": learner, "iss": f.URL + "/auth/v1", "aud": "authenticated",
			"exp": time.Now().Add(time.Hour).Unix(),
		})
		tok.Header["kid"] = "not-in-jwks"
		s, err := tok.SignedString(f.key)
		if err != nil {
			t.Fatal(err)
		}
		return s
	}()

	rejected := map[string]string{
		"no token":       "",
		"expired":        f.token(t, learner, func(c jwt.MapClaims) { c["exp"] = time.Now().Add(-time.Minute).Unix() }),
		"no expiry":      f.token(t, learner, func(c jwt.MapClaims) { delete(c, "exp") }),
		"wrong issuer":   f.token(t, learner, func(c jwt.MapClaims) { c["iss"] = "https://evil.example/auth/v1" }),
		"wrong audience": f.token(t, learner, func(c jwt.MapClaims) { c["aud"] = "anon" }),
		"hs256":          hs256,
		"unknown kid":    unknownKid,
		"garbage":        "not.a.jwt",
	}
	for name, tok := range rejected {
		t.Run(name, func(t *testing.T) {
			for _, route := range [][2]string{{"PUT", "/v1/me"}, {"GET", "/v1/me/export"}, {"POST", "/v1/sync"}, {"DELETE", "/v1/me"}} {
				res := call(t, h, route[0], route[1], tok, map[string]string{"install_id": newID()})
				if res.status != http.StatusUnauthorized || res.errorCode() != "unauthenticated" {
					t.Errorf("%s %s: got %d %s, want 401 unauthenticated", route[0], route[1], res.status, res.raw)
				}
			}
		})
	}

	t.Run("valid token without learner row", func(t *testing.T) {
		tok := f.token(t, newID(), nil)
		for _, route := range [][2]string{{"GET", "/v1/me/export"}, {"POST", "/v1/sync"}, {"DELETE", "/v1/me/data"}} {
			res := call(t, h, route[0], route[1], tok, map[string]string{"install_id": newID()})
			if res.status != http.StatusUnauthorized || res.errorCode() != "account_gone" {
				t.Errorf("%s %s: got %d %s, want 401 account_gone", route[0], route[1], res.status, res.raw)
			}
		}
	})

	t.Run("old app is refused before auth", func(t *testing.T) {
		for _, v := range []string{"0.9.9", "", "junk"} {
			res := call(t, h, "GET", "/v1/me/export", "", nil, withVersion(v))
			if res.status != http.StatusUpgradeRequired || res.errorCode() != "app_too_old" {
				t.Errorf("version %q: got %d %s, want 426 app_too_old", v, res.status, res.raw)
			}
		}
		res := call(t, h, "GET", "/v1/me/export", "", nil, withVersion("1.0.10"))
		if res.errorCode() != "unauthenticated" {
			t.Errorf("version 1.0.10: got %d %s, want to pass the version check", res.status, res.raw)
		}
	})

	// 012: X-Platform: web is checked against MIN_WEB_VERSION; everything else keeps MIN_APP_VERSION.
	t.Run("web version check", func(t *testing.T) {
		h, _, _ := newTestAPIConfig(t, config.Config{MinAppVersion: "1.0.0", MinWebVersion: "2.0.0"})
		for _, route := range [][2]string{{"GET", "/v1/me/export"}, {"POST", "/v1/install/sync"}} {
			res := call(t, h, route[0], route[1], "", nil, withPlatform("web"), withVersion("1.5.0"))
			if res.status != http.StatusUpgradeRequired || res.errorCode() != "app_too_old" {
				t.Errorf("web 1.5.0 %s: got %d %s, want 426 app_too_old", route[1], res.status, res.raw)
			}
		}
		if res := call(t, h, "GET", "/v1/me/export", "", nil, withPlatform("web"), withVersion("2.0.0")); res.status == http.StatusUpgradeRequired {
			t.Errorf("web 2.0.0: got 426")
		}
		if res := call(t, h, "GET", "/v1/me/export", "", nil, withPlatform("ios"), withVersion("1.5.0")); res.status == http.StatusUpgradeRequired {
			t.Errorf("ios 1.5.0 under MIN_APP_VERSION 1.0.0: got 426")
		}
	})

	t.Run("web is unchecked while MIN_WEB_VERSION is unset", func(t *testing.T) {
		h, _, _ := newTestAPIConfig(t, config.Config{MinAppVersion: "1.0.0"})
		if res := call(t, h, "GET", "/v1/me/export", "", nil, withPlatform("web"), withVersion("0.0.1")); res.status != http.StatusUnauthorized {
			t.Errorf("web 0.0.1: got %d %s, want to pass the version check", res.status, res.raw)
		}
		if res := call(t, h, "GET", "/v1/me/export", "", nil, withPlatform("android"), withVersion("0.0.1")); res.status != http.StatusUpgradeRequired {
			t.Errorf("android 0.0.1: got %d, want 426", res.status)
		}
	})

	t.Run("healthz needs no token", func(t *testing.T) {
		res := call(t, h, "GET", "/healthz", "", nil, withVersion(""))
		if res.status != http.StatusOK {
			t.Errorf("got %d", res.status)
		}
	})
}

// TestAuthIsolation needs the sync, export and delete handlers (T020-T022).
func TestAuthIsolation(t *testing.T) {
	h, f := newTestAPI(t, "")
	a, b := newID(), newID()
	tokA := signUp(t, h, f, a, newID())
	installB := newID()
	tokB := signUp(t, h, f, b, installB)

	reviewID := newID()
	batch := map[string]any{
		"install_id":    installB,
		"active_tracks": []any{map[string]any{"track": "go", "goal": "learn", "position": 0}},
		"reviews": []any{map[string]any{
			"id": reviewID, "card_id": "go-q1", "track": "go", "local_day": "2026-10-10",
			"answered_at": int64(1791600000000), "verdict": "fail", "overruled": false,
			"overruled_at": nil, "self_graded": false, "ms_taken": 1000, "bundle_version": "v1",
		}},
		"sessions":     []any{},
		"track_events": []any{},
	}
	if res := call(t, h, "POST", "/v1/sync", tokB, batch); res.status != http.StatusOK {
		t.Fatalf("B sync: %d %s", res.status, res.raw)
	}

	export := call(t, h, "GET", "/v1/me/export", tokA, nil)
	if export.status != http.StatusOK {
		t.Fatalf("A export: %d %s", export.status, export.raw)
	}
	if reviews, _ := export.body["reviews"].([]any); len(reviews) != 0 {
		t.Errorf("A's export holds %d reviews, want 0", len(reviews))
	}

	// A re-sends B's review id as an overruled pass; B's row must not change.
	over := map[string]any{
		"install_id":    newID(),
		"active_tracks": []any{},
		"reviews": []any{map[string]any{
			"id": reviewID, "card_id": "go-q1", "track": "go", "local_day": "2026-10-10",
			"answered_at": int64(1791600000000), "verdict": "pass", "overruled": true,
			"overruled_at": int64(1791600005000), "self_graded": false, "ms_taken": 1000, "bundle_version": "v1",
		}},
		"sessions":     []any{},
		"track_events": []any{},
	}
	call(t, h, "POST", "/v1/sync", tokA, over)
	var verdict, owner string
	if err := testutil.Pool.QueryRow(context.Background(),
		"SELECT verdict, learner_id::text FROM review WHERE id = $1", reviewID).Scan(&verdict, &owner); err != nil {
		t.Fatal(err)
	}
	if verdict != "fail" || owner != b {
		t.Errorf("B's review became %s owned by %s", verdict, owner)
	}

	tables := []string{"review", "daily_session", "track_event", "active_track", "timezone_change"}
	before := map[string]int{}
	for _, tb := range tables {
		before[tb] = countRows(t, tb, b)
	}
	if res := call(t, h, "DELETE", "/v1/me", tokA, nil); res.status != http.StatusNoContent {
		t.Fatalf("A delete: %d %s", res.status, res.raw)
	}
	if res := call(t, h, "DELETE", "/v1/me/data", tokA, nil); res.errorCode() != "account_gone" {
		t.Errorf("A delete-data after account delete: %d %s, want account_gone", res.status, res.raw)
	}
	for _, tb := range tables {
		if n := countRows(t, tb, b); n != before[tb] {
			t.Errorf("A's delete changed B's %s rows: %d -> %d", tb, before[tb], n)
		}
	}
	_ = tokB
	var exists bool
	testutil.Pool.QueryRow(context.Background(), "SELECT EXISTS (SELECT 1 FROM learner WHERE id = $1)", b).Scan(&exists)
	if !exists {
		t.Error("A's delete removed B's learner row")
	}
}
