package httpapi

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type authedHandler func(w http.ResponseWriter, r *http.Request, learner pgtype.UUID)

// authed runs the version check, then the token check, then (unless
// allowNewLearner) requires the learner row to exist.
func (s *Server) authed(allowNewLearner bool, h authedHandler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.versionOK(w, r) {
			return
		}
		learner, ok := s.verifyToken(r)
		if !ok {
			writeError(w, http.StatusUnauthorized, "unauthenticated")
			return
		}
		if !allowNewLearner {
			exists, err := s.q.LearnerExists(r.Context(), learner)
			if err != nil {
				writeError(w, http.StatusInternalServerError, "server_error")
				return
			}
			if !exists {
				writeError(w, http.StatusUnauthorized, "account_gone")
				return
			}
		}
		h(w, r, learner)
	})
}

// versionOK answers 426 and returns false when the client is older than its minimum:
// MIN_WEB_VERSION for X-Platform: web, MIN_APP_VERSION for everything else (012). It runs
// before any token check, on authed routes and on the account-free install route.
func (s *Server) versionOK(w http.ResponseWriter, r *http.Request) bool {
	min := s.minAppVersion
	if r.Header.Get("X-Platform") == "web" {
		min = s.minWebVersion
	}
	if min != "" && versionLess(r.Header.Get("X-App-Version"), min) {
		writeError(w, http.StatusUpgradeRequired, "app_too_old")
		return false
	}
	return true
}

var platforms = map[string]bool{"ios": true, "android": true, "web": true}

// platformOf is the request's X-Platform when it is one the schema accepts, else NULL.
func platformOf(r *http.Request) pgtype.Text {
	p := r.Header.Get("X-Platform")
	return pgtype.Text{String: p, Valid: platforms[p]}
}

func (s *Server) verifyToken(r *http.Request) (pgtype.UUID, bool) {
	raw, found := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !found || raw == "" {
		return pgtype.UUID{}, false
	}
	tok, err := jwt.Parse(raw, s.keyfunc,
		jwt.WithValidMethods([]string{"ES256", "RS256"}),
		jwt.WithIssuer(s.issuer),
		jwt.WithAudience("authenticated"),
		jwt.WithExpirationRequired(),
	)
	if err != nil || !tok.Valid {
		return pgtype.UUID{}, false
	}
	sub, err := tok.Claims.GetSubject()
	if err != nil {
		return pgtype.UUID{}, false
	}
	id, err := uuid.Parse(sub)
	if err != nil {
		return pgtype.UUID{}, false
	}
	return pgtype.UUID{Bytes: id, Valid: true}, true
}

// versionLess compares dotted numeric versions; an unparseable version counts as oldest.
func versionLess(v, min string) bool {
	parse := func(s string) ([]int, bool) {
		if s == "" {
			return nil, false
		}
		parts := strings.Split(s, ".")
		out := make([]int, len(parts))
		for i, p := range parts {
			n, err := strconv.Atoi(p)
			if err != nil || n < 0 {
				return nil, false
			}
			out[i] = n
		}
		return out, true
	}
	a, ok := parse(v)
	if !ok {
		return true
	}
	b, _ := parse(min)
	for i := 0; i < max(len(a), len(b)); i++ {
		var x, y int
		if i < len(a) {
			x = a[i]
		}
		if i < len(b) {
			y = b[i]
		}
		if x != y {
			return x < y
		}
	}
	return false
}
