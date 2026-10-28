package health

import (
	"net/http"
	"strings"
)

type TokenVerifier interface {
	Verify(token string) bool
}

// RequireToken is the existing auth middleware used by every payments route.
func RequireToken(v TokenVerifier) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
			if !ok || !v.Verify(token) {
				http.Error(w, "unauthorized", http.StatusUnauthorized)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// NewRouter wires the public payments API.
func NewRouter(charges http.Handler, checker *Checker, auth func(http.Handler) http.Handler) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("POST /v1/charges", charges)
	mux.Handle("GET /v1/charges/{id}", charges)
	mux.Handle("GET /health", checker)
	return auth(mux)
}
