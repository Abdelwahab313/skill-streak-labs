package payments

import (
	"context"
	"errors"
)

type Status string

const (
	StatusCreated    Status = "created"
	StatusAuthorized Status = "authorized"
	StatusCaptured   Status = "captured"
	StatusRefunded   Status = "refunded"
	StatusVoided     Status = "voided"
	StatusFailed     Status = "failed"
)

type Payment struct {
	ID         string
	MerchantID string
	Amount     int64 // minor units
	Currency   string
	Captured   int64
	Refunded   int64
	Status     Status
	ChargeID   string // PSP charge, set once captured through Charge
}

// PSP is the external payment processor. Charge returns an error wrapping
// ErrDeclined for a definitive decline; any other error means the outcome is
// unknown (the card may or may not have been charged).
type PSP interface {
	Charge(ctx context.Context, req PSPCharge) (chargeID string, err error)
	Lookup(ctx context.Context, merchantID, idempotencyKey string) (chargeID string, found bool, err error)
}

type PSPCharge struct {
	MerchantID     string
	IdempotencyKey string
	Amount         int64
	Currency       string
}

type ChargeRequest struct {
	MerchantID     string
	IdempotencyKey string
	Amount         int64
	Currency       string
}

type ChargeResponse struct {
	PaymentID string
	ChargeID  string
	Status    Status
	Amount    int64
}

// Event is an outbox row. Seq is a global, strictly increasing commit order.
type Event struct {
	ID        string
	PaymentID string
	Type      string // payment.authorized | payment.captured | payment.refunded | payment.voided | payment.failed
	Seq       int64
}

type Config struct {
	// CommitHook runs inside every state-change commit, before anything is
	// applied. A non-nil error aborts the commit: no state change, no event.
	CommitHook func(p Payment) error
}

var (
	ErrInvalidArgument      = errors.New("payments: invalid argument")
	ErrInvalidAmount        = errors.New("payments: amount must be positive")
	ErrNotFound             = errors.New("payments: payment not found")
	ErrInvalidTransition    = errors.New("payments: invalid state transition")
	ErrRefundExceedsCapture = errors.New("payments: refund exceeds captured amount")
	ErrIdempotencyMismatch  = errors.New("payments: idempotency key reused with a different request")
	ErrDeclined             = errors.New("payments: card declined")
)

var errNotImplemented = errors.New("not implemented")

type Processor struct{}

func New(psp PSP, cfg Config) *Processor { return &Processor{} }

// Stage 1

func (p *Processor) Create(merchantID string, amount int64, currency string) (Payment, error) {
	return Payment{}, errNotImplemented
}
func (p *Processor) Get(id string) (Payment, error)       { return Payment{}, errNotImplemented }
func (p *Processor) Authorize(id string) (Payment, error) { return Payment{}, errNotImplemented }
func (p *Processor) Capture(id string) (Payment, error)   { return Payment{}, errNotImplemented }
func (p *Processor) Void(id string) (Payment, error)      { return Payment{}, errNotImplemented }
func (p *Processor) Fail(id string) (Payment, error)      { return Payment{}, errNotImplemented }
func (p *Processor) Refund(id string, amount int64) (Payment, error) {
	return Payment{}, errNotImplemented
}

// Stage 2 + 3

func (p *Processor) Charge(ctx context.Context, req ChargeRequest) (ChargeResponse, error) {
	return ChargeResponse{}, errNotImplemented
}

// Stage 4

func (p *Processor) Pending() []Event { return nil }

func (p *Processor) Relay(ctx context.Context, publish func(Event) error) (int, error) {
	return 0, errNotImplemented
}
