package profile

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

type memOrders []Order

func (m memOrders) ListByUser(_ context.Context, uid int64) ([]Order, error) {
	var out []Order
	for _, o := range m {
		if o.UserID == uid {
			out = append(out, o)
		}
	}
	return out, nil
}

type memItems []LineItem

func (m memItems) ListByOrder(_ context.Context, oid int64) ([]LineItem, error) {
	var out []LineItem
	for _, li := range m {
		if li.OrderID == oid {
			out = append(out, li)
		}
	}
	return out, nil
}

type memProducts map[int64]Product

func (m memProducts) Get(_ context.Context, id int64) (Product, error) { return m[id], nil }

func TestRecentOrdersNewestFirstWithItems(t *testing.T) {
	base := time.Date(2026, 10, 1, 12, 0, 0, 0, time.UTC)
	var orders memOrders
	var items memItems
	for i := int64(1); i <= 12; i++ {
		orders = append(orders, Order{ID: i, UserID: 7, Status: "delivered", CreatedAt: base.Add(time.Duration(i) * time.Hour)})
		items = append(items, LineItem{ID: i * 10, OrderID: i, ProductID: 100, Quantity: 1})
	}
	orders = append(orders, Order{ID: 99, UserID: 8, CreatedAt: base})
	h := &Handler{Orders: orders, LineItems: items, Products: memProducts{100: {ID: 100, Name: "Mug"}}}

	req := httptest.NewRequest(http.MethodGet, "/me/recent-orders", nil)
	req = req.WithContext(WithUserID(req.Context(), 7))
	rec := httptest.NewRecorder()
	h.RecentOrders(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	var got []RecentOrder
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if len(got) != 10 {
		t.Fatalf("len = %d, want 10", len(got))
	}
	if got[0].ID != 12 || got[9].ID != 3 {
		t.Fatalf("order ids = %d..%d, want 12..3", got[0].ID, got[9].ID)
	}
	if len(got[0].Items) != 1 || got[0].Items[0].Product.Name != "Mug" {
		t.Fatalf("items = %+v", got[0].Items)
	}
}
