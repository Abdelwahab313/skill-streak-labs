package pricing

import (
	"context"
	"fmt"
)

type CartLine struct {
	SKU      string
	Quantity int64
}

type Cart struct {
	Currency string
	Region   string
	Segment  string
	Lines    []CartLine
}

// Checkout computes the amount we authorize on the customer's card.
type Checkout struct {
	Prices Pricer
}

func (c *Checkout) Total(ctx context.Context, cart Cart) (int64, error) {
	var total int64
	for _, l := range cart.Lines {
		p, err := c.Prices.Price(ctx, PriceRequest{SKU: l.SKU, Currency: cart.Currency, Region: cart.Region, Segment: cart.Segment})
		if err != nil {
			return 0, fmt.Errorf("price %s: %w", l.SKU, err)
		}
		total += p.AmountMinor * l.Quantity
	}
	return total, nil
}
