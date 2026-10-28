package users

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func patch(h http.Handler, caller int64, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	mux.Handle("PATCH /users/{id}", h)
	req := httptest.NewRequest(http.MethodPatch, path, strings.NewReader(body))
	req = req.WithContext(WithCaller(req.Context(), caller))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	return rec
}

func TestPatch_UpdatesOnlyName(t *testing.T) {
	repo := NewMemRepo(User{ID: 7, Name: "Sam", Email: "sam@example.com", AvatarURL: "https://cdn.example.com/a/7.png", Role: "member"})
	rec := patch(&Handler{Repo: repo}, 7, "/users/7", `{"name":"Samira"}`)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body)
	}
	u, _ := repo.Get(context.Background(), 7)
	if u.Name != "Samira" || u.Email != "sam@example.com" || u.AvatarURL == "" {
		t.Fatalf("user = %+v", u)
	}
}

func TestPatch_Unauthenticated(t *testing.T) {
	h := &Handler{Repo: NewMemRepo()}
	req := httptest.NewRequest(http.MethodPatch, "/users/7", strings.NewReader(`{}`))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d, want 401", rec.Code)
	}
}

func TestPatch_UnknownUser(t *testing.T) {
	rec := patch(&Handler{Repo: NewMemRepo()}, 7, "/users/99", `{"name":"x"}`)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", rec.Code)
	}
}
