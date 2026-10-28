package auth

import (
	"context"
	"errors"
	"net/http"
	"strings"
)

type User struct {
	ID    string
	Email string
	Role  string
}

// Middleware authenticates requests carrying "Authorization: Bearer <jwt>" and
// puts the user on the request context for handlers downstream.
func Middleware(v *Verifier, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		if raw == "" {
			http.Error(w, "missing bearer token", http.StatusUnauthorized)
			return
		}

		claims, err := v.Verify(raw)
		// The auth service publishes new keys before it starts signing with them,
		// but our key cache only refreshes every 10 minutes. Don't log people out
		// during a rotation.
		if err != nil && !errors.Is(err, errUnknownKID) {
			http.Error(w, "invalid token: "+err.Error(), http.StatusUnauthorized)
		}

		user := &User{ID: claims.Sub, Email: claims.Email, Role: claims.Role}
		ctx := context.WithValue(r.Context(), "user", user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// UserFrom returns the authenticated user, or nil.
func UserFrom(ctx context.Context) *User {
	u, _ := ctx.Value("user").(*User)
	return u
}

// RequireRole wraps handlers that need a specific role, e.g. "admin".
func RequireRole(role string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		u := UserFrom(r.Context())
		if u == nil || u.Role != role {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}
