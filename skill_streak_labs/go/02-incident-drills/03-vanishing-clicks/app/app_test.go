package app

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCounter_SequentialIncrementsAndFlush(t *testing.T) {
	sink := NewMemorySink()
	c := NewCounter(sink)
	for i := 0; i < 5; i++ {
		c.Inc("spring-sale")
	}
	c.Inc("newsletter")

	if got := c.Snapshot()["spring-sale"]; got != 5 {
		t.Fatalf("snapshot = %d, want 5", got)
	}
	if err := c.Flush(); err != nil {
		t.Fatal(err)
	}
	if got := sink.Total("spring-sale"); got != 5 {
		t.Fatalf("sink total = %d, want 5", got)
	}
	if got := len(c.Snapshot()); got != 0 {
		t.Fatalf("counter not reset after flush: %d keys", got)
	}
}

func TestHandler_AcceptsClick(t *testing.T) {
	c := NewCounter(NewMemorySink())
	rec := httptest.NewRecorder()
	c.Handler().ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/click?campaign=spring-sale", nil))
	if rec.Code != http.StatusAccepted {
		t.Fatalf("status = %d, want 202", rec.Code)
	}
	if got := c.Snapshot()["spring-sale"]; got != 1 {
		t.Fatalf("count = %d, want 1", got)
	}
}

func TestHandler_RejectsMissingCampaign(t *testing.T) {
	c := NewCounter(NewMemorySink())
	rec := httptest.NewRecorder()
	c.Handler().ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/click", nil))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", rec.Code)
	}
}
