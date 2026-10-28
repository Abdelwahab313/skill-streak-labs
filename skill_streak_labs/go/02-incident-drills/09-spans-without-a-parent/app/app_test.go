package app

import (
	"context"
	"sync"
	"testing"
	"time"
)

type fakeMailer struct {
	mu   sync.Mutex
	sent []string
}

func (m *fakeMailer) Send(_ context.Context, to, _ string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.sent = append(m.sent, to)
	return nil
}

type fakeAudit struct {
	mu     sync.Mutex
	events []string
}

func (a *fakeAudit) Record(_ context.Context, event, _ string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.events = append(a.events, event)
	return nil
}

type fixture struct {
	tr     *Tracer
	bg     *Dispatcher
	mailer *fakeMailer
	audit  *fakeAudit
	svc    *OrderService
}

func newFixture() *fixture {
	f := &fixture{tr: NewTracer(), bg: NewDispatcher(context.Background(), 5*time.Second), mailer: &fakeMailer{}, audit: &fakeAudit{}}
	f.svc = NewOrderService(f.tr, f.bg, f.mailer, f.audit)
	return f
}

func TestCreateOrder_DBSpanIsChildOfRequest(t *testing.T) {
	f := newFixture()
	if err := f.svc.CreateOrder(context.Background(), Order{ID: "ord_1", CustomerEmail: "a@x.io", TotalCents: 1200}); err != nil {
		t.Fatal(err)
	}
	f.bg.Wait()
	root, ok1 := f.tr.ByName("orders.create")
	db, ok2 := f.tr.ByName("db.insert_order")
	if !ok1 || !ok2 {
		t.Fatalf("missing spans: %+v", f.tr.Finished())
	}
	if db.TraceID != root.TraceID || db.ParentID != root.SpanID {
		t.Fatalf("db span %+v not a child of %+v", db, root)
	}
}

func TestCreateOrder_SendsEmailAndAudit(t *testing.T) {
	f := newFixture()
	_ = f.svc.CreateOrder(context.Background(), Order{ID: "ord_2", CustomerEmail: "b@x.io", TotalCents: 500})
	f.bg.Wait()
	if len(f.mailer.sent) != 1 || len(f.audit.events) != 1 {
		t.Fatalf("sent=%v audit=%v", f.mailer.sent, f.audit.events)
	}
	if _, ok := f.tr.ByName("email.send"); !ok {
		t.Fatal("email.send span missing")
	}
}

func TestCreateOrder_RejectsInvalid(t *testing.T) {
	f := newFixture()
	if err := f.svc.CreateOrder(context.Background(), Order{ID: "ord_3"}); err == nil {
		t.Fatal("want error")
	}
}
