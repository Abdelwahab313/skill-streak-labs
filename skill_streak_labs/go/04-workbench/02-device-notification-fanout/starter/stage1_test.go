package notify

import (
	"context"
	"errors"
	"slices"
	"testing"
)

func TestStage1_FanOutReachesAllDevices(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{Concurrency: 4})
	mustRegister(t, s, "u1", "t1", "t2", "t3")
	mustRegister(t, s, "u2", "t4")
	r, err := s.Send(context.Background(), note("n1", "u1"))
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{Delivered: 3})
	for _, tok := range []string{"t1", "t2", "t3"} {
		if p.Calls(tok) != 1 {
			t.Fatalf("%s called %d times, want 1", tok, p.Calls(tok))
		}
	}
	if p.Calls("t4") != 0 {
		t.Fatal("u2's device received u1's notification")
	}
}

func TestStage1_SendToUsers(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{Concurrency: 4})
	mustRegister(t, s, "u1", "t1", "t2")
	mustRegister(t, s, "u2", "t3")
	mustRegister(t, s, "u3", "t4")
	r, err := s.SendToUsers(context.Background(), []string{"u1", "u2"}, note("n1", ""))
	if err != nil {
		t.Fatalf("SendToUsers: %v", err)
	}
	wantReport(t, r, Report{Delivered: 3})
	if p.Calls("t4") != 0 {
		t.Fatal("u3 was not in the audience")
	}
}

func TestStage1_TokenReassignedToNewUser(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{})
	mustRegister(t, s, "u1", "shared")
	mustRegister(t, s, "u2", "shared")
	if got := s.Devices("u1"); len(got) != 0 {
		t.Fatalf("Devices(u1) = %v, want empty after token moved to u2", got)
	}
	if got := s.Devices("u2"); !slices.Equal(got, []string{"shared"}) {
		t.Fatalf("Devices(u2) = %v, want [shared]", got)
	}
	r, err := s.Send(context.Background(), note("n1", "u1"))
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	wantReport(t, r, Report{})
	if p.TotalCalls() != 0 {
		t.Fatal("old owner still reached the reassigned device")
	}
}

func TestStage1_DuplicateRegistrationIsIdempotent(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{})
	mustRegister(t, s, "u1", "t1", "t1", "t1")
	if got := s.Devices("u1"); !slices.Equal(got, []string{"t1"}) {
		t.Fatalf("Devices = %v, want [t1]", got)
	}
	r, _ := s.Send(context.Background(), note("n1", "u1"))
	wantReport(t, r, Report{Delivered: 1})
}

func TestStage1_Unregister(t *testing.T) {
	p := newFakeProvider(nil)
	s := New(p, newFakeClock(), Config{})
	mustRegister(t, s, "u1", "t1", "t2")
	if err := s.UnregisterDevice("t1"); err != nil {
		t.Fatalf("UnregisterDevice: %v", err)
	}
	if err := s.UnregisterDevice("t1"); !errors.Is(err, ErrUnknownToken) {
		t.Fatalf("second unregister err = %v, want ErrUnknownToken", err)
	}
	r, _ := s.Send(context.Background(), note("n1", "u1"))
	wantReport(t, r, Report{Delivered: 1})
	if p.Calls("t1") != 0 {
		t.Fatal("unregistered token still received a send")
	}
}

func TestStage1_InvalidArguments(t *testing.T) {
	s := New(newFakeProvider(nil), newFakeClock(), Config{})
	if err := s.RegisterDevice("", "t1"); !errors.Is(err, ErrInvalidArgument) {
		t.Fatalf("empty user err = %v", err)
	}
	if err := s.RegisterDevice("u1", ""); !errors.Is(err, ErrInvalidArgument) {
		t.Fatalf("empty token err = %v", err)
	}
	if _, err := s.Send(context.Background(), note("", "u1")); !errors.Is(err, ErrInvalidArgument) {
		t.Fatalf("empty notification ID err = %v", err)
	}
}
