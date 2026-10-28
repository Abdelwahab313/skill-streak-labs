package catalog

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
)

type countingRepo struct{ calls int }

func (r *countingRepo) ListByCategory(_ context.Context, id string, page int, sort, currency string) ([]Product, error) {
	r.calls++
	return []Product{{ID: "p1", Name: "Desk lamp", PriceCents: 2999, Currency: "EUR", InStock: true}}, nil
}

func newMux(h *Handler) *http.ServeMux {
	mux := http.NewServeMux()
	mux.Handle("GET /categories/{id}/products", h)
	return mux
}

func TestListing_SecondRequestServedFromCache(t *testing.T) {
	repo := &countingRepo{}
	h := &Handler{Cache: NewMemCache(), Repo: repo, Log: slog.New(slog.NewTextHandler(io.Discard, nil))}
	mux := newMux(h)

	for range 2 {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/categories/lighting/products", nil))
		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d", rec.Code)
		}
	}
	if repo.calls != 1 {
		t.Fatalf("repo calls = %d, want 1", repo.calls)
	}
}
