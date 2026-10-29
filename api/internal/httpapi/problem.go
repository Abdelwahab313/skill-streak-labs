package httpapi

// POST /v1/report (014 FR-057, contracts/problem-api.md): a learner reports a problem with
// a card. Optional sign-in, no version check. The row is stored first, then the owner is
// emailed; a failed email is logged and the learner still gets 202.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"mime"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"skillstreak/api/db/sqlc"
	"skillstreak/api/internal/mail"
)

const (
	problemMaxBody    = 4096
	problemLimit      = 10
	problemWindow     = time.Hour
	problemMaxNote    = 1000
	problemMaxVersion = 64
)

// The content.question id CHECK (00002_content.sql).
var problemCardRe = regexp.MustCompile(`^[a-z][a-z0-9-]*-(L[1-4]|BR)-[0-9]{2}-[a-z0-9-]+-q[0-9]{2}$`)

func (s *Server) postReport(w http.ResponseWriter, r *http.Request) {
	if mt, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || mt != "application/json" {
		writeError(w, http.StatusUnsupportedMediaType, "unsupported_media_type")
		return
	}
	if !s.problems.allow(clientKey(r), s.now()) {
		writeError(w, http.StatusTooManyRequests, "rate_limited")
		return
	}
	var req struct {
		CardID        string  `json:"card_id"`
		BundleVersion *string `json:"bundle_version"`
		Note          string  `json:"note"`
		InstallID     string  `json:"install_id"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, problemMaxBody)).Decode(&req); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			writeError(w, http.StatusRequestEntityTooLarge, "too_large")
			return
		}
		writeError(w, http.StatusBadRequest, "invalid")
		return
	}
	note := strings.TrimSpace(req.Note)
	install, okInstall := parseUUID(req.InstallID)
	var version pgtype.Text
	if req.BundleVersion != nil {
		version = pgtype.Text{String: *req.BundleVersion, Valid: true}
	}
	if !problemCardRe.MatchString(req.CardID) || !okInstall ||
		utf8.RuneCountInString(note) > problemMaxNote || utf8.RuneCountInString(version.String) > problemMaxVersion {
		writeError(w, http.StatusBadRequest, "invalid")
		return
	}

	ctx := r.Context()
	card, err := s.q.ProblemCard(ctx, req.CardID)
	if errors.Is(err, pgx.ErrNoRows) {
		writeError(w, http.StatusUnprocessableEntity, "unknown_card")
		return
	}
	if err != nil {
		log.Printf("problem card %s: %v", req.CardID, err)
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	learner, _ := s.verifyToken(r) // missing, invalid or expired: anonymous
	row, err := s.q.InsertProblemReport(ctx, sqlc.InsertProblemReportParams{
		CardID: req.CardID, BundleVersion: version, Note: note, InstallID: install, LearnerID: learner,
	})
	if err != nil {
		log.Printf("problem report insert: %v", err)
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}

	mctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), mail.Timeout)
	defer cancel()
	msg := mail.Message{
		From:    s.mailFrom,
		To:      []string{s.reportTo},
		Subject: "SkillStreak report: " + card.ID,
		Body:    problemEmail(card, note, row.CreatedAt.Time),
	}
	if err := s.mail.Send(mctx, msg); err != nil {
		log.Printf("problem report %d: mail: %v", row.ID, err)
	} else if err := s.q.MarkProblemEmailed(ctx, row.ID); err != nil {
		log.Printf("problem report %d: mark emailed: %v", row.ID, err)
	}
	writeJSON(w, http.StatusAccepted, struct{}{})
}

// problemEmail is the owner's plain-text email. It never carries the install id, the
// learner id or any address of the learner.
func problemEmail(card sqlc.ProblemCardRow, note string, at time.Time) string {
	if note == "" {
		note = "(no note)"
	}
	return fmt.Sprintf("Card: %s\nTrack: %s\nTitle: %s\nTime: %s\n\nStem:\n%s\n\nNote:\n%s\n",
		card.ID, card.Track, card.Title, at.UTC().Format("2006-01-02 15:04:05 UTC"), blocksText(card.Stem), note)
}

// blocksText renders content Blocks (content/SCHEMA.md "Shape") as plain text.
func blocksText(raw []byte) string {
	var blocks []struct {
		Type   string     `json:"type"`
		Text   string     `json:"text"`
		Items  []string   `json:"items"`
		Header []string   `json:"header"`
		Rows   [][]string `json:"rows"`
	}
	if err := json.Unmarshal(raw, &blocks); err != nil {
		return "(stem unreadable)"
	}
	parts := make([]string, 0, len(blocks))
	for _, b := range blocks {
		switch b.Type {
		case "ul":
			lines := make([]string, len(b.Items))
			for i, it := range b.Items {
				lines[i] = "- " + it
			}
			parts = append(parts, strings.Join(lines, "\n"))
		case "table":
			lines := []string{strings.Join(b.Header, " | ")}
			for _, row := range b.Rows {
				lines = append(lines, strings.Join(row, " | "))
			}
			parts = append(parts, strings.Join(lines, "\n"))
		default: // p, code
			parts = append(parts, strings.TrimRight(b.Text, "\n"))
		}
	}
	return strings.Join(parts, "\n\n")
}
