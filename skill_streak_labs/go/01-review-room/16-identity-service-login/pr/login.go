package login

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"sync"
)

type PasswordChecker interface {
	Compare(hash, password string) bool
}

type Sessions interface {
	Create(ctx context.Context, userID string) (token string, err error)
}

type Service struct {
	identity    IdentityClient
	pw          PasswordChecker
	sessions    Sessions
	maxFailures int

	mu       sync.Mutex
	failures map[string]int
}

func NewService(id IdentityClient, pw PasswordChecker, s Sessions) *Service {
	return &Service{identity: id, pw: pw, sessions: s, maxFailures: 5, failures: map[string]int{}}
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// Login handles POST /login.
func (s *Service) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if s.locked(req.Email) {
		http.Error(w, "account temporarily locked", http.StatusLocked)
		return
	}

	u, err := s.identity.LookupByEmail(r.Context(), req.Email)
	if errors.Is(err, ErrNotFound) {
		http.Error(w, "no account with that email", http.StatusNotFound)
		return
	}
	if err != nil {
		s.recordFailure(req.Email)
		http.Error(w, "invalid email or password", http.StatusUnauthorized)
		return
	}
	if !s.pw.Compare(u.PasswordHash, req.Password) {
		s.recordFailure(req.Email)
		http.Error(w, "invalid email or password", http.StatusUnauthorized)
		return
	}
	s.resetFailures(req.Email)

	token, err := s.sessions.Create(r.Context(), u.ID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"token": token})
}

func (s *Service) locked(email string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.failures[email] >= s.maxFailures
}

func (s *Service) recordFailure(email string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.failures[email]++
}

func (s *Service) resetFailures(email string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.failures, email)
}
