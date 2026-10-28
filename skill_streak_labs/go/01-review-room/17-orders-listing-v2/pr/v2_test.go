package orders

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sort"
	"testing"
	"time"
)

type memStore []OrderRow

func (m memStore) ListOrders(_ context.Context, acct int64, offset, limit int) ([]OrderRow, error) {
	var rows []OrderRow
	for _, o := range m {
		if o.AccountID == acct {
			rows = append(rows, o)
		}
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i].CreatedAt.After(rows[j].CreatedAt) })
	if offset >= len(rows) {
		return nil, nil
	}
	end := min(offset+limit, len(rows))
	return rows[offset:end], nil
}

func get(t *testing.T, h *Handler, url string) []OrderV2 {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, url, nil)
	req = req.WithContext(WithAccount(req.Context(), 1))
	rec := httptest.NewRecorder()
	h.ListV2(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	var out []OrderV2
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func TestListV2Paginates(t *testing.T) {
	base := time.Date(2026, 10, 1, 9, 0, 0, 0, time.UTC)
	h := &Handler{Store: memStore{
		{ID: 1, AccountID: 1, Number: "A-1", AmountCents: 1999, Currency: "USD", CreatedAt: base},
		{ID: 2, AccountID: 1, Number: "A-2", AmountCents: 500, Currency: "USD", CreatedAt: base.Add(time.Hour)},
		{ID: 3, AccountID: 1, Number: "A-3", AmountCents: 12000, Currency: "USD", CreatedAt: base.Add(2 * time.Hour)},
		{ID: 4, AccountID: 2, Number: "B-1", CreatedAt: base},
	}}

	p1 := get(t, h, "/v2/orders?page=1&per_page=2")
	p2 := get(t, h, "/v2/orders?page=2&per_page=2")

	if len(p1) != 2 || p1[0].Number != "A-3" || p1[1].Number != "A-2" {
		t.Fatalf("page 1 = %+v", p1)
	}
	if len(p2) != 1 || p2[0].Number != "A-1" {
		t.Fatalf("page 2 = %+v", p2)
	}
	if p2[0].Amount != 19.99 {
		t.Fatalf("amount = %v", p2[0].Amount)
	}
}
