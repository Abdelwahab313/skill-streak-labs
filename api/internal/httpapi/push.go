package httpapi

import (
	"context"
	"errors"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"skillstreak/api/db/sqlc"
	learnerday "skillstreak/api/internal/day"
	"skillstreak/api/internal/push"
)

// The silent cancel (004 FR-009, contracts/api.md, ADR-0014): when a sync records a day
// done, the learner's other installs whose day it still is, before their reminder time,
// get a data-only push; one retry on a later sync, then the target's own sync takes over.

const (
	pushBatch       = 100
	maxPushAttempts = 2
	cancelTTL       = 6 * 60 * 60
)

// stillUseful: it is still learner day `today` in `zone` and the reminder minute has not
// passed there, both counted from the 04:00 day start.
func stillUseful(now time.Time, zone, today string, rem wireReminder) bool {
	loc, err := time.LoadLocation(zone)
	if err != nil {
		return false
	}
	local := now.In(loc)
	return rem.On && learnerday.LearnerDay(now, loc) == today &&
		learnerday.MinuteOfDay(local.Hour()*60+local.Minute()) < learnerday.MinuteOfDay(rem.Minute)
}

type pushJob struct {
	send     pgtype.UUID
	token    string
	day      string
	attempts int32
}

// cancelOthers runs after a sync's transaction. Failures are logged, never returned: the
// target install's own next sync cancels its reminder anyway (FR-006).
func (s *Server) cancelOthers(ctx context.Context, learner, install pgtype.UUID, doneDays []string, rem wireReminder) {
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
		msgs := make([]push.Message, len(batch))
		for i, j := range batch {
			msgs[i] = push.Message{
				To: j.token, Data: map[string]string{"kind": "day_done", "local_day": j.day},
				ContentAvailable: true, Priority: "high", TTL: cancelTTL,
			}
		}
		sendCtx, cancel := context.WithTimeout(ctx, push.Timeout)
		tickets, err := s.push.Send(sendCtx, msgs)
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

func (s *Server) updateSend(ctx context.Context, id pgtype.UUID, attempts int32, status, ticket string) {
	if err := s.q.UpdatePushSend(ctx, sqlc.UpdatePushSendParams{
		ID: id, Attempts: attempts, Status: status, Ticket: pgtype.Text{String: ticket, Valid: ticket != ""},
	}); err != nil {
		log.Printf("push update %s: %v", uuidString(id), err)
	}
}
