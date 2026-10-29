package httpapi

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"skillstreak/api/internal/config"
	"skillstreak/api/internal/mail"
	"skillstreak/api/internal/testutil"
)

// 014 FR-057, SC-013, contracts/problem-api.md.

type fakeMail struct {
	mu   sync.Mutex
	msgs []mail.Message
	err  error
}

func (f *fakeMail) Send(_ context.Context, m mail.Message) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.msgs = append(f.msgs, m)
	return f.err
}

func (f *fakeMail) sent() []mail.Message {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]mail.Message(nil), f.msgs...)
}

const (
	reportCard   = "zz-report-L2-01-slices-q04"
	reportDraft  = "zz-report-L2-01-slices-q05"
	reportLesson = "zz-report-L2-01-slices"
)

// seedReportCard writes one track, lesson, verified question and draft question.
func seedReportCard(t *testing.T) {
	t.Helper()
	ctx := context.Background()
	stmts := []string{
		`INSERT INTO content.track (slug, sha256) VALUES ('zz-report', repeat('0', 64)) ON CONFLICT DO NOTHING`,
		`INSERT INTO content.lesson (id, track, domain, level, lesson_no, title, status, target_q, sha256)
		 VALUES ('` + reportLesson + `', 'zz-report', 'core', 'L2', 1, 'Slices', 'verified', 12, repeat('0', 64)) ON CONFLICT DO NOTHING`,
	}
	for i, id := range []string{reportCard, reportDraft} {
		status := []string{"verified", "draft"}[i]
		stmts = append(stmts, `INSERT INTO content.question (id, lesson_id, q_no, format, status, title, difficulty, source, last_verified, doc, sha256)
		 VALUES ('`+id+`', '`+reportLesson+`', `+[]string{"4", "5"}[i]+`, 'mcq', '`+status+`', 'Append aliasing', 2, 'go.dev/ref/spec', '2026-10-01',
		 '{"stem":[{"type":"p","text":"What does this print?"},{"type":"code","lang":"go","text":"fmt.Println(len(s))"},{"type":"ul","items":["one","two"]}]}', repeat('0', 64))
		 ON CONFLICT DO NOTHING`)
	}
	for _, q := range stmts {
		if _, err := testutil.Pool.Exec(ctx, q); err != nil {
			t.Fatalf("seed: %v", err)
		}
	}
}

func newReportAPI(t *testing.T) (http.Handler, *fakeSupabase, *Server, *fakeMail) {
	t.Helper()
	seedReportCard(t)
	h, f, s := newTestAPIConfig(t, config.Config{MailFrom: "reports@skillstreak.example", ReportTo: "owner@skillstreak.example"})
	fm := &fakeMail{}
	s.mail = fm
	return h, f, s, fm
}

type problemRow struct {
	note      string
	learner   *string
	emailedAt *time.Time
}

func problemRows(t *testing.T, install string) []problemRow {
	t.Helper()
	rows, err := testutil.Pool.Query(context.Background(),
		"SELECT note, learner_id::text, emailed_at FROM problem_report WHERE install_id = $1 ORDER BY id", install)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var out []problemRow
	for rows.Next() {
		var r problemRow
		if err := rows.Scan(&r.note, &r.learner, &r.emailedAt); err != nil {
			t.Fatal(err)
		}
		out = append(out, r)
	}
	return out
}

func report(t *testing.T, h http.Handler, token string, body any, opts ...reqOpt) response {
	t.Helper()
	opts = append([]reqOpt{withHeader("Content-Type", "application/json")}, opts...)
	return call(t, h, "POST", "/v1/report", token, body, opts...)
}

func reportBody(install, note string) map[string]any {
	return map[string]any{"card_id": reportCard, "bundle_version": "cs-20261028-1200-x", "note": note, "install_id": install}
}

