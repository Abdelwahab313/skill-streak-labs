package app

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
)

func TestPool_ProcessesSubmittedJobs(t *testing.T) {
	p := NewPool(4, 16, nil)
	p.Start(context.Background())

	var done atomic.Int64
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(1)
		if err := p.Submit(context.Background(), func(context.Context) error {
			defer wg.Done()
			done.Add(1)
			return nil
		}); err != nil {
			t.Fatal(err)
		}
	}
	wg.Wait()
	if done.Load() != 20 {
		t.Fatalf("done = %d, want 20", done.Load())
	}
	if err := p.Stop(context.Background()); err != nil {
		t.Fatal(err)
	}
}

func TestPool_ReportsJobErrors(t *testing.T) {
	errCh := make(chan error, 1)
	p := NewPool(1, 1, func(err error) { errCh <- err })
	p.Start(context.Background())
	boom := errors.New("boom")
	_ = p.Submit(context.Background(), func(context.Context) error { return boom })
	if got := <-errCh; !errors.Is(got, boom) {
		t.Fatalf("got %v", got)
	}
	_ = p.Stop(context.Background())
}

func TestPool_RejectsAfterStop(t *testing.T) {
	p := NewPool(1, 1, nil)
	p.Start(context.Background())
	_ = p.Stop(context.Background())
	if err := p.Submit(context.Background(), func(context.Context) error { return nil }); !errors.Is(err, ErrPoolStopped) {
		t.Fatalf("err = %v, want ErrPoolStopped", err)
	}
}

func TestService_ReloadKeepsAcceptingJobs(t *testing.T) {
	s := NewService(context.Background(), Config{Workers: 2, Queue: 4})
	if err := s.Reload(Config{Workers: 3, Queue: 4}); err != nil {
		t.Fatal(err)
	}
	ran := make(chan struct{})
	if err := s.Submit(context.Background(), func(context.Context) error { close(ran); return nil }); err != nil {
		t.Fatal(err)
	}
	<-ran
	_ = s.Shutdown(context.Background())
}
