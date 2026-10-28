package orders

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
)

type accountKey struct{}

func WithAccount(ctx context.Context, id int64) context.Context {
	return context.WithValue(ctx, accountKey{}, id)
}

func accountFrom(ctx context.Context) int64 {
	id, _ := ctx.Value(accountKey{}).(int64)
	return id
}

// OrderV2 is the public v2 representation. Field names cleaned up from v1.
type OrderV2 struct {
	OrderID       string  `json:"orderId"`
	Number        string  `json:"number"`
	Status        int16   `json:"status"`
	Amount        float64 `json:"amount"`
	CustomerEmail string  `json:"customer_email"`
	CreatedAt     string  `json:"created_at"`
	ShippedAt     *string `json:"shipped_at,omitempty"`
	Notes         *string `json:"notes"`
}

type Handler struct {
	Store Store
}

// ListV2 serves GET /v2/orders?page=N&per_page=M. Same semantics as v1.
func (h *Handler) ListV2(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	if page < 1 {
		page = 1
	}
	perPage, _ := strconv.Atoi(q.Get("per_page"))
	if perPage <= 0 {
		perPage = 25
	}

	rows, err := h.Store.ListOrders(r.Context(), accountFrom(r.Context()), (page-1)*perPage, perPage)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	out := make([]OrderV2, 0, len(rows))
	for _, o := range rows {
		v := OrderV2{
			OrderID:       strconv.FormatInt(o.ID, 10),
			Number:        o.Number,
			Status:        o.Status,
			Amount:        float64(o.AmountCents) / 100,
			CustomerEmail: o.CustomerEmail,
			CreatedAt:     o.CreatedAt.Local().Format("2006-01-02 15:04:05"),
		}
		if o.ShippedAt.Valid {
			s := o.ShippedAt.Time.Local().Format("2006-01-02 15:04:05")
			v.ShippedAt = &s
		}
		if o.Notes.Valid {
			v.Notes = &o.Notes.String
		}
		out = append(out, v)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(out)
}

// ListV1 is the existing v1 handler (unchanged), kept for reference.
func (h *Handler) ListV1(w http.ResponseWriter, r *http.Request) {
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	rows, err := h.Store.ListOrders(r.Context(), accountFrom(r.Context()), (page-1)*25, 25)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	json.NewEncoder(w).Encode(rows)
}