func TestReport(t *testing.T) {
	h, f, _, fm := newReportAPI(t)

	t.Run("anonymous", func(t *testing.T) {
		install := newID()
		before := len(fm.sent())
		res := report(t, h, "", reportBody(install, "  Option C is also right since Go 1.22  "), withHeader("Fly-Client-IP", "10.0.0.1"))
		if res.status != http.StatusAccepted || string(res.raw) != "{}\n" {
			t.Fatalf("status %d %s", res.status, res.raw)
		}
		rows := problemRows(t, install)
		if len(rows) != 1 || rows[0].learner != nil || rows[0].emailedAt == nil || rows[0].note != "Option C is also right since Go 1.22" {
			t.Fatalf("rows %+v", rows)
		}
		msgs := fm.sent()[before:]
		if len(msgs) != 1 {
			t.Fatalf("%d emails, want 1", len(msgs))
		}
		m := msgs[0]
		if m.From != "reports@skillstreak.example" || len(m.To) != 1 || m.To[0] != "owner@skillstreak.example" {
			t.Errorf("envelope %q -> %q", m.From, m.To)
		}
		if m.Subject != "SkillStreak report: "+reportCard {
			t.Errorf("subject %q", m.Subject)
		}
		for _, want := range []string{reportCard, "zz-report", "Append aliasing", "What does this print?", "fmt.Println(len(s))", "- one", "Option C is also right since Go 1.22", " UTC"} {
			if !strings.Contains(m.Body, want) {
				t.Errorf("body lacks %q:\n%s", want, m.Body)
			}
		}
		if strings.Contains(m.Body, install) {
			t.Errorf("body carries the install id:\n%s", m.Body)
		}
	})

	t.Run("signed in", func(t *testing.T) {
		learner, install := newID(), newID()
		tok := signUp(t, h, f, learner, install)
		before := len(fm.sent())
		res := report(t, h, tok, reportBody(install, ""), withHeader("Fly-Client-IP", "10.0.0.2"))
		if res.status != http.StatusAccepted {
			t.Fatalf("status %d %s", res.status, res.raw)
		}
		rows := problemRows(t, install)
		if len(rows) != 1 || rows[0].learner == nil || *rows[0].learner != learner {
			t.Fatalf("rows %+v", rows)
		}
		msgs := fm.sent()[before:]
		if len(msgs) != 1 || !strings.Contains(msgs[0].Body, "(no note)") || strings.Contains(msgs[0].Body, learner) {
			t.Fatalf("emails %+v", msgs)
		}
	})

	t.Run("expired token is anonymous", func(t *testing.T) {
		learner, install := newID(), newID()
		signUp(t, h, f, learner, install)
		expired := f.token(t, learner, func(c jwt.MapClaims) { c["exp"] = time.Now().Add(-time.Hour).Unix() })
		res := report(t, h, expired, reportBody(install, "x"), withHeader("Fly-Client-IP", "10.0.0.3"))
		if res.status != http.StatusAccepted {
			t.Fatalf("status %d %s", res.status, res.raw)
		}
		if rows := problemRows(t, install); len(rows) != 1 || rows[0].learner != nil {
			t.Fatalf("rows %+v", rows)
		}
	})

	t.Run("token of a learner with no row is anonymous", func(t *testing.T) {
		install := newID()
		res := report(t, h, f.token(t, newID(), nil), reportBody(install, "x"), withHeader("Fly-Client-IP", "10.0.0.4"))
		if res.status != http.StatusAccepted {
			t.Fatalf("status %d %s", res.status, res.raw)
		}
		if rows := problemRows(t, install); len(rows) != 1 || rows[0].learner != nil {
			t.Fatalf("rows %+v", rows)
		}
	})

	t.Run("unknown or unverified card", func(t *testing.T) {
		for _, card := range []string{"zz-report-L2-01-slices-q09", reportDraft} {
			install := newID()
			b := reportBody(install, "x")
			b["card_id"] = card
			res := report(t, h, "", b, withHeader("Fly-Client-IP", "10.0.0.5"))
			if res.status != http.StatusUnprocessableEntity || res.errorCode() != "unknown_card" {
				t.Fatalf("%s: status %d %s", card, res.status, res.raw)
			}
			if rows := problemRows(t, install); len(rows) != 0 {
				t.Fatalf("%s stored %+v", card, rows)
			}
		}
	})

	t.Run("invalid fields", func(t *testing.T) {
		install := newID()
		long := reportBody(install, strings.Repeat("é", 1001))
		badCard := reportBody(install, "x")
		badCard["card_id"] = "Not An Id"
		badInstall := reportBody("not-a-uuid", "x")
		longVersion := reportBody(install, "x")
		longVersion["bundle_version"] = strings.Repeat("v", 65)
		missingCard := reportBody(install, "x")
		delete(missingCard, "card_id")
		for name, b := range map[string]any{"note 1001": long, "card pattern": badCard, "install": badInstall,
			"bundle_version 65": longVersion, "no card": missingCard, "malformed": []byte(`{"card_id":`)} {
			res := report(t, h, "", b, withHeader("Fly-Client-IP", "10.0.0.6"))
			if res.status != http.StatusBadRequest || res.errorCode() != "invalid" {
				t.Errorf("%s: status %d %s", name, res.status, res.raw)
			}
		}
		if rows := problemRows(t, install); len(rows) != 0 {
			t.Fatalf("stored %+v", rows)
		}
		ok := reportBody(install, strings.Repeat("é", 1000))
		if res := report(t, h, "", ok, withHeader("Fly-Client-IP", "10.0.0.6")); res.status != http.StatusAccepted {
			t.Errorf("a 1,000-character note: status %d %s", res.status, res.raw)
		}
	})

	t.Run("size and media type", func(t *testing.T) {
		big := reportBody(newID(), "x")
		big["bundle_version"] = strings.Repeat("v", 5000)
		if res := report(t, h, "", big, withHeader("Fly-Client-IP", "10.0.0.7")); res.status != http.StatusRequestEntityTooLarge || res.errorCode() != "too_large" {
			t.Errorf("4 KiB+ body: status %d %s", res.status, res.raw)
		}
		res := call(t, h, "POST", "/v1/report", "", reportBody(newID(), "x"), withHeader("Content-Type", "text/plain"), withHeader("Fly-Client-IP", "10.0.0.7"))
		if res.status != http.StatusUnsupportedMediaType || res.errorCode() != "unsupported_media_type" {
			t.Errorf("text/plain: status %d %s", res.status, res.raw)
		}
	})

	t.Run("eleventh in an hour is limited", func(t *testing.T) {
		install := newID()
		for i := 1; i <= 11; i++ {
			res := report(t, h, "", reportBody(install, "x"), withHeader("Fly-Client-IP", "10.0.0.8"))
			want := http.StatusAccepted
			if i == 11 {
				want = http.StatusTooManyRequests
			}
			if res.status != want {
				t.Fatalf("call %d: status %d %s", i, res.status, res.raw)
			}
			if i == 11 && res.errorCode() != "rate_limited" {
				t.Fatalf("call 11 error %q", res.errorCode())
			}
		}
		if rows := problemRows(t, install); len(rows) != 10 {
			t.Fatalf("%d rows, want 10", len(rows))
		}
		if res := report(t, h, "", reportBody(install, "x"), withHeader("Fly-Client-IP", "10.0.0.9")); res.status != http.StatusAccepted {
			t.Fatalf("another client: status %d", res.status)
		}
	})

	t.Run("failing sender keeps the row", func(t *testing.T) {
		fm.mu.Lock()
		fm.err = errors.New("554 rejected")
		fm.mu.Unlock()
		defer func() { fm.mu.Lock(); fm.err = nil; fm.mu.Unlock() }()
		install := newID()
		res := report(t, h, "", reportBody(install, "x"), withHeader("Fly-Client-IP", "10.0.0.10"))
		if res.status != http.StatusAccepted {
			t.Fatalf("status %d %s", res.status, res.raw)
		}
		if rows := problemRows(t, install); len(rows) != 1 || rows[0].emailedAt != nil {
			t.Fatalf("rows %+v", rows)
		}
	})

	t.Run("CORS preflight", func(t *testing.T) {
		h, _, _ := newTestAPIConfig(t, config.Config{WebOrigin: "https://app.example"})
		res := call(t, h, "OPTIONS", "/v1/report", "", nil, withHeader("Origin", "https://app.example"), withHeader("Access-Control-Request-Method", "POST"))
		if res.status != http.StatusNoContent || res.header.Get("Access-Control-Allow-Origin") != "https://app.example" {
			t.Fatalf("preflight %d %v", res.status, res.header)
		}
	})
}

func TestReportDeletedLearnerKeepsReport(t *testing.T) {
	h, f, _, _ := newReportAPI(t)
	learner, install := newID(), newID()
	tok := signUp(t, h, f, learner, install)
	if res := report(t, h, tok, reportBody(install, "x"), withHeader("Fly-Client-IP", "10.0.1.1")); res.status != http.StatusAccepted {
		t.Fatalf("status %d", res.status)
	}
	if res := call(t, h, "DELETE", "/v1/me", tok, nil); res.status != http.StatusNoContent {
		t.Fatalf("DELETE /v1/me: %d %s", res.status, res.raw)
	}
	if rows := problemRows(t, install); len(rows) != 1 || rows[0].learner != nil {
		t.Fatalf("rows after deletion %+v", rows)
	}
}
