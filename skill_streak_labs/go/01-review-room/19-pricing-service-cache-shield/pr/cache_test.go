package pricing

import (
	"context"
	"testing"
	"time"
)

type countingPricer struct {
	calls int
	price map[string]int64
}

func (c *countingPricer) Price(_ context.Context, req PriceRequest) (Price, error) {
	c.calls++
	return Price{AmountMinor: c.price[req.SKU], Currency: req.Currency}, nil
}

func TestCacheHitsWithinTTL(t *testing.T) {
	up := &countingPricer{price: map[string]int64{"SKU-1": 2599}}
	now := time.Date(2026, 11, 27, 9, 0, 0, 0, time.UTC)
	c := NewCachedPricer(up)
	c.now = func() time.Time { return now }
	req := PriceRequest{SKU: "SKU-1", Currency: "USD", Region: "us", Segment: "retail"}

	for i := 0; i < 5; i++ {
		p, err := c.Price(context.Background(), req)
		if err != nil || p.AmountMinor != 2599 {
			t.Fatalf("price = %+v err=%v", p, err)
		}
	}
	if up.calls != 1 {
		t.Fatalf("upstream calls = %d, want 1", up.calls)
	}

	now = now.Add(61 * time.Second)
	if _, err := c.Price(context.Background(), req); err != nil {
		t.Fatal(err)
	}
	if up.calls != 2 {
		t.Fatalf("upstream calls after TTL = %d, want 2", up.calls)
	}
}

func TestCheckoutTotal(t *testing.T) {
	up := &countingPricer{price: map[string]int64{"SKU-1": 2599, "SKU-2": 1000}}
	co := &Checkout{Prices: NewCachedPricer(up)}
	total, err := co.Total(context.Background(), Cart{Currency: "USD", Region: "us", Segment: "retail",
		Lines: []CartLine{{SKU: "SKU-1", Quantity: 2}, {SKU: "SKU-2", Quantity: 1}}})
	if err != nil {
		t.Fatal(err)
	}
	if total != 6198 {
		t.Fatalf("total = %d, want 6198", total)
	}
}
