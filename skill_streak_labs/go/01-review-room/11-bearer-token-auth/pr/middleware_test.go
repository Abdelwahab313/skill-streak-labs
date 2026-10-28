package auth

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func newKey(t *testing.T) (*rsa.PrivateKey, []byte) {
	t.Helper()
	priv, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKIXPublicKey(&priv.PublicKey)
	if err != nil {
		t.Fatal(err)
	}
	return priv, pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: der})
}

func sign(t *testing.T, priv *rsa.PrivateKey, kid string, c Claims) string {
	t.Helper()
	h, _ := json.Marshal(header{Alg: "RS256", Kid: kid, Typ: "JWT"})
	p, _ := json.Marshal(c)
	input := base64.RawURLEncoding.EncodeToString(h) + "." + base64.RawURLEncoding.EncodeToString(p)
	sum := sha256.Sum256([]byte(input))
	sig, err := rsa.SignPKCS1v15(rand.Reader, priv, crypto.SHA256, sum[:])
	if err != nil {
		t.Fatal(err)
	}
	return input + "." + base64.RawURLEncoding.EncodeToString(sig)
}

func serve(v *Verifier, token string) (*httptest.ResponseRecorder, *User) {
	var seen *User
	h := Middleware(v, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen = UserFrom(r.Context())
		w.Write([]byte("ok"))
	}))
	req := httptest.NewRequest(http.MethodGet, "/me", nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec, seen
}

func TestValidTokenAttachesUser(t *testing.T) {
	priv, pub := newKey(t)
	v := NewVerifier(KeySet{"k1": pub})
	tok := sign(t, priv, "k1", Claims{Sub: "u_42", Email: "a@example.com", Role: "member", Exp: time.Now().Add(time.Hour).Unix()})

	rec, user := serve(v, tok)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if user == nil || user.ID != "u_42" {
		t.Fatalf("user = %+v", user)
	}
}

func TestMissingTokenIs401(t *testing.T) {
	_, pub := newKey(t)
	rec, _ := serve(NewVerifier(KeySet{"k1": pub}), "")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestExpiredTokenIs401(t *testing.T) {
	priv, pub := newKey(t)
	v := NewVerifier(KeySet{"k1": pub})
	tok := sign(t, priv, "k1", Claims{Sub: "u_42", Exp: time.Now().Add(-time.Minute).Unix()})

	rec, _ := serve(v, tok)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestRequireRole(t *testing.T) {
	h := RequireRole("admin", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/admin", nil))
	if rec.Code != http.StatusForbidden {
		t.Fatalf("status = %d", rec.Code)
	}
}
