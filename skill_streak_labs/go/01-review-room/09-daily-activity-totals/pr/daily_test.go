package metrics

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestDaily_Aggregates(t *testing.T) {
	now := time.Date(2026, 10, 14, 15, 0, 0, 0, time.UTC)
	store := &MemStore{Events: []Event{
		{ID: 1, UserID: 5, Type: "session_start", CreatedAt: now.Add(-3 * time.Hour)},
		{ID: 2, UserID: 5, Type: "page_view", CreatedAt: now.Add(-3 * time.Hour)},
		{ID: 3, UserID: 5, Type: "page_view", CreatedAt: now.Add(-2 * time.Hour)},
		{ID: 4, UserID: 5, Type: "page_view", CreatedAt: now.Add(-30 * time.Hour)},
		{ID: 5, UserID: 6, Type: "page_view", CreatedAt: now.Add(-1 * time.Hour)},
	}}
	mux := http.NewServeMux()
	mux.Handle("GET /metrics/users/{id}/daily", &Handler{Store: store, Now: func() time.Time { return now }})

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/metrics/users/5/daily", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}

	var got DailySummary
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if got.Sessions != 1 || got.TotalEvents != 3 || got.EventsByType["page_view"] != 2 || len(got.Recent) != 3 {
		t.Fatalf("summary = %+v", got)
	}
}
