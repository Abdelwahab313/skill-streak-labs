package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strconv"
	"sync"
	"testing"
	"time"
)

const (
	testPostHogKey     = "phx_test"
	testPostHogProject = "4242"
)

type bulkDeleteCall struct {
	DistinctIDs  []string
	DeleteEvents bool
	Auth         string
	ContentType  string
}

// fakePostHog serves the two private-API routes 005 uses: persons/bulk_delete and query.
type fakePostHog struct {
	*httptest.Server

	mu           sync.Mutex
	deleteStatus int
	deleteBody   string
	hang         time.Duration
	deletes      []bulkDeleteCall
	rows         [][]any
	queries      []string
}

func newFakePostHog(t *testing.T) *fakePostHog {
	t.Helper()
	f := &fakePostHog{deleteStatus: http.StatusAccepted, deleteBody: `{"persons_found":1,"persons_deleted":1,"events_queued_for_deletion":1,"deletion_errors":[]}`}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/projects/"+testPostHogProject+"/persons/bulk_delete/", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			DistinctIDs  []string `json:"distinct_ids"`
			DeleteEvents bool     `json:"delete_events"`
		}
		json.NewDecoder(r.Body).Decode(&body)
		f.mu.Lock()
		f.deletes = append(f.deletes, bulkDeleteCall{
			DistinctIDs: body.DistinctIDs, DeleteEvents: body.DeleteEvents,
			Auth: r.Header.Get("Authorization"), ContentType: r.Header.Get("Content-Type"),
		})
		status, reply, hang := f.deleteStatus, f.deleteBody, f.hang
		f.mu.Unlock()
		if hang > 0 {
			select {
			case <-time.After(hang):
			case <-r.Context().Done():
				return
			}
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		w.Write([]byte(reply))
	})
	mux.HandleFunc("POST /api/projects/"+testPostHogProject+"/query/", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+testPostHogKey {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		var body struct {
			Query struct {
				Kind  string `json:"kind"`
				Query string `json:"query"`
			} `json:"query"`
		}
		json.NewDecoder(r.Body).Decode(&body)
		f.mu.Lock()
		f.queries = append(f.queries, body.Query.Query)
		rows := f.rows
		f.mu.Unlock()
		limit, offset := pageOf(body.Query.Query)
		lo, hi := min(offset, len(rows)), min(offset+limit, len(rows))
		page := rows[lo:hi]
		if page == nil {
			page = [][]any{}
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{
			"columns": []string{"distinct_id", "event", "properties.local_day", "properties.done_at", "properties.time_zone", "properties.learner_id", "timestamp"},
			"results": page,
		})
	})
	f.Server = httptest.NewServer(mux)
	t.Cleanup(f.Close)
	return f
}

var pageRe = regexp.MustCompile(`LIMIT (\d+) OFFSET (\d+)`)

func pageOf(q string) (limit, offset int) {
	m := pageRe.FindStringSubmatch(q)
	if m == nil {
		return 1 << 30, 0
	}
	limit, _ = strconv.Atoi(m[1])
	offset, _ = strconv.Atoi(m[2])
	return limit, offset
}

func (f *fakePostHog) setDelete(status int, body string, hang time.Duration) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.deleteStatus, f.deleteBody, f.hang = status, body, hang
}

func (f *fakePostHog) setRows(rows [][]any) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.rows = rows
}

func (f *fakePostHog) deleteCalls() []bulkDeleteCall {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]bulkDeleteCall(nil), f.deletes...)
}

func (f *fakePostHog) queryCount() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.queries)
}
