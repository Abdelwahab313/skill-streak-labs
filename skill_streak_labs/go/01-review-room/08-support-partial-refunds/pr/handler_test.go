package refunds

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type fakePSP struct{}

func (fakePSP) Refund(context.Context, string, float64) (string, error) { return "psp_re_1", nil }

func do(h *Handler, chargeID, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	mux.Handle("POST /charges/{id}/refunds", h)
	req := httptest.NewRequest(http.MethodPost, "/charges/"+chargeID+"/refunds", strings.NewReader(body))
	req = req.WithContext(WithCaller(req.Context(), Caller{AgentID: "agent_1", MerchantID: "m_1", Roles: []string{"support"}}))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	return rec
}

func newHandler(s Store) *Handler {
	return &Handler{Store: s, PSP: fakePSP{}, NewID: func() string { return "re_1" }, Now: func() time.Time { return time.Unix(1_700_000_000, 0) }}
}

func TestPartialRefund_Succeeds(t *testing.T) {
	store := NewMemStore(Charge{ID: "ch_1", MerchantID: "m_1", PSPRef: "psp_ch_1", Currency: "EUR", Captured: 100, Status: "captured"})
	rec := do(newHandler(store), "ch_1", `{"amount":25,"currency":"EUR","reason":"damaged item"}`)

	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body)
	}
	c, _ := store.GetCharge(context.Background(), "ch_1")
	if c.Refunded != 25 || len(store.Refunds) != 1 || store.Refunds[0].Status != "succeeded" {
		t.Fatalf("charge=%+v refunds=%+v", c, store.Refunds)
	}
}

func TestPartialRefund_OverRefundRejected(t *testing.T) {
	store := NewMemStore(Charge{ID: "ch_1", Captured: 100, Refunded: 90, Status: "captured"})
	rec := do(newHandler(store), "ch_1", `{"amount":20,"currency":"EUR"}`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", rec.Code)
	}
}
