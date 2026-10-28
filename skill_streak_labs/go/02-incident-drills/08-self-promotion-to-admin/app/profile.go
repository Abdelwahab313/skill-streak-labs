package app

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"
)

type User struct {
	ID            string    `json:"id"`
	Name          string    `json:"name"`
	Email         string    `json:"email"`
	AvatarURL     string    `json:"avatar_url"`
	Role          string    `json:"role"`
	EmailVerified bool      `json:"email_verified"`
	CreatedAt     time.Time `json:"created_at"`
}

type Repo struct {
	mu    sync.RWMutex
	users map[string]User
}

func NewRepo() *Repo { return &Repo{users: map[string]User{}} }

func (r *Repo) Get(id string) (User, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	u, ok := r.users[id]
	return u, ok
}

func (r *Repo) Save(u User) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.users[u.ID] = u
}

// Sessions maps an opaque bearer token to a user id.
type Sessions map[string]string

type userIDKey struct{}

func (s Sessions) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		tok, _ := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		uid, ok := s[tok]
		if !ok {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userIDKey{}, uid)))
	})
}

type API struct {
	repo *Repo
}

func NewAPI(repo *Repo) *API { return &API{repo: repo} }

func (a *API) Routes(s Sessions) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /users/me", a.getMe)
	mux.HandleFunc("PATCH /users/me", a.patchMe)
	return s.Middleware(mux)
}

func (a *API) getMe(w http.ResponseWriter, r *http.Request) {
	u, ok := a.repo.Get(r.Context().Value(userIDKey{}).(string))
	if !ok {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	writeJSON(w, http.StatusOK, u)
}

// patchMe applies a partial update: fields absent from the body keep their current value.
func (a *API) patchMe(w http.ResponseWriter, r *http.Request) {
	u, ok := a.repo.Get(r.Context().Value(userIDKey{}).(string))
	if !ok {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	prevEmail := u.Email

	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10)).Decode(&u); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	if msg := validate(u); msg != "" {
		http.Error(w, msg, http.StatusUnprocessableEntity)
		return
	}
	if u.Email != prevEmail {
		u.EmailVerified = false
	}
	a.repo.Save(u)
	writeJSON(w, http.StatusOK, u)
}

func validate(u User) string {
	switch {
	case strings.TrimSpace(u.Name) == "" || len(u.Name) > 100:
		return "name must be 1-100 characters"
	case !strings.Contains(u.Email, "@") || len(u.Email) > 254:
		return "email is invalid"
	case u.AvatarURL != "" && !strings.HasPrefix(u.AvatarURL, "https://"):
		return "avatar_url must be https"
	}
	return ""
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
