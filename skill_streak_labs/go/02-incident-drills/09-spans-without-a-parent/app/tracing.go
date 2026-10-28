package app

import (
	"context"
	"fmt"
	"sync"
	"sync/atomic"
	"time"
)

type Span struct {
	TraceID  string
	SpanID   string
	ParentID string
	Name     string
	Start    time.Time
	End      time.Time
	tracer   *Tracer
}

// Tracer is a minimal in-memory stand-in for an OpenTelemetry TracerProvider + exporter.
type Tracer struct {
	seq      atomic.Int64
	mu       sync.Mutex
	finished []Span
}

func NewTracer() *Tracer { return &Tracer{} }

type spanKey struct{}

func SpanFromContext(ctx context.Context) (*Span, bool) {
	s, ok := ctx.Value(spanKey{}).(*Span)
	return s, ok
}

func (t *Tracer) newID(prefix string) string {
	return fmt.Sprintf("%s%04d", prefix, t.seq.Add(1))
}

// Start begins a child of the span in ctx, or a new root span if ctx has none.
func (t *Tracer) Start(ctx context.Context, name string) (context.Context, *Span) {
	s := &Span{Name: name, SpanID: t.newID("s"), Start: time.Now(), tracer: t}
	if parent, ok := SpanFromContext(ctx); ok {
		s.TraceID = parent.TraceID
		s.ParentID = parent.SpanID
	} else {
		s.TraceID = t.newID("t")
	}
	return context.WithValue(ctx, spanKey{}, s), s
}

func (s *Span) Finish() {
	s.End = time.Now()
	s.tracer.mu.Lock()
	defer s.tracer.mu.Unlock()
	s.tracer.finished = append(s.tracer.finished, *s)
}

func (t *Tracer) Finished() []Span {
	t.mu.Lock()
	defer t.mu.Unlock()
	return append([]Span(nil), t.finished...)
}

func (t *Tracer) ByName(name string) (Span, bool) {
	for _, s := range t.Finished() {
		if s.Name == name {
			return s, true
		}
	}
	return Span{}, false
}

// Dispatcher runs fire-and-forget work after the request has been answered.
type Dispatcher struct {
	base    context.Context
	timeout time.Duration
	wg      sync.WaitGroup
}

func NewDispatcher(base context.Context, timeout time.Duration) *Dispatcher {
	return &Dispatcher{base: base, timeout: timeout}
}

func (d *Dispatcher) Go(name string, task func(ctx context.Context) error) {
	d.wg.Add(1)
	go func() {
		defer d.wg.Done()
		ctx, cancel := context.WithTimeout(d.base, d.timeout)
		defer cancel()
		if err := task(ctx); err != nil {
			fmt.Printf("background task %s failed: %v\n", name, err)
		}
	}()
}

func (d *Dispatcher) Wait() { d.wg.Wait() }
