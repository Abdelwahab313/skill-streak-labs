package httpapi

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"skillstreak/api/internal/config"
	"skillstreak/api/internal/testutil"
	"slices"
	"testing"
)

// 012 contracts/content-api.md: the two content routes serve content.bundle rows.

const testVersion = "cs-20260930-1200-test"

func trackBody(version, slug string, n int) string {
	cards := make([]string, n)
	for i := range cards {
		cards[i] = `{"id":"` + slug + `-q` + string(rune('1'+i)) + `","stem":"what — why"}`
	}
	return `{"version":"` + version + `","bank_version":"` + version + `","tracks":["` + slug + `"],"cards":[` + bytes.NewBufferString("").String() + joinStrings(cards) + `]}`
}

func joinStrings(s []string) string {
	out := ""
	for i, x := range s {
		if i > 0 {
			out += ","
		}
		out += x
	}
	return out
}

// loadBundle writes one content.bundle row (and its track) the way bank.py does; the rows
// are removed when the test ends.
func loadBundle(t *testing.T, version, slug string, held bool, body string) {
	t.Helper()
	ctx := context.Background()
	if _, err := testutil.Pool.Exec(ctx, "INSERT INTO content.track (slug, held, sha256) VALUES ($1, $2, repeat('0', 64)) ON CONFLICT (slug) DO UPDATE SET held = excluded.held", slug, held); err != nil {
		t.Fatal(err)
	}
	var doc struct {
		Cards []json.RawMessage `json:"cards"`
	}
	if err := json.Unmarshal([]byte(body), &doc); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256([]byte(body))
	if _, err := testutil.Pool.Exec(ctx, `INSERT INTO content.bundle (track, bank_version, body, sha256, bytes, card_count) VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (track) DO UPDATE SET bank_version = excluded.bank_version, body = excluded.body, sha256 = excluded.sha256, bytes = excluded.bytes, card_count = excluded.card_count`,
		slug, version, body, hex.EncodeToString(sum[:]), len(body), len(doc.Cards)); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { testutil.Pool.Exec(ctx, "DELETE FROM content.bundle WHERE track = $1", slug) })
}

func sha256Hex(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}

