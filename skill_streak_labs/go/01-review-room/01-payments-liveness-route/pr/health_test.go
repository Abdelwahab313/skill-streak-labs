package health

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

type okPinger struct{}

func (okPinger) Ping(context.Context) error { return nil }

type okPSP struct{}

func (okPSP) GetBalance(context.Context) (int64, error) { return 125_000, nil }

type staticTokens map[string]bool

func (s staticTokens) Verify(t string) bool { return s[t] }

func TestHealth_AllUp(t *testing.T) {
	c := &Checker{DB: okPinger{}, PSP: okPSP{}, Version: "1.42.0"}
	rec := httptest.NewRecorder()
	c.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	var body response
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if body.Status != "up" || len(body.Checks) != 2 {
		t.Fatalf("unexpected body: %+v", body)
	}
}

func TestRouter_HealthWithToken(t *testing.T) {
	c := &Checker{DB: okPinger{}, PSP: okPSP{}, Version: "1.42.0"}
	charges := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {})
	h := NewRouter(charges, c, RequireToken(staticTokens{"svc-token": true}))

	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	req.Header.Set("Authorization", "Bearer svc-token")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
}
