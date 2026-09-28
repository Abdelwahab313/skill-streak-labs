package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"skillstreak/api/db/sqlc"
)

type server struct {
	pool          *pgxpool.Pool
	q             *sqlc.Queries
	keyfunc       jwt.Keyfunc
	issuer        string
	minAppVersion string
	supabase      *supabaseAdmin
}

func newServer(ctx context.Context, pool *pgxpool.Pool, cfg config) (*server, error) {
	base := strings.TrimSuffix(cfg.SupabaseURL, "/")
	k, err := keyfunc.NewDefaultCtx(ctx, []string{base + "/auth/v1/.well-known/jwks.json"})
	if err != nil {
		return nil, err
	}
	return &server{
		pool:          pool,
		q:             sqlc.New(pool),
		keyfunc:       k.Keyfunc,
		issuer:        base + "/auth/v1",
		minAppVersion: cfg.MinAppVersion,
		supabase:      &supabaseAdmin{baseURL: base, secretKey: cfg.SupabaseSecretKey, client: http.DefaultClient},
	}, nil
}

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", s.healthz)
	mux.Handle("PUT /v1/me", s.authed(true, s.putMe))
	mux.Handle("POST /v1/sync", s.authed(false, s.postSync))
	mux.Handle("GET /v1/me/export", s.authed(false, s.getExport))
	mux.Handle("DELETE /v1/me/data", s.authed(false, s.deleteData))
	mux.Handle("DELETE /v1/me", s.authed(false, s.deleteMe))
	return mux
}

func writeError(w http.ResponseWriter, status int, code string) {
	writeJSON(w, status, map[string]string{"error": code})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func (s *server) healthz(w http.ResponseWriter, r *http.Request) {
	var one int
	if err := s.pool.QueryRow(r.Context(), "SELECT 1").Scan(&one); err != nil {
		http.Error(w, "db unavailable", http.StatusServiceUnavailable)
		return
	}
	w.Write([]byte("ok"))
}

func (s *server) putMe(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	writeError(w, http.StatusNotImplemented, "not_implemented")
}

func (s *server) postSync(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	writeError(w, http.StatusNotImplemented, "not_implemented")
}

func (s *server) getExport(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	writeError(w, http.StatusNotImplemented, "not_implemented")
}

func (s *server) deleteData(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	writeError(w, http.StatusNotImplemented, "not_implemented")
}

func (s *server) deleteMe(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	writeError(w, http.StatusNotImplemented, "not_implemented")
}
