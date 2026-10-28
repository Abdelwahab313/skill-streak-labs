package notify

import (
	"context"
	"errors"
	"time"
)

// Provider delivers one notification to one device token (APNs/FCM stand-in).
// Return an error wrapping ErrInvalidToken for a permanently dead token; any
// other error is transient.
type Provider interface {
	Send(ctx context.Context, token string, n Notification) error
}

type Clock interface {
	Now() time.Time
	Sleep(ctx context.Context, d time.Duration) error
}

type Notification struct {
	ID        string
	UserID    string
	Category  string
	Body      string
	CreatedAt time.Time
	TTL       time.Duration // 0 = never expires
}

type Config struct {
	Concurrency int           // max in-flight provider calls per Send call; <=0 means 1
	MaxAttempts int           // provider attempts per device; <=0 means 1
	BaseBackoff time.Duration // delay before retry k (1-based) is in [Base*2^(k-1), 1.5*Base*2^(k-1)]
}

// Report counts outcomes per device token.
type Report struct {
	Delivered int
	Failed    int // permanent error or attempts exhausted
	Skipped   int // opted out or cancelled
	Expired   int // TTL passed before delivery
}

var (
	ErrInvalidArgument = errors.New("notify: invalid argument")
	ErrUnknownToken    = errors.New("notify: unknown token")
	ErrInvalidToken    = errors.New("notify: provider rejected token permanently")
	ErrCancelled       = errors.New("notify: notification cancelled")
)

var errNotImplemented = errors.New("not implemented")

type Service struct{}

func New(p Provider, c Clock, cfg Config) *Service { return &Service{} }

// Stage 1

func (s *Service) RegisterDevice(userID, token string) error { return errNotImplemented }
func (s *Service) UnregisterDevice(token string) error       { return errNotImplemented }
func (s *Service) Devices(userID string) []string            { return nil }

func (s *Service) Send(ctx context.Context, n Notification) (Report, error) {
	return Report{}, errNotImplemented
}

func (s *Service) SendToUsers(ctx context.Context, userIDs []string, n Notification) (Report, error) {
	return Report{}, errNotImplemented
}

// Stage 2

func (s *Service) SetPreference(userID, category string, enabled bool) {}
func (s *Service) Cancel(notificationID string)                        {}
