package metrics

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"time"
)

type Event struct {
	ID        int64           `json:"id"`
	UserID    int64           `json:"user_id"`
	Type      string          `json:"type"`
	IP        string          `json:"ip"`
	UserAgent string          `json:"user_agent"`
	Payload   json.RawMessage `json:"payload"`
	CreatedAt time.Time       `json:"created_at"`
}

type Store interface {
	CountSessions(ctx context.Context, userID int64, from, to time.Time) (int, error)
	CountByType(ctx context.Context, userID int64, from, to time.Time) (map[string]int, error)
	RecentEvents(ctx context.Context, userID int64, from, to time.Time, limit int) ([]Event, error)
}

type DailySummary struct {
	UserID       int64          `json:"user_id"`
	From         time.Time      `json:"from"`
	To           time.Time      `json:"to"`
	Sessions     int            `json:"sessions"`
	TotalEvents  int            `json:"total_events"`
	EventsByType map[string]int `json:"events_by_type"`
	Recent       []Event        `json:"recent"`
}

type Handler struct {
	Store Store
	Now   func() time.Time
}

// ServeHTTP handles GET /metrics/users/{id}/daily for the customer dashboard.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	userID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "bad user id", http.StatusBadRequest)
		return
	}

	ctx := context.Background()
	to := h.Now().UTC()
	from := to.Add(-24 * time.Hour)

	sessions, err := h.Store.CountSessions(ctx, userID, from, to)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	byType, err := h.Store.CountByType(ctx, userID, from, to)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	recent, err := h.Store.RecentEvents(ctx, userID, from, to, 50)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	total := 0
	for _, n := range byType {
		total += n
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(DailySummary{
		UserID: userID, From: from, To: to,
		Sessions: sessions, TotalEvents: total, EventsByType: byType, Recent: recent,
	})
}
