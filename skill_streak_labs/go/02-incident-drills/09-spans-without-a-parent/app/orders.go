package app

import (
	"context"
	"errors"
	"sync"
)

type Order struct {
	ID            string
	CustomerEmail string
	TotalCents    int64
}

type Mailer interface {
	Send(ctx context.Context, to, subject string) error
}

type AuditLog interface {
	Record(ctx context.Context, event, ref string) error
}

type OrderService struct {
	tracer *Tracer
	bg     *Dispatcher
	mailer Mailer
	audit  AuditLog

	mu     sync.Mutex
	orders map[string]Order
}

func NewOrderService(tr *Tracer, bg *Dispatcher, m Mailer, a AuditLog) *OrderService {
	return &OrderService{tracer: tr, bg: bg, mailer: m, audit: a, orders: map[string]Order{}}
}

func (s *OrderService) CreateOrder(ctx context.Context, o Order) error {
	ctx, span := s.tracer.Start(ctx, "orders.create")
	defer span.Finish()

	if o.ID == "" || o.TotalCents <= 0 {
		return errors.New("invalid order")
	}

	_, dbSpan := s.tracer.Start(ctx, "db.insert_order")
	s.mu.Lock()
	s.orders[o.ID] = o
	s.mu.Unlock()
	dbSpan.Finish()

	s.bg.Go("email.order_confirmation", func(ctx context.Context) error {
		ctx, span := s.tracer.Start(ctx, "email.send")
		defer span.Finish()
		return s.mailer.Send(ctx, o.CustomerEmail, "Your order "+o.ID+" is confirmed")
	})
	s.bg.Go("audit.order_created", func(ctx context.Context) error {
		ctx, span := s.tracer.Start(ctx, "audit.write")
		defer span.Finish()
		return s.audit.Record(ctx, "order.created", o.ID)
	})
	return nil
}