func TestContent(t *testing.T) {
	h, _ := newTestAPI(t, "")
	goBody, linuxBody := trackBody(testVersion, "go", 2), trackBody(testVersion, "linux", 3)
	loadBundle(t, testVersion, "go", false, goBody)
	loadBundle(t, testVersion, "linux", false, linuxBody)
	loadBundle(t, testVersion, "sre", true, trackBody(testVersion, "sre", 1))
	manifest, goURL := "/v1/content/manifest", "/v1/content/"+testVersion+"/tracks/go"

	t.Run("manifest lists the non-held tracks in slug order", func(t *testing.T) {
		res := call(t, h, "GET", manifest, "", nil)
		if res.status != http.StatusOK {
			t.Fatalf("got %d %s", res.status, res.raw)
		}
		var m struct {
			BankVersion string `json:"bank_version"`
			Tracks      []struct {
				Slug   string `json:"slug"`
				Cards  int    `json:"cards"`
				Bytes  int    `json:"bytes"`
				Sha256 string `json:"sha256"`
			} `json:"tracks"`
		}
		if err := json.Unmarshal(res.raw, &m); err != nil {
			t.Fatal(err)
		}
		if m.BankVersion != testVersion || len(m.Tracks) != 2 {
			t.Fatalf("manifest %s", res.raw)
		}
		if m.Tracks[0].Slug != "go" || m.Tracks[0].Cards != 2 || m.Tracks[0].Bytes != len(goBody) || m.Tracks[0].Sha256 != sha256Hex(goBody) {
			t.Errorf("go entry %+v", m.Tracks[0])
		}
		if m.Tracks[1].Slug != "linux" || m.Tracks[1].Cards != 3 || m.Tracks[1].Bytes != len(linuxBody) {
			t.Errorf("linux entry %+v", m.Tracks[1])
		}
		for k, want := range map[string]string{"ETag": `"` + testVersion + `"`, "Cache-Control": "no-cache", "Content-Type": "application/json"} {
			if got := res.header.Get(k); got != want {
				t.Errorf("%s = %q, want %q", k, got, want)
			}
		}
		res = call(t, h, "GET", manifest, "", nil, withHeader("If-None-Match", `"`+testVersion+`"`))
		if res.status != http.StatusNotModified || len(res.raw) != 0 {
			t.Errorf("If-None-Match: got %d %q, want 304 and no body", res.status, res.raw)
		}
		res = call(t, h, "GET", manifest, "", nil, withHeader("If-None-Match", `"cs-20260101-0000-old"`))
		if res.status != http.StatusOK {
			t.Errorf("stale If-None-Match: got %d", res.status)
		}
	})

	t.Run("track bundle is the row's bytes, identity or gzip", func(t *testing.T) {
		res := call(t, h, "GET", goURL, "", nil)
		if res.status != http.StatusOK || string(res.raw) != goBody {
			t.Fatalf("identity: got %d %q", res.status, res.raw)
		}
		for k, want := range map[string]string{"ETag": `"` + sha256Hex(goBody) + `"`, "Cache-Control": "public, max-age=31536000, immutable", "Content-Type": "application/json", "Content-Encoding": ""} {
			if got := res.header.Get(k); got != want {
				t.Errorf("%s = %q, want %q", k, got, want)
			}
		}
		if !slices.Contains(res.header.Values("Vary"), "Accept-Encoding") {
			t.Errorf("Vary %v lacks Accept-Encoding", res.header.Values("Vary"))
		}

		res = call(t, h, "GET", goURL, "", nil, withHeader("Accept-Encoding", "gzip, deflate, br"))
		if res.status != http.StatusOK || res.header.Get("Content-Encoding") != "gzip" {
			t.Fatalf("gzip: got %d %q", res.status, res.header.Get("Content-Encoding"))
		}
		zr, err := gzip.NewReader(bytes.NewReader(res.raw))
		if err != nil {
			t.Fatal(err)
		}
		plain, err := io.ReadAll(zr)
		if err != nil || string(plain) != goBody {
			t.Errorf("gunzipped body differs: %v %q", err, plain)
		}
		if res.header.Get("ETag") != `"`+sha256Hex(goBody)+`"` || !slices.Contains(res.header.Values("Vary"), "Accept-Encoding") {
			t.Errorf("gzip headers: ETag %q Vary %v", res.header.Get("ETag"), res.header.Values("Vary"))
		}

		res = call(t, h, "GET", goURL, "", nil, withHeader("If-None-Match", `"`+sha256Hex(goBody)+`"`))
		if res.status != http.StatusNotModified || len(res.raw) != 0 {
			t.Errorf("If-None-Match: got %d %q", res.status, res.raw)
		}
	})

	t.Run("404 for unknown, held and malformed slugs and versions", func(t *testing.T) {
		for _, path := range []string{
			"/v1/content/" + testVersion + "/tracks/rust",
			"/v1/content/" + testVersion + "/tracks/sre",
			"/v1/content/" + testVersion + "/tracks/Go",
			"/v1/content/" + testVersion + "/tracks/1go",
			"/v1/content/v1/tracks/go",
			"/v1/content/" + testVersion + "/tracks/go/extra",
		} {
			res := call(t, h, "GET", path, "", nil)
			if res.status != http.StatusNotFound || (res.errorCode() != "not_found" && res.errorCode() != "") {
				t.Errorf("%s: got %d %s", path, res.status, res.raw)
			}
		}
	})

	t.Run("410 names the current version for a stale one", func(t *testing.T) {
		for _, old := range []string{"cs-20260101-0000-old", "draft-1790000000"} {
			res := call(t, h, "GET", "/v1/content/"+old+"/tracks/go", "", nil)
			if res.status != http.StatusGone || res.errorCode() != "version_gone" || res.body["bank_version"] != testVersion {
				t.Errorf("%s: got %d %s", old, res.status, res.raw)
			}
		}
	})

	t.Run("no token, no version check", func(t *testing.T) {
		h, _, _ := newTestAPIConfig(t, config.Config{MinAppVersion: "9.9.9", MinWebVersion: "9.9.9"})
		for _, path := range []string{manifest, goURL} {
			res := call(t, h, "GET", path, "", nil, withVersion("0.0.1"), withPlatform("web"))
			if res.status != http.StatusOK {
				t.Errorf("%s as web 0.0.1: got %d", path, res.status)
			}
			res = call(t, h, "GET", path, "", nil, withVersion(""), withPlatform("android"), withHeader("Authorization", "Bearer junk"))
			if res.status != http.StatusOK {
				t.Errorf("%s with junk token and no version: got %d", path, res.status)
			}
		}
	})

	t.Run("503 while the table holds two versions", func(t *testing.T) {
		loadBundle(t, "cs-20260930-1300-half", "linux", false, trackBody("cs-20260930-1300-half", "linux", 3))
		for _, path := range []string{manifest, goURL} {
			res := call(t, h, "GET", path, "", nil)
			if res.status != http.StatusServiceUnavailable || res.errorCode() != "content_unpublished" {
				t.Errorf("%s: got %d %s", path, res.status, res.raw)
			}
		}
		loadBundle(t, testVersion, "linux", false, linuxBody)
	})
}

func TestContentUnpublished(t *testing.T) {
	h, _ := newTestAPI(t, "")
	if _, err := testutil.Pool.Exec(context.Background(), "DELETE FROM content.bundle"); err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{"/v1/content/manifest", "/v1/content/" + testVersion + "/tracks/go"} {
		res := call(t, h, "GET", path, "", nil)
		if res.status != http.StatusServiceUnavailable || res.errorCode() != "content_unpublished" {
			t.Errorf("%s on an empty table: got %d %s", path, res.status, res.raw)
		}
	}
}
