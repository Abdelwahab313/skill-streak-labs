package pricing

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"time"
)

type PriceRequest struct {
	SKU      string
	Currency string // USD, EUR, GBP
	Region   string // us, eu, uk
	Segment  string // retail, member, b2b
}

type Price struct {
	AmountMinor int64  `json:"amount_minor"`
	Currency    string `json:"currency"`
	PriceBook   string `json:"price_book"` // e.g. "flash-2026-11-27"
}

type Pricer interface {
	Price(ctx context.Context, req PriceRequest) (Price, error)
}

// HTTPClient talks to pricing-service.
type HTTPClient struct {
	BaseURL string
	HTTP    *http.Client
}

func (c *HTTPClient) Price(ctx context.Context, req PriceRequest) (Price, error) {
	q := url.Values{"sku": {req.SKU}, "currency": {req.Currency}, "region": {req.Region}, "segment": {req.Segment}}
	r, err := http.NewRequestWithContext(ctx, http.MethodGet, c.BaseURL+"/v1/price?"+q.Encode(), nil)
	if err != nil {
		return Price{}, err
	}
	resp, err := c.HTTP.Do(r)
	if err != nil {
		return Price{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return Price{}, fmt.Errorf("pricing: status %d", resp.StatusCode)
	}
	var p Price
	err = json.NewDecoder(resp.Body).Decode(&p)
	return p, err
}

// NewPricer is what main wires into the catalog, cart and checkout handlers.
func NewPricer(baseURL string) Pricer {
	upstream := &HTTPClient{BaseURL: baseURL, HTTP: &http.Client{Timeout: 2 * time.Second}}
	return NewCachedPricer(upstream)
}
