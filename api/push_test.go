package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

// fakeExpo records every message sent and answers with the configured status and tickets.
type fakeExpo struct {
	*httptest.Server
	mu     sync.Mutex
	sent   []pushMessage
	auth   []string
	status int
	ticket pushTicket
}

func newFakeExpo(t *testing.T) *fakeExpo {
	t.Helper()
	f := &fakeExpo{status: http.StatusOK, ticket: pushTicket{Status: "ok", ID: "ticket-1"}}
	f.Server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var msgs []pushMessage
		json.NewDecoder(r.Body).Decode(&msgs)
		f.mu.Lock()
		defer f.mu.Unlock()
		f.sent = append(f.sent, msgs...)
		f.auth = append(f.auth, r.Header.Get("Authorization"))
		if f.status != http.StatusOK {
			w.WriteHeader(f.status)
			return
		}
		tickets := make([]pushTicket, len(msgs))
		for i := range tickets {
			tickets[i] = f.ticket
		}
		json.NewEncoder(w).Encode(map[string]any{"data": tickets})
	}))
	t.Cleanup(f.Close)
	return f
}

func (f *fakeExpo) take() []pushMessage {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := f.sent
	f.sent = nil
	return out
}

func (f *fakeExpo) set(status int, ticket pushTicket) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.status, f.ticket = status, ticket
}

func sendRow(t *testing.T, install, day string) (status string, attempts int, ticket *string) {
	t.Helper()
	err := testPool.QueryRow(context.Background(),
		"SELECT status, attempts, ticket FROM push_send WHERE install_id = $1 AND local_day = $2", install, day).Scan(&status, &attempts, &ticket)
	if err != nil {
		t.Fatalf("push_send %s %s: %v", install, day, err)
	}
	return
}

