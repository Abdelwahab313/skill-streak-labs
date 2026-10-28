package app

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func seed(t *testing.T, s *Store, customer string, n int) {
	t.Helper()
	base := time.Date(2026, 10, 1, 9, 0, 0, 0, time.UTC)
	for i := 1; i <= n; i++ {
		s.Insert(Order{
			ID:         fmt.Sprintf("ord_%04d", i),
			CustomerID: customer,
			TotalCents: int64(i * 100),
			CreatedAt:  base.Add(time.Duration(i) * time.Minute),
		})
	}
}

func TestListOrders_SinglePageNewestFirst(t *testing.T) {
	s := NewStore()
	seed(t, s, "cus_1", 3)
	p := NewService(s).ListOrders("cus_1", 1, 10)

	if len(p.Items) != 3 {
		t.Fatalf("items = %d, want 3", len(p.Items))
	}
	if p.Items[0].ID != "ord_0003" {
		t.Fatalf("first item = %s, want newest ord_0003", p.Items[0].ID)
	}
	if p.NextPage != nil {
		t.Fatalf("next_page = %d, want none", *p.NextPage)
	}
}

func TestListOrders_ScopedToCustomer(t *testing.T) {
	s := NewStore()
	seed(t, s, "cus_1", 2)
	seed(t, s, "cus_2", 4)
	p := NewService(s).ListOrders("cus_1", 1, 10)
	for _, o := range p.Items {
		if o.CustomerID != "cus_1" {
			t.Fatalf("leaked order %s of %s", o.ID, o.CustomerID)
		}
	}
}

func TestListOrders_AdvertisesNextPage(t *testing.T) {
	s := NewStore()
	seed(t, s, "cus_1", 25)
	p := NewService(s).ListOrders("cus_1", 1, 10)
	if p.NextPage == nil || *p.NextPage != 2 {
		t.Fatalf("next_page = %v, want 2", p.NextPage)
	}
}

func TestHandler_RequiresCustomer(t *testing.T) {
	srv := httptest.NewServer(NewService(NewStore()).Handler())
	defer srv.Close()
	resp, err := http.Get(srv.URL + "/orders")
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status = %d, want 401", resp.StatusCode)
	}
}
