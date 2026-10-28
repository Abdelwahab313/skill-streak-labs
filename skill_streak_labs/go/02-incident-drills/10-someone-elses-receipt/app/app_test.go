package app

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

var apiKeys = map[string]string{"sk_acme": "tn_acme", "sk_globex": "tn_globex"}

func newTestServer() (http.Handler, *ChargeAPI) {
	return NewServer(apiKeys, func() time.Time { return time.Date(2026, 10, 27, 12, 0, 0, 0, time.UTC) })
}

func post(h http.Handler, apiKey, idemKey, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/charges", strings.NewReader(body))
	req.Header.Set("X-Api-Key", apiKey)
	if idemKey != "" {
		req.Header.Set("Idempotency-Key", idemKey)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func decode(t *testing.T, rec *httptest.ResponseRecorder) Charge {
	t.Helper()
	var c Charge
	if err := json.Unmarshal(rec.Body.Bytes(), &c); err != nil {
		t.Fatalf("decode %q: %v", rec.Body, err)
	}
	return c
}

func TestCharge_RetryWithSameKeyReplays(t *testing.T) {
	h, api := newTestServer()
	body := `{"amount_cents":5000,"currency":"USD"}`
	first := post(h, "sk_acme", "4f1c-retry", body)
	second := post(h, "sk_acme", "4f1c-retry", body)

	if first.Code != 201 || second.Code != 201 {
		t.Fatalf("codes = %d, %d", first.Code, second.Code)
	}
	if first.Body.String() != second.Body.String() {
		t.Fatalf("replay body differs:\n%s\n%s", first.Body, second.Body)
	}
	if second.Header().Get("Idempotent-Replayed") != "true" {
		t.Fatal("missing replay marker")
	}
	if n := api.Count("tn_acme"); n != 1 {
		t.Fatalf("charges = %d, want 1", n)
	}
}

func TestCharge_NoKeyAlwaysCharges(t *testing.T) {
	h, api := newTestServer()
	post(h, "sk_acme", "", `{"amount_cents":100,"currency":"USD"}`)
	post(h, "sk_acme", "", `{"amount_cents":100,"currency":"USD"}`)
	if n := api.Count("tn_acme"); n != 2 {
		t.Fatalf("charges = %d, want 2", n)
	}
}

func TestCharge_TenantFromAPIKey(t *testing.T) {
	h, _ := newTestServer()
	c := decode(t, post(h, "sk_globex", "k-1", `{"amount_cents":700,"currency":"EUR"}`))
	if c.TenantID != "tn_globex" {
		t.Fatalf("tenant = %s", c.TenantID)
	}
}

func TestCharge_RejectsUnknownAPIKey(t *testing.T) {
	h, _ := newTestServer()
	if rec := post(h, "sk_nope", "k-1", `{"amount_cents":1,"currency":"USD"}`); rec.Code != 401 {
		t.Fatalf("status = %d, want 401", rec.Code)
	}
}
