package app

import (
	"context"
	"errors"
	"log"
	"sync"
)

var ErrPoolStopped = errors.New("pool stopped")

type Job func(ctx context.Context) error

type Pool struct {
	size    int
	jobs    chan Job
	cancel  context.CancelFunc
	onError func(error)

	mu      sync.Mutex
	stopped bool
}

func NewPool(size, queue int, onError func(error)) *Pool {
	if onError == nil {
		onError = func(err error) { log.Printf("job failed: %v", err) }
	}
	return &Pool{size: size, jobs: make(chan Job, queue), onError: onError}
}

func (p *Pool) Start(ctx context.Context) {
	ctx, p.cancel = context.WithCancel(ctx)
	for i := 0; i < p.size; i++ {
		go p.worker(ctx)
	}
}

func (p *Pool) worker(ctx context.Context) {
	for job := range p.jobs {
		if err := job(ctx); err != nil {
			p.onError(err)
		}
	}
}

func (p *Pool) Submit(ctx context.Context, job Job) error {
	p.mu.Lock()
	stopped := p.stopped
	p.mu.Unlock()
	if stopped {
		return ErrPoolStopped
	}
	select {
	case p.jobs <- job:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Stop cancels running jobs and refuses new ones.
func (p *Pool) Stop(ctx context.Context) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.stopped {
		return nil
	}
	p.stopped = true
	if p.cancel != nil {
		p.cancel()
	}
	return nil
}

type Config struct {
	Workers int
	Queue   int
}

// Service owns the pool and rebuilds it when config is hot-reloaded (SIGHUP).
type Service struct {
	ctx  context.Context
	mu   sync.Mutex
	pool *Pool
}

func NewService(ctx context.Context, cfg Config) *Service {
	s := &Service{ctx: ctx}
	s.pool = NewPool(cfg.Workers, cfg.Queue, nil)
	s.pool.Start(ctx)
	return s
}

func (s *Service) Reload(cfg Config) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.pool.Stop(s.ctx); err != nil {
		return err
	}
	s.pool = NewPool(cfg.Workers, cfg.Queue, nil)
	s.pool.Start(s.ctx)
	return nil
}

func (s *Service) Submit(ctx context.Context, job Job) error {
	s.mu.Lock()
	p := s.pool
	s.mu.Unlock()
	return p.Submit(ctx, job)
}

func (s *Service) Shutdown(ctx context.Context) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.pool.Stop(ctx)
}
