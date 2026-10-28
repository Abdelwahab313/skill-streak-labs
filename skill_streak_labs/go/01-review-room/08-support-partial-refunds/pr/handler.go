package refunds

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"
)

var ErrNotFound = errors.New("not found")

type Charge struct {
	ID         string
	MerchantID string
	PSPRef     string
	Currency   string
	Captured   float64
	Refunded   float64
	Status     string // authorized | captured | disputed | refunded
}

type Refund struct {
	ID        string
	ChargeID  string
	Amount    float64
	Status    string // succeeded | failed
	PSPRef    string
	CreatedAt time.Time
}

type Store interface {
	GetCharge(ctx context.Context, id string) (Charge, error)
	AddRefunded(ctx context.Context, chargeID string, amount float64) error
	SaveRefund(ctx context.Context, r Refund) error
}

type PSP interface {
	Refund(ctx context.Context, chargeRef string, amount float64) (string, error)
}

type Caller struct {
	AgentID    string
	MerchantID string
	Roles      []string
}

type callerKey struct{}

func WithCaller(ctx context.Context, c Caller) context.Context {
	return context.WithValue(ctx, callerKey{}, c)
}

type Handler struct {
	Store Store
	PSP   PSP
	NewID func() string
	Now   func() time.Time
}

type refundRequest struct {
	Amount   float64 `json:"amount"`
	Currency string  `json:"currency"`
	Reason   string  `json:"reason"`
}

// ServeHTTP handles POST /charges/{id}/refunds for the support tool.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	if _, ok := ctx.Value(callerKey{}).(Caller); !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	var req refundRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}

	ch, err := h.Store.GetCharge(ctx, r.PathValue("id"))
	if errors.Is(err, ErrNotFound) {
		http.Error(w, "charge not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	if req.Amount > ch.Captured-ch.Refunded {
		http.Error(w, "amount exceeds refundable balance", http.StatusBadRequest)
		return
	}

	refund := Refund{ID: h.NewID(), ChargeID: ch.ID, Amount: req.Amount, CreatedAt: h.Now()}

	pspRef, err := h.PSP.Refund(ctx, ch.PSPRef, req.Amount)
	if err != nil {
		refund.Status = "failed"
		_ = h.Store.SaveRefund(ctx, refund)
		http.Error(w, "refund failed: "+err.Error(), http.StatusBadGateway)
		return
	}

	refund.Status = "succeeded"
	refund.PSPRef = pspRef
	if err := h.Store.AddRefunded(ctx, ch.ID, req.Amount); err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if err := h.Store.SaveRefund(ctx, refund); err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(refund)
}
