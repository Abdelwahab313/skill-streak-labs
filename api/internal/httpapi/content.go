package httpapi

import (
	"compress/gzip"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
)

// GET /v1/content/manifest and GET /v1/content/{bank_version}/tracks/{slug}
// (specs/1-mvp/012-web-client/contracts/content-api.md): public, version-free reads of the
// content.bundle rows that `bank.py publish` writes. No token, no version check, no CORS
// credentials: content is the same for every learner.

var (
	bankVersionRe = regexp.MustCompile(`^(cs-[0-9]{8}-[0-9]{4}-[a-z0-9-]+|draft-[0-9]+)$`)
	trackSlugRe   = regexp.MustCompile(`^[a-z][a-z0-9-]*$`)
)

type manifestTrack struct {
	Slug   string `json:"slug"`
	Cards  int32  `json:"cards"`
	Bytes  int32  `json:"bytes"`
	Sha256 string `json:"sha256"`
}

// currentVersion is the one bank_version content.bundle holds. ok is false after a 503
// (empty table, or two versions: a half publish that one transaction makes impossible) or a
// 500 has been written.
func (s *Server) currentVersion(w http.ResponseWriter, r *http.Request) (string, bool) {
	versions, err := s.q.BundleVersions(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "server_error")
		return "", false
	}
	if len(versions) != 1 {
		writeError(w, http.StatusServiceUnavailable, "content_unpublished")
		return "", false
	}
	return versions[0], true
}

func (s *Server) getManifest(w http.ResponseWriter, r *http.Request) {
	version, ok := s.currentVersion(w, r)
	if !ok {
		return
	}
	etag := `"` + version + `"`
	w.Header().Set("ETag", etag)
	w.Header().Set("Cache-Control", "no-cache")
	if r.Header.Get("If-None-Match") == etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	rows, err := s.q.BundleManifest(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	tracks := make([]manifestTrack, 0, len(rows))
	for _, row := range rows {
		tracks = append(tracks, manifestTrack{Slug: row.Track, Cards: row.CardCount, Bytes: row.Bytes, Sha256: row.Sha256})
	}
	writeJSON(w, http.StatusOK, map[string]any{"bank_version": version, "tracks": tracks})
}

func (s *Server) getTrackBundle(w http.ResponseWriter, r *http.Request) {
	version, slug := r.PathValue("bank_version"), r.PathValue("slug")
	if !bankVersionRe.MatchString(version) || !trackSlugRe.MatchString(slug) {
		writeError(w, http.StatusNotFound, "not_found")
		return
	}
	current, ok := s.currentVersion(w, r)
	if !ok {
		return
	}
	if version != current {
		writeJSON(w, http.StatusGone, map[string]string{"error": "version_gone", "bank_version": current})
		return
	}
	row, err := s.q.TrackBundle(r.Context(), slug)
	if errors.Is(err, pgx.ErrNoRows) {
		writeError(w, http.StatusNotFound, "not_found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	h := w.Header()
	etag := `"` + row.Sha256 + `"`
	h.Set("ETag", etag)
	h.Set("Cache-Control", "public, max-age=31536000, immutable")
	h.Add("Vary", "Accept-Encoding")
	if r.Header.Get("If-None-Match") == etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	h.Set("Content-Type", "application/json")
	if acceptsGzip(r) {
		h.Set("Content-Encoding", "gzip")
		w.WriteHeader(http.StatusOK)
		zw := gzip.NewWriter(w)
		_, _ = zw.Write([]byte(row.Body))
		_ = zw.Close()
		return
	}
	h.Set("Content-Length", strconv.Itoa(len(row.Body)))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(row.Body))
}

// acceptsGzip reads Accept-Encoding for a gzip token whose q, when given, is above zero.
func acceptsGzip(r *http.Request) bool {
	for _, enc := range strings.Split(r.Header.Get("Accept-Encoding"), ",") {
		name, params, _ := strings.Cut(strings.TrimSpace(enc), ";")
		if strings.TrimSpace(name) != "gzip" {
			continue
		}
		q := strings.TrimPrefix(strings.TrimSpace(params), "q=")
		if q == "" {
			return true
		}
		v, err := strconv.ParseFloat(q, 64)
		return err == nil && v > 0
	}
	return false
}
