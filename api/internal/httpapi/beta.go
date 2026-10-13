package httpapi

// POST /v1/beta/signup (specs/1-mvp/007-static-site/contracts/api.md): a browser form
// post from the static site. No token, no app headers, no version check; it answers with
// redirects to SITE_URL, never JSON, except for 413, 415 and 500.

import (
	"errors"
	"log"
	"mime"
	"net"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"

	"skillstreak/api/db/sqlc"
)

const (
	betaMaxBody = 4096
	betaLimit   = 5
	betaWindow  = time.Minute
)

var betaSourceRe = regexp.MustCompile(`^[a-z0-9-]{1,32}$`)

// limiter counts hits per client key over a sliding window, in memory only. Keys are
// never written anywhere else.
type limiter struct {
	mu     sync.Mutex
	limit  int
	window time.Duration
	hits   map[string][]time.Time
}

func newLimiter(limit int, window time.Duration) *limiter {
	return &limiter{limit: limit, window: window, hits: map[string][]time.Time{}}
}

// allow prunes hits older than the window for every key, then records this hit and
// reports whether key is still within the limit.
func (l *limiter) allow(key string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	cut := now.Add(-l.window)
	for k, ts := range l.hits {
		i := 0
		for i < len(ts) && !ts[i].After(cut) {
			i++
		}
		switch {
		case i == len(ts):
			delete(l.hits, k)
		case i > 0:
			l.hits[k] = ts[i:]
		}
	}
	ts := l.hits[key]
	if len(ts) >= l.limit {
		return false
	}
	l.hits[key] = append(ts, now)
	return true
}

// clientKey is Fly-Client-IP when present (Fly's proxy sets it; the first X-Forwarded-For
// value is whatever the client sent), else the first X-Forwarded-For value, else the socket
// address without its port.
func clientKey(r *http.Request) string {
	if fly := strings.TrimSpace(r.Header.Get("Fly-Client-IP")); fly != "" {
		return fly
	}
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		first, _, _ := strings.Cut(xff, ",")
		if first = strings.TrimSpace(first); first != "" {
			return first
		}
	}
	if host, _, err := net.SplitHostPort(r.RemoteAddr); err == nil {
		return host
	}
	return r.RemoteAddr
}

// betaEmail trims and lower-cases raw and applies FR-011: 3–254 characters, exactly one
// @, at least one dot after it.
func betaEmail(raw string) (string, bool) {
	email := strings.ToLower(strings.TrimSpace(raw))
	at := strings.Index(email, "@")
	if len(email) < 3 || len(email) > 254 || strings.Count(email, "@") != 1 || at == 0 {
		return "", false
	}
	domain := email[at+1:]
	if !strings.Contains(domain, ".") || strings.HasSuffix(domain, ".") {
		return "", false
	}
	return email, true
}

func (s *Server) betaRedirect(w http.ResponseWriter, r *http.Request, outcome, path string) {
	log.Printf("beta signup: %s", outcome)
	http.Redirect(w, r, s.siteURL+path, http.StatusSeeOther)
}

func (s *Server) postBetaSignup(w http.ResponseWriter, r *http.Request) {
	if mt, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || mt != "application/x-www-form-urlencoded" {
		writeError(w, http.StatusUnsupportedMediaType, "unsupported_media_type")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, betaMaxBody)
	if err := r.ParseForm(); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			writeError(w, http.StatusRequestEntityTooLarge, "too_large")
			return
		}
		s.betaRedirect(w, r, "invalid", "/beta?error=1")
		return
	}
	if r.PostForm.Get("website") != "" {
		s.betaRedirect(w, r, "dropped", "/beta/done")
		return
	}
	if !s.beta.allow(clientKey(r), time.Now()) {
		s.betaRedirect(w, r, "limited", "/beta/done")
		return
	}
	email, ok := betaEmail(r.PostForm.Get("email"))
	if !ok {
		s.betaRedirect(w, r, "invalid", "/beta?error=1")
		return
	}
	var source pgtype.Text
	if src := r.PostForm.Get("source"); betaSourceRe.MatchString(src) {
		source = pgtype.Text{String: src, Valid: true}
	}
	n, err := s.q.InsertBetaSignup(r.Context(), sqlc.InsertBetaSignupParams{Email: email, Source: source})
	if err != nil {
		// Only the error class: a Postgres message could echo the row.
		code := "unknown"
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) {
			code = pgErr.Code
		}
		log.Printf("beta signup: database error %s", code)
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	outcome := "stored"
	if n == 0 {
		outcome = "duplicate"
	}
	s.betaRedirect(w, r, outcome, "/beta/done")
}
