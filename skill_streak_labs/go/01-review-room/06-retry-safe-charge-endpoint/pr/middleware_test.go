package idempotency

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func chargeHandler(calls *int) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		*calls++
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusCreated)
		fmt.Fprintf(w, `{"charge_id":"ch_%d","status":"succeeded"}`, *calls)
	})
}

func post(h http.Handler, key string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/v1/charges", strings.NewReader(`{"amount":1999,"currency":"usd"}`))
	if key != "" {
		req.Header.Set(Header, key)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestRetryWithSameKey_ReplaysFirstResponse(t *testing.T) {
	calls := 0
	h := Middleware(NewMemoryStore())(chargeHandler(&calls))

	first := post(h, "key-abc")
	second := post(h, "key-abc")

	if calls != 1 {
		t.Fatalf("handler calls = %d, want 1", calls)
	}
	if first.Body.String() != second.Body.String() {
		t.Fatalf("replay body %q != original %q", second.Body.String(), first.Body.String())
	}
	if second.Header().Get("Idempotent-Replayed") != "true" {
		t.Fatal("missing replay header")
	}
}

func TestNoKey_PassesThrough(t *testing.T) {
	calls := 0
	h := Middleware(NewMemoryStore())(chargeHandler(&calls))
	post(h, "")
	post(h, "")
	if calls != 2 {
		t.Fatalf("handler calls = %d, want 2", calls)
	}
}
