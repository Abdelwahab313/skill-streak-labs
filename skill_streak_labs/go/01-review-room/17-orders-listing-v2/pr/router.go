package orders

import "net/http"

type Middleware func(http.Handler) http.Handler

// Middlewares are provided by the platform package.
type Middlewares struct {
	Auth      Middleware // validates partner API key, sets account on context
	RateLimit Middleware // per-partner token bucket (600 req/min)
	AuditLog  Middleware // partner data-access audit trail (contractual)
}

func Routes(mux *http.ServeMux, h *Handler, mw Middlewares) {
	v1 := func(next http.Handler) http.Handler {
		return mw.Auth(mw.RateLimit(mw.AuditLog(next)))
	}
	mux.Handle("GET /v1/orders", v1(http.HandlerFunc(h.ListV1)))

	mux.Handle("GET /v2/orders", mw.Auth(http.HandlerFunc(h.ListV2)))
}
