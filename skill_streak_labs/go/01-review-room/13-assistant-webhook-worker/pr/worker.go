package webhooks

import (
	"context"
	"log"
	"time"
)

// Handler processes a single webhook event.
type Handler func(ctx context.Context, event Event) error

// WorkerPool processes webhook events concurrently with automatic retries.
type WorkerPool struct {
	queue      chan Event
	handler    Handler
	workers    int
	maxRetries int
	retryDelay time.Duration
}

// NewWorkerPool creates a new WorkerPool.
func NewWorkerPool(workers int, handler Handler) *WorkerPool {
	return &WorkerPool{
		queue:      make(chan Event, 1000),
		handler:    handler,
		workers:    workers,
		maxRetries: 5,
		retryDelay: time.Second,
	}
}

// Start launches the worker goroutines.
func (p *WorkerPool) Start() {
	for i := 0; i < p.workers; i++ {
		go p.worker(i)
	}
}

// Submit adds an event to the queue. If the queue is full, the event is
// submitted in a background goroutine so the HTTP handler never blocks.
func (p *WorkerPool) Submit(event Event) {
	select {
	case p.queue <- event:
	default:
		go func() {
			p.queue <- event
		}()
	}
}

// Stop stops all workers.
func (p *WorkerPool) Stop() {
	close(p.queue)
}

// worker processes events from the queue.
func (p *WorkerPool) worker(id int) {
	for event := range p.queue {
		p.processWithRetry(id, event)
	}
}

// processWithRetry processes an event, retrying on failure.
func (p *WorkerPool) processWithRetry(workerID int, event Event) {
	ctx := context.Background()
	var err error
	for attempt := 0; attempt <= p.maxRetries; attempt++ {
		err = p.handler(ctx, event)
		if err == nil {
			log.Printf("worker %d: processed event %s (%s)", workerID, event.ID, event.Type)
			return
		}
		log.Printf("worker %d: error processing event %s, attempt %d: %v", workerID, event.ID, attempt+1, err)
		time.Sleep(p.retryDelay)
	}
	log.Printf("worker %d: giving up on event %s after %d attempts: %v", workerID, event.ID, p.maxRetries+1, err)
}
