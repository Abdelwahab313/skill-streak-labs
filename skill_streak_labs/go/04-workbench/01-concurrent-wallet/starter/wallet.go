package wallet

import "errors"

type Currency string

const (
	USD Currency = "USD"
	EUR Currency = "EUR"
	GBP Currency = "GBP"
)

// Money is an amount in minor units (cents) of one currency.
type Money struct {
	Amount   int64
	Currency Currency
}

var (
	ErrInvalidAmount     = errors.New("wallet: amount must be positive")
	ErrInvalidCurrency   = errors.New("wallet: currency must be set")
	ErrInsufficientFunds = errors.New("wallet: insufficient funds")
	ErrWalletNotFound    = errors.New("wallet: not found")
	ErrWalletExists      = errors.New("wallet: already exists")
	ErrSameWallet        = errors.New("wallet: source and destination are the same")
	ErrUnknownRate       = errors.New("wallet: no exchange rate")
)

var errNotImplemented = errors.New("not implemented")

type Service struct{}

func New() *Service { return &Service{} }

// Stage 1

func (s *Service) Create(id string) error                 { return errNotImplemented }
func (s *Service) Deposit(id string, amount int64) error  { return errNotImplemented }
func (s *Service) Withdraw(id string, amount int64) error { return errNotImplemented }
func (s *Service) Balance(id string) (int64, error)       { return 0, errNotImplemented }

// Stage 2

func (s *Service) Transfer(from, to string, amount int64) error { return errNotImplemented }

// Stage 4

func (s *Service) DepositIn(id string, m Money) error              { return errNotImplemented }
func (s *Service) WithdrawIn(id string, m Money) error             { return errNotImplemented }
func (s *Service) BalanceIn(id string, c Currency) (int64, error)  { return 0, errNotImplemented }
func (s *Service) TransferIn(from, to string, m Money) error       { return errNotImplemented }
func (s *Service) SetRate(from, to Currency, num, den int64) error { return errNotImplemented }
func (s *Service) Convert(id string, m Money, to Currency) (Money, error) {
	return Money{}, errNotImplemented
}