// TestPush: 004 SC-005 and FR-009 against a fake Expo Push Service.
func TestPush(t *testing.T) {
	h, f, s := newTestAPIConfig(t, config{})
	expo := newFakeExpo(t)
	s.push = expoSender{url: expo.URL, token: "expo-token", client: &http.Client{Timeout: time.Second}}
	clock := time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC) // 12:00 in UTC, before the 19:00 default
	s.now = func() time.Time { return clock }
	const today = "2026-12-06"

	type pair struct{ learner, a, b, tokA, tokB string }
	newPair := func(t *testing.T) pair {
		p := pair{learner: newID(), a: newID(), b: newID()}
		p.tokA = signUp(t, h, f, p.learner, p.a)
		p.tokB = signUp(t, h, f, p.learner, p.b)
		for install, token := range map[string]string{p.a: "ExponentPushToken[A-" + p.a + "]", p.b: "ExponentPushToken[B-" + p.b + "]"} {
			res := postInstall(t, h, map[string]any{"install_id": install, "days": []any{}, "signals": []any{},
				"push": map[string]any{"token": token, "platform": "android", "time_zone": "UTC"}})
			if res.status != http.StatusOK {
				t.Fatalf("register %s: %d %s", install, res.status, res.raw)
			}
		}
		return p
	}
	doneOn := func(install, localDay string) map[string]any {
		batch := emptyBatch(install)
		at := clock.Add(-time.Hour).UnixMilli()
		batch["sessions"] = []any{map[string]any{"id": newID(), "local_day": localDay, "card_ids": []string{"c"}, "created_at": at, "done_at": at, "time_zone": "UTC"}}
		return batch
	}

	t.Run("B finishes today: exactly one cancel to A, none to B, none again", func(t *testing.T) {
		clock = time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
		p := newPair(t)
		expo.take()
		mustSync(t, h, p.tokB, doneOn(p.b, today))
		sent := expo.take()
		if len(sent) != 1 {
			t.Fatalf("sent %d messages, want 1: %+v", len(sent), sent)
		}
		m := sent[0]
		if m.To != "ExponentPushToken[A-"+p.a+"]" || m.Data["kind"] != "day_done" || m.Data["local_day"] != today || !m.ContentAvailable || m.TTL != 21600 {
			t.Errorf("message = %+v", m)
		}
		if st, n, ticket := sendRow(t, p.a, today); st != "sent" || n != 1 || ticket == nil || *ticket != "ticket-1" {
			t.Errorf("row = %s %d %v", st, n, ticket)
		}
		mustSync(t, h, p.tokB, doneOn(p.b, today))
		if sent := expo.take(); len(sent) != 0 {
			t.Errorf("second sync sent %d", len(sent))
		}
		if expo.auth[len(expo.auth)-1] != "Bearer expo-token" {
			t.Errorf("auth header = %q", expo.auth[len(expo.auth)-1])
		}
	})

	t.Run("no cancel when A already finished today, or its reminder time has passed, or reminders are off", func(t *testing.T) {
		clock = time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
		p := newPair(t)
		mustSync(t, h, p.tokA, doneOn(p.a, today))
		expo.take()
		mustSync(t, h, p.tokB, doneOn(p.b, today))
		if sent := expo.take(); len(sent) != 0 {
			t.Errorf("A done: sent %d", len(sent))
		}

		q := newPair(t)
		clock = time.Date(2026, 12, 6, 19, 30, 0, 0, time.UTC)
		expo.take()
		mustSync(t, h, q.tokB, doneOn(q.b, today))
		if sent := expo.take(); len(sent) != 0 {
			t.Errorf("after 19:00: sent %d", len(sent))
		}

		r := newPair(t)
		clock = time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
		off := emptyBatch(r.a)
		off["reminder"] = map[string]any{"on": false, "minute": 1140}
		mustSync(t, h, r.tokA, off)
		expo.take()
		mustSync(t, h, r.tokB, doneOn(r.b, today))
		if sent := expo.take(); len(sent) != 0 {
			t.Errorf("reminders off: sent %d", len(sent))
		}
	})

	t.Run("a failed send is retried once on the next sync, then left to A's own sync", func(t *testing.T) {
		clock = time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
		p := newPair(t)
		expo.take()
		expo.set(http.StatusInternalServerError, pushTicket{})
		mustSync(t, h, p.tokB, doneOn(p.b, today))
		if len(expo.take()) != 1 {
			t.Fatal("first attempt not made")
		}
		if st, n, _ := sendRow(t, p.a, today); st != "pending" || n != 1 {
			t.Fatalf("after failure: %s %d", st, n)
		}
		mustSync(t, h, p.tokB, emptyBatch(p.b))
		if len(expo.take()) != 1 {
			t.Fatal("retry not made")
		}
		if st, n, _ := sendRow(t, p.a, today); st != "failed" || n != 2 {
			t.Errorf("after retry: %s %d", st, n)
		}
		mustSync(t, h, p.tokB, emptyBatch(p.b))
		if len(expo.take()) != 0 {
			t.Error("a third attempt was made")
		}
		expo.set(http.StatusOK, pushTicket{Status: "ok", ID: "ticket-1"})
	})

	t.Run("a pending send for a past day becomes obsolete; A's own sync obsoletes its rows", func(t *testing.T) {
		clock = time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
		p := newPair(t)
		expo.set(http.StatusInternalServerError, pushTicket{})
		mustSync(t, h, p.tokB, doneOn(p.b, today))
		expo.set(http.StatusOK, pushTicket{Status: "ok", ID: "ticket-1"})
		expo.take()
		clock = time.Date(2026, 12, 7, 12, 0, 0, 0, time.UTC)
		mustSync(t, h, p.tokB, emptyBatch(p.b))
		if len(expo.take()) != 0 {
			t.Error("sent for a past day")
		}
		if st, _, _ := sendRow(t, p.a, today); st != "obsolete" {
			t.Errorf("status = %s", st)
		}

		q := newPair(t)
		clock = time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
		expo.set(http.StatusInternalServerError, pushTicket{})
		mustSync(t, h, q.tokB, doneOn(q.b, today))
		expo.set(http.StatusOK, pushTicket{Status: "ok", ID: "ticket-1"})
		mustSync(t, h, q.tokA, emptyBatch(q.a))
		if st, _, _ := sendRow(t, q.a, today); st != "obsolete" {
			t.Errorf("A synced itself: status = %s", st)
		}
	})

	t.Run("DeviceNotRegistered disables the token and fails the send", func(t *testing.T) {
		clock = time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
		p := newPair(t)
		t.Cleanup(func() { expo.set(http.StatusOK, pushTicket{Status: "ok", ID: "ticket-1"}) })
		bad := pushTicket{Status: "error", Message: "not registered"}
		bad.Details.Error = "DeviceNotRegistered"
		expo.set(http.StatusOK, bad)
		mustSync(t, h, p.tokB, doneOn(p.b, today))
		if st, _, _ := sendRow(t, p.a, today); st != "failed" {
			t.Errorf("status = %s", st)
		}
		var disabled bool
		if err := testPool.QueryRow(context.Background(), "SELECT disabled_at IS NOT NULL FROM push_token WHERE install_id = $1", p.a).Scan(&disabled); err != nil {
			t.Fatal(err)
		}
		if !disabled {
			t.Error("token not disabled")
		}
	})
}

func TestPushOffSender(t *testing.T) {
	if _, ok := newPushSender(config{PushProvider: "off"}).(offSender); !ok {
		t.Error("PUSH_PROVIDER=off does not select offSender")
	}
	if e, ok := newPushSender(config{ExpoAccessToken: "x"}).(expoSender); !ok || e.url != expoPushURL || e.token != "x" {
		t.Error("default is not Expo")
	}
}
