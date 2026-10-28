package processor

import (
	"bytes"
	"context"
	"log/slog"
	"strings"
	"testing"
)

type ok struct{}

func (ok) Reserve(context.Context, Order) error        { return nil }
func (ok) Capture(context.Context, Order) error        { return nil }
func (ok) OrderConfirmed(context.Context, Order) error { return nil }

func TestProcessCountsAndLogs(t *testing.T) {
	var buf bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&buf, &slog.HandlerOptions{Level: slog.LevelInfo}))
	p := New(ok{}, ok{}, ok{}, logger)

	for _, id := range []string{"o1", "o2"} {
		if err := p.Process(context.Background(), Order{ID: id, CustomerID: "c1", TotalCents: 4999}); err != nil {
			t.Fatal(err)
		}
	}

	if got := p.processed.Total(); got != 2 {
		t.Fatalf("orders_processed_total = %v, want 2", got)
	}
	if !strings.Contains(buf.String(), `"msg":"order processed"`) {
		t.Fatalf("missing completion log:\n%s", buf.String())
	}
}
