package processor

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
)

type Address struct {
	Line1      string `json:"line1"`
	City       string `json:"city"`
	PostalCode string `json:"postal_code"`
	Country    string `json:"country"`
}

type Order struct {
	ID         string  `json:"id"`
	CustomerID string  `json:"customer_id"`
	Email      string  `json:"email"`
	Phone      string  `json:"phone"`
	Shipping   Address `json:"shipping"`
	CardLast4  string  `json:"card_last4"`
	CardBIN    string  `json:"card_bin"`
	TotalCents int64   `json:"total_cents"`
	Items      []Item  `json:"items"`
}

type Item struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

type Inventory interface {
	Reserve(ctx context.Context, o Order) error
}

type Payments interface {
	Capture(ctx context.Context, o Order) error
}

type Notifier interface {
	OrderConfirmed(ctx context.Context, o Order) error
}

type Processor struct {
	inv       Inventory
	pay       Payments
	notify    Notifier
	log       *slog.Logger
	processed *CounterVec
}

func New(inv Inventory, pay Payments, n Notifier, logger *slog.Logger) *Processor {
	processed := NewCounterVec("orders_processed_total", "order_id", "customer_id")
	DefaultRegistry.MustRegister(processed)
	return &Processor{inv: inv, pay: pay, notify: n, log: logger, processed: processed}
}

// Process runs one order through reserve → capture → notify.
func (p *Processor) Process(ctx context.Context, o Order) error {
	p.processed.Inc(o.ID, o.CustomerID)
	p.log.Info("processing order", "order", o)
	p.log.Debug("order payload", "json", string(mustJSON(o)))

	p.log.Info(fmt.Sprintf("reserving inventory for order %s (%d items)", o.ID, len(o.Items)))
	if err := p.inv.Reserve(ctx, o); err != nil {
		p.log.Error(fmt.Sprintf("reserve failed for order %s: %v", o.ID, err))
		return fmt.Errorf("reserve order %s: %w", o.ID, err)
	}
	p.log.Info(fmt.Sprintf("inventory reserved for order %s", o.ID))

	p.log.Info(fmt.Sprintf("capturing payment for order %s", o.ID))
	if err := p.pay.Capture(ctx, o); err != nil {
		p.log.Error(fmt.Sprintf("capture failed for order %s: %v", o.ID, err))
		return fmt.Errorf("capture order %s: %w", o.ID, err)
	}
	p.log.Info(fmt.Sprintf("payment captured for order %s", o.ID))

	if err := p.notify.OrderConfirmed(ctx, o); err != nil {
		p.log.Warn("could not send confirmation", "order_id", o.ID, "err", err)
	}
	p.log.Info("order processed", "order_id", o.ID)
	return nil
}

func mustJSON(v any) []byte {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		panic(err)
	}
	return b
}
