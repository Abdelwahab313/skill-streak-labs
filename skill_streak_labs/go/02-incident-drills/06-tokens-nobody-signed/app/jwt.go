package app

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/base64"
	"encoding/json"
	"errors"
	"hash"
	"net/http"
	"strings"
	"time"
)

var (
	ErrMalformed    = errors.New("malformed token")
	ErrBadSignature = errors.New("bad signature")
	ErrExpired      = errors.New("token expired")
	ErrBadIssuer    = errors.New("unexpected issuer")
)

var b64 = base64.RawURLEncoding

type Claims struct {
	Sub  string `json:"sub"`
	Role string `json:"role"`
	Iss  string `json:"iss"`
	Exp  int64  `json:"exp"`
}

type header struct {
	Alg string `json:"alg"`
	Typ string `json:"typ"`
}

type Verifier struct {
	key    []byte
	issuer string
	now    func() time.Time
}

func NewVerifier(key []byte, issuer string, now func() time.Time) *Verifier {
	return &Verifier{key: key, issuer: issuer, now: now}
}

// Sign issues an HS256 token; used by the login service and by tests.
func Sign(key []byte, c Claims) string {
	h, _ := json.Marshal(header{Alg: "HS256", Typ: "JWT"})
	p, _ := json.Marshal(c)
	input := b64.EncodeToString(h) + "." + b64.EncodeToString(p)
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte(input))
	return input + "." + b64.EncodeToString(mac.Sum(nil))
}

func (v *Verifier) Verify(token string) (*Claims, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return nil, ErrMalformed
	}
	rawHeader, err := b64.DecodeString(parts[0])
	if err != nil {
		return nil, ErrMalformed
	}
	var h header
	if err := json.Unmarshal(rawHeader, &h); err != nil {
		return nil, ErrMalformed
	}
	sig, err := b64.DecodeString(parts[2])
	if err != nil {
		return nil, ErrMalformed
	}
	if err := v.checkSignature(h.Alg, parts[0]+"."+parts[1], sig); err != nil {
		return nil, err
	}

	rawClaims, err := b64.DecodeString(parts[1])
	if err != nil {
		return nil, ErrMalformed
	}
	var c Claims
	if err := json.Unmarshal(rawClaims, &c); err != nil {
		return nil, ErrMalformed
	}
	if c.Iss != v.issuer {
		return nil, ErrBadIssuer
	}
	if v.now().Unix() >= c.Exp {
		return nil, ErrExpired
	}
	return &c, nil
}

func (v *Verifier) checkSignature(alg, signingInput string, sig []byte) error {
	switch alg {
	case "HS256":
		return v.checkHMAC(sha256.New, signingInput, sig)
	case "HS512":
		return v.checkHMAC(sha512.New, signingInput, sig)
	}
	return nil
}

func (v *Verifier) checkHMAC(h func() hash.Hash, signingInput string, sig []byte) error {
	mac := hmac.New(h, v.key)
	mac.Write([]byte(signingInput))
	if !hmac.Equal(mac.Sum(nil), sig) {
		return ErrBadSignature
	}
	return nil
}

type claimsKey struct{}

func ClaimsFrom(ctx context.Context) (*Claims, bool) {
	c, ok := ctx.Value(claimsKey{}).(*Claims)
	return c, ok
}

func (v *Verifier) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if !ok || raw == "" {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		c, err := v.Verify(raw)
		if err != nil {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), claimsKey{}, c)))
	})
}

func RequireRole(role string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, ok := ClaimsFrom(r.Context())
		if !ok || c.Role != role {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// Routes: GET /me for any user, POST /admin/users/{id}/ban for admins.
func Routes(v *Verifier) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("GET /me", v.Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, _ := ClaimsFrom(r.Context())
		_ = json.NewEncoder(w).Encode(map[string]string{"sub": c.Sub, "role": c.Role})
	})))
	mux.Handle("POST /admin/users/{id}/ban", v.Middleware(RequireRole("admin", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]string{"banned": r.PathValue("id")})
	}))))
	return mux
}
