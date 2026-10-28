package inventory

import (
	"errors"
	"time"
)

type Clock interface {
	Now() time.Time
}

type State string

const (
	StateReserved  State = "reserved"
	StateConfirmed State = "confirmed"
	StateCancelled State = "cancelled"
	StateExpired   State = "expired"
)

// Stock invariant: Supplied == Available + Reserved + Sold.
type Stock struct {
	Supplied  int64
	Available int64
	Reserved  int64
	Sold      int64
}

type Item struct {
	SKU string
	Qty int64
}

var (
	ErrInvalidQuantity    = errors.New("inventory: quantity must be positive")
	ErrUnknownSKU         = errors.New("inventory: unknown sku")
	ErrInsufficientStock  = errors.New("inventory: insufficient stock")
	ErrUnknownReservation = errors.New("inventory: unknown reservation")
	ErrInvalidTransition  = errors.New("inventory: invalid state transition")
	ErrExpired            = errors.New("inventory: reservation expired")
)

var errNotImplemented = errors.New("not implemented")

type Service struct{}

// New returns a service whose reservations expire ttl after creation (0 = never).
func New(clock Clock, ttl time.Duration) *Service { return &Service{} }

// Stage 1

func (s *Service) AddStock(sku string, qty int64) error          { return errNotImplemented }
func (s *Service) Stock(sku string) (Stock, error)               { return Stock{}, errNotImplemented }
func (s *Service) Reserve(sku string, qty int64) (string, error) { return "", errNotImplemented }

// Stage 2

func (s *Service) Confirm(id string) error        { return errNotImplemented }
func (s *Service) Cancel(id string) error         { return errNotImplemented }
func (s *Service) State(id string) (State, error) { return "", errNotImplemented }

// Stage 3

func (s *Service) ReserveMany(items []Item) (string, error) { return "", errNotImplemented }

// Stage 4

func (s *Service) ExpireDue() int { return 0 }
