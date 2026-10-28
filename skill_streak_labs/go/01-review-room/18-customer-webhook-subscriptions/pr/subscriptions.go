package webhooks

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Subscription struct {
	ID        string    `json:"id"`
	AccountID int64     `json:"account_id"`
	URL       string    `json:"url"`
	Events    []string  `json:"events"`
	Secret    string    `json:"secret"`
	CreatedAt time.Time `json:"created_at"`
}

type Store interface {
	Create(ctx context.Context, s Subscription) error
	ListByAccount(ctx context.Context, accountID int64) ([]Subscription, error)
	Delete(ctx context.Context, id string) error
}

type accountKey struct{}

func WithAccount(ctx context.Context, id int64) context.Context {
	return context.WithValue(ctx, accountKey{}, id)
}

func accountFrom(ctx context.Context) int64 {
	id, _ := ctx.Value(accountKey{}).(int64)
	return id
}

type Handler struct {
	Store Store
	HTTP  *http.Client
}

func NewHandler(s Store) *Handler {
	return &Handler{Store: s, HTTP: http.DefaultClient}
}

type PingResult struct {
	StatusCode int    `json:"status_code"`
	Body       string `json:"body,omitempty"`
	Error      string `json:"error,omitempty"`
}

func validateURL(raw string) error {
	u, err := url.Parse(raw)
	if err != nil {
		return err
	}
	if !strings.HasPrefix(u.Scheme, "http") {
		return errors.New("url must be http(s)")
	}
	host := u.Hostname()
	if host == "" || host == "localhost" {
		return errors.New("invalid host")
	}
	return nil
}

// Create handles POST /v2/webhooks. It stores the subscription and immediately
// sends a test ping so the customer can see whether their endpoint works.
func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	var req struct {
		URL    string   `json:"url"`
		Events []string `json:"events"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if err := validateURL(req.URL); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	sub := Subscription{
		ID:        "whsub_" + randomHex(8),
		AccountID: accountFrom(r.Context()),
		URL:       req.URL,
		Events:    req.Events,
		Secret:    "whsec_" + randomHex(24),
		CreatedAt: time.Now().UTC(),
	}
	if err := h.Store.Create(r.Context(), sub); err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	ping := h.ping(sub)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]any{"subscription": sub, "ping": ping})
}

func (h *Handler) ping(sub Subscription) PingResult {
	payload, _ := json.Marshal(map[string]any{"type": "ping", "subscription_id": sub.ID, "sent_at": time.Now().UTC()})
	resp, err := h.HTTP.Post(sub.URL, "application/json", bytes.NewReader(payload))
	if err != nil {
		return PingResult{Error: err.Error()}
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	return PingResult{StatusCode: resp.StatusCode, Body: string(body)}
}

// List handles GET /v2/webhooks.
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	subs, err := h.Store.ListByAccount(r.Context(), accountFrom(r.Context()))
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(subs)
}

// Delete handles DELETE /v2/webhooks/{id}.
func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	if err := h.Store.Delete(r.Context(), r.PathValue("id")); err != nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func randomHex(n int) string {
	b := make([]byte, n)
	rand.Read(b)
	return hex.EncodeToString(b)
}
