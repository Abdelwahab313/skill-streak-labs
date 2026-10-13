package httpapi

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"skillstreak/api/internal/config"
	"skillstreak/api/internal/testutil"
	"sync"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

const testKid = "test-key-1"

// fakeSupabase serves a JWKS for testKey and records admin deletes.
type fakeSupabase struct {
	*httptest.Server
	key *ecdsa.PrivateKey

	mu            sync.Mutex
	deletes       []string
	deleteAPIKeys []string
	deleteStatus  int
}

func newFakeSupabase(t *testing.T) *fakeSupabase {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	f := &fakeSupabase{key: key, deleteStatus: http.StatusOK}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /auth/v1/.well-known/jwks.json", func(w http.ResponseWriter, r *http.Request) {
		// PublicKey.Bytes is the uncompressed point: 0x04 || X (32 bytes) || Y (32 bytes).
		pub, err := key.PublicKey.Bytes()
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		jwk := map[string]string{
			"kty": "EC", "crv": "P-256", "alg": "ES256", "use": "sig", "kid": testKid,
			"x": base64.RawURLEncoding.EncodeToString(pub[1:33]),
			"y": base64.RawURLEncoding.EncodeToString(pub[33:65]),
		}
		json.NewEncoder(w).Encode(map[string]any{"keys": []any{jwk}})
	})
	mux.HandleFunc("DELETE /auth/v1/admin/users/{id}", func(w http.ResponseWriter, r *http.Request) {
		f.mu.Lock()
		defer f.mu.Unlock()
		f.deletes = append(f.deletes, r.PathValue("id"))
		f.deleteAPIKeys = append(f.deleteAPIKeys, r.Header.Get("apikey"))
		w.WriteHeader(f.deleteStatus)
	})
	f.Server = httptest.NewServer(mux)
	t.Cleanup(f.Close)
	return f
}

func (f *fakeSupabase) setDeleteStatus(code int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.deleteStatus = code
}

func (f *fakeSupabase) token(t *testing.T, sub string, mutate func(jwt.MapClaims)) string {
	t.Helper()
	claims := jwt.MapClaims{
		"sub": sub,
		"iss": f.URL + "/auth/v1",
		"aud": "authenticated",
		"exp": time.Now().Add(time.Hour).Unix(),
		"iat": time.Now().Unix(),
	}
	if mutate != nil {
		mutate(claims)
	}
	tok := jwt.NewWithClaims(jwt.SigningMethodES256, claims)
	tok.Header["kid"] = testKid
	s, err := tok.SignedString(f.key)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

const testSecretKey = "sb_secret_test"

// newTestAPI returns the API handler wired to the shared test database and a fake
// Supabase, with no PostHog configured (deletions stay pending).
func newTestAPI(t *testing.T, minAppVersion string) (http.Handler, *fakeSupabase) {
	t.Helper()
	h, f, _ := newTestAPIWith(t, minAppVersion, nil)
	return h, f
}

// newTestAPIWith also wires a fake PostHog when ph is not nil, with a short client timeout.
func newTestAPIWith(t *testing.T, minAppVersion string, ph *fakePostHog) (http.Handler, *fakeSupabase, *Server) {
	t.Helper()
	cfg := config.Config{MinAppVersion: minAppVersion}
	if ph != nil {
		cfg.PostHogHost, cfg.PostHogProjectID, cfg.PostHogKey = ph.URL, testPostHogProject, testPostHogKey
		cfg.PostHogTimeout = 200 * time.Millisecond
	}
	return newTestAPIConfig(t, cfg)
}

// newTestAPIConfig wires cfg (the Supabase and site values are filled in) to the shared
// test database and a fake Supabase.
func newTestAPIConfig(t *testing.T, cfg config.Config) (http.Handler, *fakeSupabase, *Server) {
	t.Helper()
	f := newFakeSupabase(t)
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	cfg.SupabaseURL, cfg.SupabaseSecretKey, cfg.SiteURL = f.URL, testSecretKey, testSiteURL
	s, err := New(ctx, testutil.Pool, cfg)
	if err != nil {
		t.Fatal(err)
	}
	return s.Routes(), f, s
}

type response struct {
	status int
	header http.Header
	body   map[string]any
	raw    []byte
}

func (r response) errorCode() string {
	s, _ := r.body["error"].(string)
	return s
}

type reqOpt func(*http.Request)

func withVersion(v string) reqOpt { return func(r *http.Request) { r.Header.Set("X-App-Version", v) } }

func withPlatform(p string) reqOpt { return func(r *http.Request) { r.Header.Set("X-Platform", p) } }

func withHeader(k, v string) reqOpt { return func(r *http.Request) { r.Header.Set(k, v) } }

func call(t *testing.T, h http.Handler, method, path, token string, body any, opts ...reqOpt) response {
	t.Helper()
	var rd io.Reader
	switch b := body.(type) {
	case nil:
	case []byte:
		rd = bytes.NewReader(b)
	default:
		buf, err := json.Marshal(b)
		if err != nil {
			t.Fatal(err)
		}
		rd = bytes.NewReader(buf)
	}
	req := httptest.NewRequest(method, path, rd)
	req.Header.Set("X-App-Version", "1.0.0")
	req.Header.Set("X-Platform", "android")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	for _, o := range opts {
		o(req)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	res := response{status: rec.Code, header: rec.Header(), raw: rec.Body.Bytes()}
	if len(res.raw) > 0 {
		json.Unmarshal(res.raw, &res.body)
	}
	return res
}

func newID() string { return uuid.NewString() }

// signUp creates a learner through PUT /v1/me and returns its token.
func signUp(t *testing.T, h http.Handler, f *fakeSupabase, learnerID, installID string) string {
	t.Helper()
	tok := f.token(t, learnerID, nil)
	res := call(t, h, "PUT", "/v1/me", tok, map[string]string{"install_id": installID})
	if res.status != http.StatusOK {
		t.Fatalf("PUT /v1/me: %d %s", res.status, res.raw)
	}
	return tok
}

func countRows(t *testing.T, table, learnerID string) int {
	t.Helper()
	var n int
	err := testutil.Pool.QueryRow(context.Background(),
		fmt.Sprintf("SELECT count(*) FROM %s WHERE learner_id = $1", table), learnerID).Scan(&n)
	if err != nil {
		t.Fatal(err)
	}
	return n
}
