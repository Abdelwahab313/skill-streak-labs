package httpapi

import (
	"bytes"
	"context"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"net/url"
	"skillstreak/api/internal/testutil"
	"strings"
	"testing"
)

// POST /v1/beta/signup (specs/1-mvp/007-static-site/contracts/api.md): the SC-004 cases.

const testSiteURL = "http://site.test"

type betaOpt func(*http.Request)

func fromAddr(addr string) betaOpt { return func(r *http.Request) { r.RemoteAddr = addr } }

func forwardedFor(v string) betaOpt {
	return func(r *http.Request) { r.Header.Set("X-Forwarded-For", v) }
}

func contentType(v string) betaOpt { return func(r *http.Request) { r.Header.Set("Content-Type", v) } }

// postBeta sends a browser-style form post: no token, no app headers.
func postBeta(t *testing.T, h http.Handler, body string, opts ...betaOpt) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest("POST", "/v1/beta/signup", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.RemoteAddr = "198.51.100.7:40000"
	for _, o := range opts {
		o(req)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func form(email, source, website string) string {
	v := url.Values{}
	v.Set("email", email)
	if source != "" {
		v.Set("source", source)
	}
	v.Set("website", website)
	return v.Encode()
}

func betaRows(t *testing.T, email string) int {
	t.Helper()
	var n int
	if err := testutil.Pool.QueryRow(context.Background(), "SELECT count(*) FROM beta_signup WHERE email = $1", email).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func betaSource(t *testing.T, email string) *string {
	t.Helper()
	var s *string
	if err := testutil.Pool.QueryRow(context.Background(), "SELECT source FROM beta_signup WHERE email = $1", email).Scan(&s); err != nil {
		t.Fatal(err)
	}
	return s
}

func wantRedirect(t *testing.T, rec *httptest.ResponseRecorder, location string) {
	t.Helper()
	if rec.Code != http.StatusSeeOther || rec.Header().Get("Location") != location {
		t.Errorf("got %d %q, want 303 %q", rec.Code, rec.Header().Get("Location"), location)
	}
}

func TestBeta(t *testing.T) {
	done := testSiteURL + "/beta/done"
	oops := testSiteURL + "/beta?error=1"
	uniq := func(local string) string { return local + "-" + newID()[:8] + "@example.com" }

	t.Run("valid email is stored once across three submits, lower-cased", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		email := uniq("someone")
		mixed := strings.ToUpper(email[:1]) + strings.TrimSuffix(email[1:], "@example.com") + "@Example.com"
		for i := range 3 {
			wantRedirect(t, postBeta(t, h, form("  "+mixed+" ", "", "")), done)
			if n := betaRows(t, email); n != 1 {
				t.Fatalf("after submit %d: %d rows for %s, want 1", i+1, n, email)
			}
		}
	})

	t.Run("invalid email redirects to the error URL with no row", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		for i, bad := range []string{"nope", "a@b", "two@at@signs.example", "@example.com", "x@.", strings.Repeat("a", 250) + "@b.cd"} {
			// One address per request: the limiter counts invalid submits too.
			wantRedirect(t, postBeta(t, h, form(bad, "", ""), fromAddr(fmt.Sprintf("192.0.2.%d:1", 100+i))), oops)
			if n := betaRows(t, strings.ToLower(bad)); n != 0 {
				t.Errorf("%q stored", bad)
			}
		}
	})

	t.Run("honeypot filled answers like success and stores nothing", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		email := uniq("bot")
		wantRedirect(t, postBeta(t, h, form(email, "", "x")), done)
		if n := betaRows(t, email); n != 0 {
			t.Errorf("honeypot submit stored a row")
		}
	})

	t.Run("sixth request in a minute from one X-Forwarded-For is dropped", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		var emails []string
		for i := range 6 {
			email := uniq(fmt.Sprintf("xff%d", i))
			emails = append(emails, email)
			wantRedirect(t, postBeta(t, h, form(email, "", ""), forwardedFor("203.0.113.9, 10.0.0.1"), fromAddr(fmt.Sprintf("10.0.0.%d:1", i+1))), done)
		}
		for i, email := range emails {
			want := 1
			if i == 5 {
				want = 0
			}
			if n := betaRows(t, email); n != want {
				t.Errorf("request %d: %d rows, want %d", i+1, n, want)
			}
		}
	})

	t.Run("sixth request in a minute from one Fly-Client-IP is dropped whatever X-Forwarded-For says", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		var emails []string
		for i := range 6 {
			email := uniq(fmt.Sprintf("fly%d", i))
			emails = append(emails, email)
			fly := func(r *http.Request) { r.Header.Set("Fly-Client-IP", "203.0.113.50") }
			wantRedirect(t, postBeta(t, h, form(email, "", ""), fly, forwardedFor(fmt.Sprintf("198.18.0.%d, 203.0.113.50", i+1))), done)
		}
		for i, email := range emails {
			want := 1
			if i == 5 {
				want = 0
			}
			if n := betaRows(t, email); n != want {
				t.Errorf("request %d: %d rows, want %d", i+1, n, want)
			}
		}
	})

	t.Run("sixth request in a minute from one socket address is dropped", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		var emails []string
		for i := range 6 {
			email := uniq(fmt.Sprintf("sock%d", i))
			emails = append(emails, email)
			wantRedirect(t, postBeta(t, h, form(email, "", ""), fromAddr("192.0.2.44:5000")), done)
		}
		for i, email := range emails {
			want := 1
			if i == 5 {
				want = 0
			}
			if n := betaRows(t, email); n != want {
				t.Errorf("request %d: %d rows, want %d", i+1, n, want)
			}
		}
	})

	t.Run("source is stored only when it is a slug", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		junk, team := uniq("junk"), uniq("team")
		wantRedirect(t, postBeta(t, h, form(junk, "Team!", "")), done)
		if s := betaSource(t, junk); s != nil {
			t.Errorf("junk source stored as %q, want NULL", *s)
		}
		wantRedirect(t, postBeta(t, h, form(team, "team", "")), done)
		if s := betaSource(t, team); s == nil || *s != "team" {
			t.Errorf("source = %v, want team", s)
		}
	})

	t.Run("oversized body is 413 and a wrong content type is 415", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		big := form(uniq("big"), "", "") + "&pad=" + strings.Repeat("x", 5*1024)
		if rec := postBeta(t, h, big); rec.Code != http.StatusRequestEntityTooLarge {
			t.Errorf("5 KiB body: got %d, want 413", rec.Code)
		}
		if rec := postBeta(t, h, `{"email":"x@y.example"}`, contentType("application/json")); rec.Code != http.StatusUnsupportedMediaType {
			t.Errorf("json body: got %d, want 415", rec.Code)
		}
	})

	t.Run("the request log carries no email, no address and no source", func(t *testing.T) {
		h, _ := newTestAPI(t, "")
		var buf bytes.Buffer
		prev := log.Writer()
		log.SetOutput(&buf)
		email := uniq("quiet")
		postBeta(t, h, form(email, "team", ""), forwardedFor("203.0.113.77"), fromAddr("192.0.2.99:1"))
		postBeta(t, h, form("nope", "", ""), fromAddr("192.0.2.99:1"))
		log.SetOutput(prev)
		out := buf.String()
		for _, secret := range []string{email, "nope", "203.0.113.77", "192.0.2.99", "team"} {
			if strings.Contains(out, secret) {
				t.Errorf("log line contains %q:\n%s", secret, out)
			}
		}
		if !strings.Contains(out, "beta signup") {
			t.Errorf("no beta signup log line:\n%s", out)
		}
	})

	t.Run("the table has no address, agent or learner column", func(t *testing.T) {
		rows, err := testutil.Pool.Query(context.Background(), `SELECT column_name FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = 'beta_signup'`)
		if err != nil {
			t.Fatal(err)
		}
		defer rows.Close()
		for rows.Next() {
			var c string
			rows.Scan(&c)
			for _, bad := range []string{"ip", "addr", "agent", "learner"} {
				if strings.Contains(c, bad) {
					t.Errorf("column %q looks like %s", c, bad)
				}
			}
		}
	})
}
