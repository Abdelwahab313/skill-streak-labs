package app

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"
)

type Charge struct {
	ID          string `json:"id"`
	TenantID    string `json:"tenant_id"`
	AmountCents int64  `json:"amount_cents"`
	Currency    string `json:"currency"`
	Status      string `json:"status"`
}

type ChargeAPI struct {
	mu      sync.Mutex
	seq     int
	charges []Charge
}

func (a *ChargeAPI) Count(tenant string) int {
	a.mu.Lock()
	defer a.mu.Unlock()
	n := 0
	for _, c := range a.charges {
		if c.TenantID == tenant {
			n++
		}
	}
	return n
}

func (a *ChargeAPI) create(w http.ResponseWriter, r *http.Request) {
	var in struct {
		AmountCents int64  `json:"amount_cents"`
		Currency    string `json:"currency"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.AmountCents <= 0 || len(in.Currency) != 3 {
		http.Error(w, "invalid charge", http.StatusBadRequest)
		return
	}
	a.mu.Lock()
	a.seq++
	c := Charge{ID: fmt.Sprintf("ch_%05d", a.seq), TenantID: TenantFrom(r.Context()), AmountCents: in.AmountCents, Currency: in.Currency, Status: "succeeded"}
	a.charges = append(a.charges, c)
	a.mu.Unlock()

	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Location", "/charges/"+c.ID)
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(c)
}

// NewServer wires POST /charges as: Auth -> Idempotency -> handler.
func NewServer(apiKeys map[string]string, now func() time.Time) (http.Handler, *ChargeAPI) {
	api := &ChargeAPI{}
	store := NewStore(24*time.Hour, now)
	mux := http.NewServeMux()
	mux.Handle("POST /charges", Auth(apiKeys, Idempotency(store, http.HandlerFunc(api.create))))
	return mux, api
}
