package catalog

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"
)

var ErrMiss = errors.New("cache miss")

type Product struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	PriceCents int64  `json:"price_cents"`
	Currency   string `json:"currency"`
	InStock    bool   `json:"in_stock"`
	ImageURL   string `json:"image_url"`
}

type Cache interface {
	Get(ctx context.Context, key string) ([]byte, error)
	Set(ctx context.Context, key string, val []byte, ttl time.Duration) error
}

type Repo interface {
	ListByCategory(ctx context.Context, categoryID string, page int, sort, currency string) ([]Product, error)
}

type Handler struct {
	Cache Cache
	Repo  Repo
	Log   *slog.Logger
}

// ServeHTTP handles GET /categories/{id}/products?page=N&sort=price_asc|newest.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	categoryID := r.PathValue("id")
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	sort := r.URL.Query().Get("sort")
	currency := r.Header.Get("X-Currency")

	key := "category:" + categoryID

	cached, err := h.Cache.Get(ctx, key)
	if err == nil {
		writeJSON(w, cached)
		return
	}
	if !errors.Is(err, ErrMiss) {
		http.Error(w, "cache error", http.StatusInternalServerError)
		return
	}

	products, err := h.Repo.ListByCategory(ctx, categoryID, page, sort, currency)
	if err != nil {
		h.Log.Error("list products", "category", categoryID, "err", err)
		products = []Product{}
	}

	body, _ := json.Marshal(products)
	if err := h.Cache.Set(ctx, key, body, 0); err != nil {
		h.Log.Warn("cache set", "key", key, "err", err)
	}
	writeJSON(w, body)
}

func writeJSON(w http.ResponseWriter, body []byte) {
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(body)
}
