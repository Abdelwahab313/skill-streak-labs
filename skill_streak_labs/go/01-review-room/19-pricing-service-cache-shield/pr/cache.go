package pricing

import (
	"context"
	"time"
)

const defaultTTL = 60 * time.Second

type entry struct {
	price   Price
	expires time.Time
}

// CachedPricer keeps prices in memory for a short TTL so a traffic spike
// doesn't turn into a spike on pricing-service.
type CachedPricer struct {
	next  Pricer
	ttl   time.Duration
	now   func() time.Time
	items map[string]entry
}

func NewCachedPricer(next Pricer) *CachedPricer {
	return &CachedPricer{next: next, ttl: defaultTTL, now: time.Now, items: map[string]entry{}}
}

func (c *CachedPricer) Price(ctx context.Context, req PriceRequest) (Price, error) {
	if e, ok := c.items[req.SKU]; ok && c.now().Before(e.expires) {
		return e.price, nil
	}
	p, err := c.next.Price(ctx, req)
	c.items[req.SKU] = entry{price: p, expires: c.now().Add(c.ttl)}
	return p, err
}
