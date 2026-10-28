package profile

import (
	"context"
	"encoding/json"
	"net/http"
	"sort"
)

const recentOrdersLimit = 10

type ctxKey struct{}

func WithUserID(ctx context.Context, id int64) context.Context {
	return context.WithValue(ctx, ctxKey{}, id)
}

func userID(ctx context.Context) (int64, bool) {
	id, ok := ctx.Value(ctxKey{}).(int64)
	return id, ok
}

type RecentOrder struct {
	Order
	Items []RecentItem `json:"items"`
}

type RecentItem struct {
	LineItem
	Product Product `json:"product"`
}

type Handler struct {
	Orders    OrderRepo
	LineItems LineItemRepo
	Products  ProductRepo
}

// RecentOrders serves GET /me/recent-orders for the profile page card.
func (h *Handler) RecentOrders(w http.ResponseWriter, r *http.Request) {
	uid, ok := userID(r.Context())
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	ctx := r.Context()

	orders, err := h.Orders.ListByUser(ctx, uid)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	sort.Slice(orders, func(i, j int) bool { return orders[i].CreatedAt.After(orders[j].CreatedAt) })
	if len(orders) > recentOrdersLimit {
		orders = orders[:recentOrdersLimit]
	}

	resp := make([]RecentOrder, 0, len(orders))
	for _, o := range orders {
		items, err := h.LineItems.ListByOrder(ctx, o.ID)
		if err != nil {
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		ro := RecentOrder{Order: o}
		for _, li := range items {
			p, err := h.Products.Get(ctx, li.ProductID)
			if err != nil {
				http.Error(w, "internal error", http.StatusInternalServerError)
				return
			}
			ro.Items = append(ro.Items, RecentItem{LineItem: li, Product: p})
		}
		resp = append(resp, ro)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}
