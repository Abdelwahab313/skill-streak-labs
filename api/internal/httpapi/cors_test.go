package httpapi

import (
	"net/http"
	"skillstreak/api/internal/config"
	"slices"
	"testing"
)

// 012 contracts/content-api.md "CORS": with WEB_ORIGIN set, every /v1/* route answers
// preflights and carries the headers for that origin only.
func TestCORS(t *testing.T) {
	const origin = "http://localhost:5173"
	h, _, _ := newTestAPIConfig(t, config.Config{WebOrigin: origin})
	preflight := func(h http.Handler, o, path string) response {
		return call(t, h, "OPTIONS", path, "", nil, withHeader("Origin", o), withHeader("Access-Control-Request-Method", "GET"))
	}
	corsHeaders := func(res response) []string {
		var out []string
		for k := range res.header {
			if len(k) > 15 && k[:15] == "Access-Control-" {
				out = append(out, k)
			}
		}
		return out
	}

	t.Run("preflight from WEB_ORIGIN", func(t *testing.T) {
		for _, path := range []string{"/v1/content/manifest", "/v1/sync", "/v1/me"} {
			res := preflight(h, origin, path)
			if res.status != http.StatusNoContent {
				t.Errorf("%s: got %d %s, want 204", path, res.status, res.raw)
			}
			want := map[string]string{
				"Access-Control-Allow-Origin":   origin,
				"Access-Control-Allow-Methods":  "GET, POST, PUT, DELETE, OPTIONS",
				"Access-Control-Allow-Headers":  "Authorization, Content-Type, X-App-Version, X-Platform, If-None-Match",
				"Access-Control-Expose-Headers": "ETag",
				"Access-Control-Max-Age":        "86400",
			}
			for k, v := range want {
				if got := res.header.Get(k); got != v {
					t.Errorf("%s: %s = %q, want %q", path, k, got, v)
				}
			}
			if !slices.Contains(res.header.Values("Vary"), "Origin") {
				t.Errorf("%s: Vary %v lacks Origin", path, res.header.Values("Vary"))
			}
		}
	})

	t.Run("a request from WEB_ORIGIN carries the exact origin", func(t *testing.T) {
		res := call(t, h, "GET", "/v1/me/export", "", nil, withHeader("Origin", origin))
		if res.status != http.StatusUnauthorized {
			t.Fatalf("got %d, want the route's own 401", res.status)
		}
		if got := res.header.Get("Access-Control-Allow-Origin"); got != origin {
			t.Errorf("Access-Control-Allow-Origin = %q, want %q", got, origin)
		}
		if res.header.Get("Access-Control-Expose-Headers") != "ETag" {
			t.Errorf("Access-Control-Expose-Headers = %q", res.header.Get("Access-Control-Expose-Headers"))
		}
	})

	t.Run("another origin gets no CORS headers", func(t *testing.T) {
		for _, o := range []string{"https://evil.example", "http://localhost:5174", ""} {
			res := call(t, h, "GET", "/v1/me/export", "", nil, withHeader("Origin", o))
			if hs := corsHeaders(res); len(hs) != 0 {
				t.Errorf("origin %q: GET carries %v", o, hs)
			}
			res = preflight(h, o, "/v1/content/manifest")
			if res.status == http.StatusNoContent || len(corsHeaders(res)) != 0 {
				t.Errorf("origin %q: preflight got %d %v", o, res.status, corsHeaders(res))
			}
		}
		res := call(t, h, "GET", "/healthz", "", nil, withHeader("Origin", origin))
		if hs := corsHeaders(res); len(hs) != 0 {
			t.Errorf("/healthz carries %v", hs)
		}
	})

	t.Run("WEB_ORIGIN unset means no CORS at all", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		res := call(t, h, "GET", "/v1/me/export", "", nil, withHeader("Origin", origin))
		if hs := corsHeaders(res); len(hs) != 0 {
			t.Errorf("GET carries %v", hs)
		}
		res = preflight(h, origin, "/v1/content/manifest")
		if res.status == http.StatusNoContent || len(corsHeaders(res)) != 0 {
			t.Errorf("preflight got %d %v", res.status, corsHeaders(res))
		}
	})
}
