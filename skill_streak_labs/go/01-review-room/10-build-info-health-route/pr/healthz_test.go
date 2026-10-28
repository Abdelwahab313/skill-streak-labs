package ops

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestHealthz_ReturnsBuildAndUptime(t *testing.T) {
	h := NewHealthz(BuildInfo{Version: "1.8.3", Commit: "abc123"}, time.Unix(0, 0))
	h.since = func(time.Time) time.Duration { return 90*time.Second + 400*time.Millisecond }

	srv := NewInternalServer(":0", h)
	rec := httptest.NewRecorder()
	srv.Handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if got := rec.Header().Get("Cache-Control"); got != "no-store" {
		t.Fatalf("Cache-Control = %q", got)
	}
	var body healthzResponse
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if body.Status != "ok" || body.Version != "1.8.3" || body.Commit != "abc123" || body.UptimeSeconds != 90 {
		t.Fatalf("body = %+v", body)
	}
}

func TestHealthz_HeadSupported(t *testing.T) {
	srv := NewInternalServer(":0", NewHealthz(BuildInfo{Version: "1.8.3", Commit: "abc123"}, time.Now()))
	rec := httptest.NewRecorder()
	srv.Handler.ServeHTTP(rec, httptest.NewRequest(http.MethodHead, "/healthz", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("HEAD status = %d", rec.Code)
	}
}

func TestHealthz_WrongMethod(t *testing.T) {
	srv := NewInternalServer(":0", NewHealthz(CurrentBuild(), time.Now()))
	rec := httptest.NewRecorder()
	srv.Handler.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/healthz", nil))
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("POST status = %d, want 405", rec.Code)
	}
}

func TestCurrentBuild_NeverEmptyCommit(t *testing.T) {
	if CurrentBuild().Commit == "" {
		t.Fatal("commit must not be empty")
	}
}
