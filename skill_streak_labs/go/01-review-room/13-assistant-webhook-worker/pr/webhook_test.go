package webhooks

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

func TestWebhookIsProcessed(t *testing.T) {
	var mu sync.Mutex
	var got []string
	done := make(chan struct{}, 1)

	pool := NewWorkerPool(2, func(ctx context.Context, e Event) error {
		mu.Lock()
		got = append(got, e.ID)
		mu.Unlock()
		done <- struct{}{}
		return nil
	})
	pool.Start()
	defer pool.Stop()

	t.Setenv("WEBHOOK_SECRET", "test-secret")
	rc := NewReceiver(pool)

	body, _ := json.Marshal(map[string]any{"id": "evt_1", "type": "charge.succeeded", "created_at": 1700000000, "data": map[string]any{"amount": 1200}})
	ts, sig := Sign([]byte("test-secret"), time.Now(), body)

	req := httptest.NewRequest(http.MethodPost, "/webhooks/provider", bytes.NewReader(body))
	req.Header.Set("X-Provider-Timestamp", ts)
	req.Header.Set("X-Provider-Signature", sig)
	rec := httptest.NewRecorder()
	rc.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("event not processed")
	}
	mu.Lock()
	defer mu.Unlock()
	if len(got) != 1 || got[0] != "evt_1" {
		t.Fatalf("got %v", got)
	}
}

func TestInvalidSignatureRejected(t *testing.T) {
	pool := NewWorkerPool(1, func(ctx context.Context, e Event) error { return nil })
	t.Setenv("WEBHOOK_SECRET", "test-secret")
	rc := NewReceiver(pool)

	body := []byte(`{"id":"evt_2","type":"charge.failed"}`)
	req := httptest.NewRequest(http.MethodPost, "/webhooks/provider", bytes.NewReader(body))
	req.Header.Set("X-Provider-Timestamp", "1700000000")
	req.Header.Set("X-Provider-Signature", "deadbeef")
	rec := httptest.NewRecorder()
	rc.ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d", rec.Code)
	}
}
