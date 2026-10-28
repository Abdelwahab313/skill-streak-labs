package checkout

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"testing"
)

func TestCheckout_PublishesOrderCreated(t *testing.T) {
	db := NewMemDB()
	pub := &MemPublisher{}
	s := &Service{DB: db, Publisher: pub, Log: slog.New(slog.NewTextHandler(io.Discard, nil))}

	o, err := s.Checkout(context.Background(), Order{ID: "ord_1", CustomerID: "cus_1", TotalCents: 4999,
		Items: []LineItem{{SKU: "TSHIRT-M", Qty: 1, PriceCents: 4999}}})
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := db.Orders[o.ID]; !ok {
		t.Fatal("order not saved")
	}
	if len(pub.Messages) != 1 || pub.Messages[0].Topic != "order.created" {
		t.Fatalf("messages = %+v", pub.Messages)
	}
	var got Order
	if err := json.Unmarshal(pub.Messages[0].Value, &got); err != nil {
		t.Fatal(err)
	}
	if got.ID != "ord_1" || got.Status != "placed" {
		t.Fatalf("payload = %+v", got)
	}
}
