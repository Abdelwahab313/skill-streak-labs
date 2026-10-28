package orders

import (
	"context"
	"encoding/json"
	"log"
	"time"
)

// Message is what the Kafka client hands us for each record.
type Message struct {
	Topic     string
	Partition int
	Offset    int64
	Key       []byte
	Value     []byte
}

// Reader is the subset of the Kafka consumer-group client we use.
type Reader interface {
	Fetch(ctx context.Context) (Message, error)
	Commit(ctx context.Context, m Message) error
}

type OrderEvent struct {
	OrderID    string `json:"order_id"`
	Status     string `json:"status"` // created | paid | shipped | cancelled
	CustomerID string `json:"customer_id"`
	Email      string `json:"email"`
	TotalCents int64  `json:"total_cents"`
}

type Mailer interface {
	SendOrderUpdate(ctx context.Context, email, orderID, status string) error
}

type Store interface {
	ApplyStatus(ctx context.Context, orderID, status string) error
}

type Processor struct {
	reader  Reader
	mailer  Mailer
	store   Store
	workers chan struct{}
	backoff time.Duration
}

func NewProcessor(r Reader, m Mailer, s Store, concurrency int) *Processor {
	return &Processor{
		reader:  r,
		mailer:  m,
		store:   s,
		workers: make(chan struct{}, concurrency),
		backoff: time.Second,
	}
}

// Run consumes until ctx is cancelled. Each pod runs one Processor; scale by
// adding pods (one per partition) and by raising concurrency per pod.
func (p *Processor) Run(ctx context.Context) error {
	for {
		msg, err := p.reader.Fetch(ctx)
		if err != nil {
			if ctx.Err() != nil {
				return nil
			}
			log.Printf("fetch: %v", err)
			continue
		}
		if err := p.reader.Commit(ctx, msg); err != nil {
			log.Printf("commit offset %d: %v", msg.Offset, err)
		}

		p.workers <- struct{}{}
		go func(m Message) {
			defer func() { <-p.workers }()
			p.process(m)
		}(msg)
	}
}

func (p *Processor) process(m Message) {
	ctx := context.Background()
	for attempt := 1; ; attempt++ {
		err := p.handle(ctx, m)
		if err == nil {
			return
		}
		log.Printf("order message offset=%d attempt=%d: %v", m.Offset, attempt, err)
		time.Sleep(p.backoff)
	}
}

func (p *Processor) handle(ctx context.Context, m Message) error {
	var ev OrderEvent
	if err := json.Unmarshal(m.Value, &ev); err != nil {
		return err
	}
	if err := p.store.ApplyStatus(ctx, ev.OrderID, ev.Status); err != nil {
		return err
	}
	return p.mailer.SendOrderUpdate(ctx, ev.Email, ev.OrderID, ev.Status)
}
