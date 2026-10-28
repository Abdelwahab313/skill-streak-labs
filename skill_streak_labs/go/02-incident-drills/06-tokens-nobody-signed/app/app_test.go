package app

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

var (
	testKey  = []byte("k3y-from-secrets-manager-0123456789abcdef")
	fixedNow = time.Date(2026, 10, 27, 9, 12, 0, 0, time.UTC)
)

func newServer() http.Handler {
	return Routes(NewVerifier(testKey, "auth.skillstreak.test", func() time.Time { return fixedNow }))
}

func claims(role string) Claims {
	return Claims{Sub: "usr_42", Role: role, Iss: "auth.skillstreak.test", Exp: fixedNow.Add(time.Hour).Unix()}
}

func do(t *testing.T, h http.Handler, method, path, token string) int {
	t.Helper()
	req := httptest.NewRequest(method, path, nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec.Code
}

func TestMe_ValidToken(t *testing.T) {
	if code := do(t, newServer(), "GET", "/me", Sign(testKey, claims("user"))); code != 200 {
		t.Fatalf("status = %d, want 200", code)
	}
}

func TestMe_NoToken(t *testing.T) {
	if code := do(t, newServer(), "GET", "/me", ""); code != 401 {
		t.Fatalf("status = %d, want 401", code)
	}
}

func TestAdmin_UserRoleForbidden(t *testing.T) {
	if code := do(t, newServer(), "POST", "/admin/users/usr_7/ban", Sign(testKey, claims("user"))); code != 403 {
		t.Fatalf("status = %d, want 403", code)
	}
}

func TestAdmin_AdminAllowed(t *testing.T) {
	if code := do(t, newServer(), "POST", "/admin/users/usr_7/ban", Sign(testKey, claims("admin"))); code != 200 {
		t.Fatalf("status = %d, want 200", code)
	}
}

func TestRejects_WrongKey(t *testing.T) {
	tok := Sign([]byte("attacker-guess"), claims("admin"))
	if code := do(t, newServer(), "POST", "/admin/users/usr_7/ban", tok); code != 401 {
		t.Fatalf("status = %d, want 401", code)
	}
}

func TestRejects_TamperedPayload(t *testing.T) {
	user := strings.Split(Sign(testKey, claims("user")), ".")
	admin := strings.Split(Sign(testKey, claims("admin")), ".")
	forged := user[0] + "." + admin[1] + "." + user[2]
	if code := do(t, newServer(), "POST", "/admin/users/usr_7/ban", forged); code != 401 {
		t.Fatalf("status = %d, want 401", code)
	}
}

func TestRejects_ExpiredAndWrongIssuer(t *testing.T) {
	exp := claims("user")
	exp.Exp = fixedNow.Add(-time.Minute).Unix()
	iss := claims("user")
	iss.Iss = "evil.example"
	for name, c := range map[string]Claims{"expired": exp, "issuer": iss} {
		if code := do(t, newServer(), "GET", "/me", Sign(testKey, c)); code != 401 {
			t.Errorf("%s: status = %d, want 401", name, code)
		}
	}
}
