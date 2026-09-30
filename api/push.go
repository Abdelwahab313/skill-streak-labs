package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"skillstreak/api/db/sqlc"
)

// The silent cancel (004 FR-009, contracts/api.md, ADR-0014): when a sync records a day
// done, the learner's other installs whose day it still is, before their reminder time,
// get a data-only push; one retry on a later sync, then the target's own sync takes over.

const (
	expoPushURL     = "https://exp.host/--/api/v2/push/send"
	pushTimeout     = 5 * time.Second
	pushBatch       = 100
	maxPushAttempts = 2
	cancelTTL       = 6 * 60 * 60
)

type pushMessage struct {
	To               string            `json:"to"`
	Data             map[string]string `json:"data"`
	ContentAvailable bool              `json:"_contentAvailable"`
	Priority         string            `json:"priority"`
	TTL              int               `json:"ttl"`
}

type pushTicket struct {
	Status  string `json:"status"`
	ID      string `json:"id"`
	Message string `json:"message"`
	Details struct {
		Error string `json:"error"`
	} `json:"details"`
}

// pushSender sends up to pushBatch messages and returns one ticket per message, in order.
type pushSender interface {
	send(ctx context.Context, msgs []pushMessage) ([]pushTicket, error)
}

type expoSender struct {
	url    string
	token  string // EXPO_ACCESS_TOKEN; empty sends no Authorization header
	client *http.Client
}

func (e expoSender) send(ctx context.Context, msgs []pushMessage) ([]pushTicket, error) {
	body, err := json.Marshal(msgs)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, e.url, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	if e.token != "" {
		req.Header.Set("Authorization", "Bearer "+e.token)
	}
	res, err := e.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("expo push %d: %s", res.StatusCode, truncate(raw))
	}
	var out struct {
		Data []pushTicket `json:"data"`
	}
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	if len(out.Data) != len(msgs) {
		return nil, fmt.Errorf("expo push: %d tickets for %d messages", len(out.Data), len(msgs))
	}
	return out.Data, nil
}

// offSender is PUSH_PROVIDER=off for local development: it logs and reports success.
type offSender struct{}

func (offSender) send(_ context.Context, msgs []pushMessage) ([]pushTicket, error) {
	tickets := make([]pushTicket, len(msgs))
	for i, m := range msgs {
		log.Printf("push off: %s %v", m.To, m.Data)
		tickets[i] = pushTicket{Status: "ok", ID: "off"}
	}
	return tickets, nil
}

func newPushSender(cfg config) pushSender {
	if cfg.PushProvider == "off" {
		return offSender{}
	}
	return expoSender{url: expoPushURL, token: cfg.ExpoAccessToken, client: &http.Client{Timeout: pushTimeout}}
}

// stillUseful: it is still `day` in `zone` and the reminder minute has not passed there.
func stillUseful(now time.Time, zone, day string, rem wireReminder) bool {
	loc, err := time.LoadLocation(zone)
	if err != nil {
		return false
	}
	local := now.In(loc)
	return rem.On && local.Format(time.DateOnly) == day && local.Hour()*60+local.Minute() < rem.Minute
}

type pushJob struct {
	send     pgtype.UUID
	token    string
	day      string
	attempts int32
}

// cancelOthers runs after a sync's transaction. Failures are logged, never returned: the
// target install's own next sync cancels its reminder anyway (FR-006).
func (s *server) cancelOthers(ctx context.Context, learner, install pgtype.UUID, doneDays []string, rem wireReminder) {
	now := s.now()
	var jobs []pushJob

	if err := s.q.ObsoletePushSends(ctx, install); err != nil {
		log.Printf("push obsolete %s: %v", uuidString(install), err)
	}
	pending, err := s.q.PendingPushSends(ctx, learner)
	if err != nil {
		log.Printf("push pending %s: %v", uuidString(learner), err)
	}
	for _, p := range pending {
		pday := dayString(p.LocalDay)
		if !stillUseful(now, p.TimeZone, pday, rem) {
			s.updateSend(ctx, p.ID, p.Attempts, "obsolete", "")
			continue
		}
		if p.Attempts < maxPushAttempts {
			jobs = append(jobs, pushJob{send: p.ID, token: p.Token, day: pday, attempts: p.Attempts})
		}
	}

	for _, doneDay := range doneDays {
		d, ok := day(doneDay)
		if !ok {
			continue
		}
		targets, err := s.q.CancelTargets(ctx, sqlc.CancelTargetsParams{LearnerID: learner, InstallID: install, LocalDay: d})
		if err != nil {
			log.Printf("push targets %s: %v", uuidString(learner), err)
			continue
		}
		for _, t := range targets {
			if !stillUseful(now, t.TimeZone, doneDay, rem) {
				continue
			}
			id, err := s.q.InsertPushSend(ctx, sqlc.InsertPushSendParams{
				ID: pgtype.UUID{Bytes: uuid.New(), Valid: true}, InstallID: t.InstallID, LocalDay: d,
			})
			if errors.Is(err, pgx.ErrNoRows) {
				continue // already attempted for this install and day
			}
			if err != nil {
				log.Printf("push send row %s: %v", uuidString(t.InstallID), err)
				continue
			}
			jobs = append(jobs, pushJob{send: id, token: t.Token, day: doneDay})
		}
	}

	for start := 0; start < len(jobs); start += pushBatch {
		batch := jobs[start:min(start+pushBatch, len(jobs))]
		msgs := make([]pushMessage, len(batch))
		for i, j := range batch {
			msgs[i] = pushMessage{
				To: j.token, Data: map[string]string{"kind": "day_done", "local_day": j.day},
				ContentAvailable: true, Priority: "high", TTL: cancelTTL,
			}
		}
		sendCtx, cancel := context.WithTimeout(ctx, pushTimeout)
		tickets, err := s.push.send(sendCtx, msgs)
		cancel()
		for i, j := range batch {
			attempts := j.attempts + 1
			switch {
			case err != nil:
				log.Printf("push send: %v", err)
				s.updateSend(ctx, j.send, attempts, retryStatus(attempts), "")
			case tickets[i].Status == "ok":
				s.updateSend(ctx, j.send, attempts, "sent", tickets[i].ID)
			case tickets[i].Details.Error == "DeviceNotRegistered":
				if err := s.q.DisablePushToken(ctx, j.token); err != nil {
					log.Printf("push disable: %v", err)
				}
				s.updateSend(ctx, j.send, attempts, "failed", "")
			default:
				log.Printf("push ticket error: %s %s", tickets[i].Details.Error, tickets[i].Message)
				s.updateSend(ctx, j.send, attempts, retryStatus(attempts), "")
			}
		}
	}
}

func retryStatus(attempts int32) string {
	if attempts < maxPushAttempts {
		return "pending"
	}
	return "failed"
}

func (s *server) updateSend(ctx context.Context, id pgtype.UUID, attempts int32, status, ticket string) {
	if err := s.q.UpdatePushSend(ctx, sqlc.UpdatePushSendParams{
		ID: id, Attempts: attempts, Status: status, Ticket: pgtype.Text{String: ticket, Valid: ticket != ""},
	}); err != nil {
		log.Printf("push update %s: %v", uuidString(id), err)
	}
}
