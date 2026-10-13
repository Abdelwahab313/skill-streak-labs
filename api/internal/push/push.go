package push

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"time"

	"skillstreak/api/internal/config"
)

const (
	ExpoURL = "https://exp.host/--/api/v2/push/send"
	Timeout = 5 * time.Second
)

type Message struct {
	To               string            `json:"to"`
	Data             map[string]string `json:"data"`
	ContentAvailable bool              `json:"_contentAvailable"`
	Priority         string            `json:"priority"`
	TTL              int               `json:"ttl"`
}

type Ticket struct {
	Status  string `json:"status"`
	ID      string `json:"id"`
	Message string `json:"message"`
	Details struct {
		Error string `json:"error"`
	} `json:"details"`
}

// Sender sends up to the caller's batch size of messages and returns one ticket per
// message, in order.
type Sender interface {
	Send(ctx context.Context, msgs []Message) ([]Ticket, error)
}

type ExpoSender struct {
	URL    string
	Token  string // EXPO_ACCESS_TOKEN; empty sends no Authorization header
	Client *http.Client
}

func (e ExpoSender) Send(ctx context.Context, msgs []Message) ([]Ticket, error) {
	body, err := json.Marshal(msgs)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, e.URL, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	if e.Token != "" {
		req.Header.Set("Authorization", "Bearer "+e.Token)
	}
	res, err := e.Client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("expo push %d: %s", res.StatusCode, truncate(raw))
	}
	var out struct {
		Data []Ticket `json:"data"`
	}
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	if len(out.Data) != len(msgs) {
		return nil, fmt.Errorf("expo push: %d tickets for %d messages", len(out.Data), len(msgs))
	}
	return out.Data, nil
}

// OffSender is PUSH_PROVIDER=off for local development: it logs and reports success.
type OffSender struct{}

func (OffSender) Send(_ context.Context, msgs []Message) ([]Ticket, error) {
	tickets := make([]Ticket, len(msgs))
	for i, m := range msgs {
		log.Printf("push off: %s %v", m.To, m.Data)
		tickets[i] = Ticket{Status: "ok", ID: "off"}
	}
	return tickets, nil
}

func New(cfg config.Config) Sender {
	if cfg.PushProvider == "off" {
		return OffSender{}
	}
	return ExpoSender{URL: ExpoURL, Token: cfg.ExpoAccessToken, Client: &http.Client{Timeout: Timeout}}
}

func truncate(b []byte) string {
	if len(b) > 200 {
		return string(b[:200]) + "…"
	}
	return string(b)
}
