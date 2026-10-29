// Package mail sends the owner's problem-report emails (014 FR-057,
// contracts/problem-api.md). The provider is any SMTP service the owner picks.
package mail

import (
	"context"
	"log"
	"time"

	"skillstreak/api/internal/config"
)

const Timeout = 5 * time.Second

type Message struct {
	From    string
	To      []string
	Subject string
	Body    string // plain text; any line ending is sent as CRLF
}

type Sender interface {
	Send(ctx context.Context, m Message) error
}

// OffSender is the sender when SMTP_HOST is unset: it logs and reports success.
type OffSender struct{}

func (OffSender) Send(_ context.Context, m Message) error {
	log.Printf("mail off: to %v: %s", m.To, m.Subject)
	return nil
}

func New(cfg config.Config) Sender {
	if cfg.SMTPHost == "" {
		return OffSender{}
	}
	return SMTPSender{
		Host:     cfg.SMTPHost,
		Port:     cfg.SMTPPort,
		User:     cfg.SMTPUser,
		Password: cfg.SMTPPassword,
		Timeout:  Timeout,
	}
}
