package app

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func fixture() (*Repo, http.Handler) {
	repo := NewRepo()
	repo.Save(User{ID: "usr_1", Name: "Ada", Email: "ada@example.com", Role: "user", EmailVerified: true, CreatedAt: time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)})
	repo.Save(User{ID: "usr_2", Name: "Grace", Email: "grace@example.com", Role: "user", EmailVerified: true})
	return repo, NewAPI(repo).Routes(Sessions{"tok_ada": "usr_1", "tok_grace": "usr_2"})
}

func patch(h http.Handler, token, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPatch, "/users/me", strings.NewReader(body))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestPatchMe_UpdatesNameOnly(t *testing.T) {
	repo, h := fixture()
	if rec := patch(h, "tok_ada", `{"name":"Ada L."}`); rec.Code != 200 {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body)
	}
	u, _ := repo.Get("usr_1")
	if u.Name != "Ada L." || u.Email != "ada@example.com" || !u.EmailVerified {
		t.Fatalf("user = %+v", u)
	}
}

func TestPatchMe_EmailChangeResetsVerification(t *testing.T) {
	repo, h := fixture()
	patch(h, "tok_ada", `{"email":"ada@new.example"}`)
	if u, _ := repo.Get("usr_1"); u.EmailVerified {
		t.Fatal("email_verified should reset after email change")
	}
}

func TestPatchMe_RejectsInvalidEmail(t *testing.T) {
	_, h := fixture()
	if rec := patch(h, "tok_ada", `{"email":"nope"}`); rec.Code != 422 {
		t.Fatalf("status = %d, want 422", rec.Code)
	}
}

func TestPatchMe_RequiresAuth(t *testing.T) {
	_, h := fixture()
	if rec := patch(h, "", `{"name":"x"}`); rec.Code != 401 {
		t.Fatalf("status = %d, want 401", rec.Code)
	}
}
