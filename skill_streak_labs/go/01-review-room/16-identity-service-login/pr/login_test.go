package login

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type fakeIdentity map[string]IdentityUser

func (f fakeIdentity) LookupByEmail(_ context.Context, email string) (IdentityUser, error) {
	u, ok := f[email]
	if !ok {
		return IdentityUser{}, ErrNotFound
	}
	return u, nil
}

type plainPW struct{}

func (plainPW) Compare(hash, password string) bool { return hash == "hash:"+password }

type fakeSessions struct{ created []string }

func (f *fakeSessions) Create(_ context.Context, userID string) (string, error) {
	f.created = append(f.created, userID)
	return "tok-" + userID, nil
}

func post(s *Service, body string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	s.Login(rec, httptest.NewRequest(http.MethodPost, "/login", strings.NewReader(body)))
	return rec
}

func newSvc() (*Service, *fakeSessions) {
	id := fakeIdentity{"ana@example.com": {ID: "8c1f6a8e-0b7e-4c1e-9d55-3f1d2a7b9e10", Email: "ana@example.com", PasswordHash: "hash:s3cret", Status: "active", EmailVerified: true}}
	sess := &fakeSessions{}
	return NewService(id, plainPW{}, sess), sess
}

func TestLoginSuccess(t *testing.T) {
	s, sess := newSvc()
	rec := post(s, `{"email":"ana@example.com","password":"s3cret"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	if len(sess.created) != 1 {
		t.Fatalf("sessions created = %d", len(sess.created))
	}
}

func TestWrongPassword(t *testing.T) {
	s, _ := newSvc()
	if rec := post(s, `{"email":"ana@example.com","password":"nope"}`); rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestLockoutAfterFiveFailures(t *testing.T) {
	s, _ := newSvc()
	for i := 0; i < 5; i++ {
		post(s, `{"email":"ana@example.com","password":"nope"}`)
	}
	if rec := post(s, `{"email":"ana@example.com","password":"s3cret"}`); rec.Code != http.StatusLocked {
		t.Fatalf("status = %d, want 423", rec.Code)
	}
}
