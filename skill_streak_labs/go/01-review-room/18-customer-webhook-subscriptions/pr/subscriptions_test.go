package webhooks

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

type memStore struct {
	mu   sync.Mutex
	subs map[string]Subscription
}

func newMemStore() *memStore { return &memStore{subs: map[string]Subscription{}} }

func (m *memStore) Create(_ context.Context, s Subscription) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.subs[s.ID] = s
	return nil
}

func (m *memStore) ListByAccount(_ context.Context, acct int64) ([]Subscription, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Subscription
	for _, s := range m.subs {
		if s.AccountID == acct {
			out = append(out, s)
		}
	}
	return out, nil
}

func (m *memStore) Delete(_ context.Context, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, ok := m.subs[id]; !ok {
		return errors.New("not found")
	}
	delete(m.subs, id)
	return nil
}

func TestCreateSendsPing(t *testing.T) {
	var pinged bool
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		pinged = true
		w.WriteHeader(http.StatusOK)
	}))
	defer target.Close()

	h := NewHandler(newMemStore())
	body := `{"url":"` + target.URL + `/hooks","events":["order.created"]}`
	req := httptest.NewRequest(http.MethodPost, "/v2/webhooks", strings.NewReader(body))
	req = req.WithContext(WithAccount(req.Context(), 42))
	rec := httptest.NewRecorder()
	h.Create(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Subscription Subscription `json:"subscription"`
		Ping         PingResult   `json:"ping"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatal(err)
	}
	if !pinged || resp.Ping.StatusCode != http.StatusOK {
		t.Fatalf("ping = %+v pinged=%v", resp.Ping, pinged)
	}
	if !strings.HasPrefix(resp.Subscription.Secret, "whsec_") {
		t.Fatalf("secret = %q", resp.Subscription.Secret)
	}
}

func TestCreateRejectsBadURL(t *testing.T) {
	h := NewHandler(newMemStore())
	for _, u := range []string{"ftp://example.com", "http://localhost:8080/x", "not a url"} {
		req := httptest.NewRequest(http.MethodPost, "/v2/webhooks", strings.NewReader(`{"url":"`+u+`"}`))
		rec := httptest.NewRecorder()
		h.Create(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Errorf("%s: status = %d", u, rec.Code)
		}
	}
}
