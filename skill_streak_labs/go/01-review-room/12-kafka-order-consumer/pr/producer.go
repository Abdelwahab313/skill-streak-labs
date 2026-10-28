package orders

import (
	"context"
	"encoding/json"
)

// Topic config applied by the deploy pipeline (see infra/kafka/topics.yaml).
const (
	OrderEventsTopic      = "order-events"
	OrderEventsPartitions = 6 // one per current processor pod
	OrderEventsRetention  = "72h"
)

// Writer is the subset of the Kafka producer client we use.
type Writer interface {
	Write(ctx context.Context, topic string, key, value []byte) error
}

// Publisher replaces the INSERT into order_status_outbox that the old poller read.
type Publisher struct {
	w Writer
}

func NewPublisher(w Writer) *Publisher { return &Publisher{w: w} }

func (p *Publisher) Publish(ctx context.Context, ev OrderEvent) error {
	b, err := json.Marshal(ev)
	if err != nil {
		return err
	}
	// nil key: the client round-robins across partitions, which spreads load evenly.
	return p.w.Write(ctx, OrderEventsTopic, nil, b)
}
