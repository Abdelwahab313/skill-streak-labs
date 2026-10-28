package checkout

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"time"
)

type LineItem struct {
	SKU        string `json:"sku"`
	Qty        int    `json:"qty"`
	PriceCents int64  `json:"price_cents"`
}

type Order struct {
	ID              string     `json:"id"`
	CustomerID      string     `json:"customer_id"`
	CustomerEmail   string     `json:"customer_email"`
	ShippingAddress string     `json:"shipping_address"`
	CardLast4       string     `json:"card_last4"`
	FraudScore      float64    `json:"fraud_score"`
	Items           []LineItem `json:"items"`
	TotalCents      int64      `json:"total_cents"`
	Status          string     `json:"status"`
	CreatedAt       time.Time  `json:"created_at"`
}

type Tx interface {
	InsertOrder(ctx context.Context, o Order) error
	ReserveStock(ctx context.Context, items []LineItem) error
	Commit() error
	Rollback() error
}

type DB interface {
	Begin(ctx context.Context) (Tx, error)
}

type Publisher interface {
	Publish(ctx context.Context, topic string, key, value []byte) error
}

type Service struct {
	DB        DB
	Publisher Publisher
	Log       *slog.Logger
}

func (s *Service) Checkout(ctx context.Context, o Order) (Order, error) {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return Order{}, err
	}
	o.Status = "placed"
	if err := tx.InsertOrder(ctx, o); err != nil {
		_ = tx.Rollback()
		return Order{}, fmt.Errorf("insert order: %w", err)
	}
	if err := tx.ReserveStock(ctx, o.Items); err != nil {
		_ = tx.Rollback()
		return Order{}, fmt.Errorf("reserve stock: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return Order{}, fmt.Errorf("commit: %w", err)
	}

	payload, err := json.Marshal(o)
	if err != nil {
		return Order{}, err
	}
	if err := s.Publisher.Publish(ctx, "order.created", nil, payload); err != nil {
		s.Log.Error("publish order.created failed", "order_id", o.ID, "err", err)
	}
	return o, nil
}
