package webhooks

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"strconv"
	"time"
)

// defaultSecret is used when WEBHOOK_SECRET is not set (e.g. local development).
const defaultSecret = "whsec_3f9a1c7e2b8d4f60a1e5c9b7d2f8a4e6"

// Event represents an incoming webhook event from the payment provider.
type Event struct {
	ID        string          `json:"id"`
	Type      string          `json:"type"`
	CreatedAt int64           `json:"created_at"`
	Data      json.RawMessage `json:"data"`
}

// Receiver handles incoming webhook HTTP requests.
type Receiver struct {
	secret []byte
	pool   *WorkerPool
}

// NewReceiver creates a new Receiver with the given worker pool.
func NewReceiver(pool *WorkerPool) *Receiver {
	secret := os.Getenv("WEBHOOK_SECRET")
	if secret == "" {
		secret = defaultSecret
	}
	return &Receiver{secret: []byte(secret), pool: pool}
}

// ServeHTTP implements http.Handler.
func (rc *Receiver) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Read the request body
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "failed to read body", http.StatusBadRequest)
		return
	}
	log.Printf("received webhook: %s", string(body))

	// Parse the event
	var payload map[string]any
	if err := json.Unmarshal(body, &payload); err != nil {
		http.Error(w, "invalid JSON", http.StatusBadRequest)
		return
	}

	// Verify the signature to ensure the webhook is authentic
	signature := r.Header.Get("X-Provider-Signature")
	timestamp := r.Header.Get("X-Provider-Timestamp")
	if !rc.verifySignature(payload, timestamp, signature) {
		http.Error(w, "invalid signature", http.StatusUnauthorized)
		return
	}

	var event Event
	if err := json.Unmarshal(body, &event); err != nil {
		http.Error(w, "invalid event", http.StatusBadRequest)
		return
	}

	// Enqueue the event for asynchronous processing so we respond quickly
	rc.pool.Submit(event)

	// Acknowledge receipt
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"received":true}`))
}

// verifySignature checks the HMAC-SHA256 signature of the payload.
func (rc *Receiver) verifySignature(payload map[string]any, timestamp, signature string) bool {
	if _, err := strconv.ParseInt(timestamp, 10, 64); err != nil {
		return false
	}

	// Normalize the payload to ensure consistent signature computation
	normalized, err := json.Marshal(payload)
	if err != nil {
		return false
	}

	mac := hmac.New(sha256.New, rc.secret)
	mac.Write([]byte(timestamp + "."))
	mac.Write(normalized)
	expected := hex.EncodeToString(mac.Sum(nil))

	return expected == signature
}

// Sign computes the signature for a payload. Useful for tests and tooling.
func Sign(secret []byte, timestamp time.Time, body []byte) (string, string) {
	ts := strconv.FormatInt(timestamp.Unix(), 10)
	mac := hmac.New(sha256.New, secret)
	mac.Write([]byte(ts + "."))
	mac.Write(body)
	return ts, hex.EncodeToString(mac.Sum(nil))
}
