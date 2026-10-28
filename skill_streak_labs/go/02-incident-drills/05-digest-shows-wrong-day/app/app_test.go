package app

import (
	"testing"
	"time"
	_ "time/tzdata"
)

func at(s string) time.Time {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestBuildSummary_UTCUser(t *testing.T) {
	st := NewStore()
	st.Add(Event{UserID: "u1", Kind: "lesson", At: at("2026-10-26T10:00:00Z")})
	st.Add(Event{UserID: "u1", Kind: "lesson", At: at("2026-10-26T23:59:59Z")})
	st.Add(Event{UserID: "u1", Kind: "review", At: at("2026-10-27T01:00:00Z")})
	st.Add(Event{UserID: "u1", Kind: "review", At: at("2026-10-25T23:00:00Z")})

	svc := NewService(st, func() time.Time { return at("2026-10-27T02:00:00Z") })
	sum, err := svc.BuildSummary(User{ID: "u1", TZ: "UTC"})
	if err != nil {
		t.Fatal(err)
	}
	if sum.Date != "2026-10-26" {
		t.Fatalf("date = %s, want 2026-10-26", sum.Date)
	}
	if sum.Total != 2 || sum.ByKind["lesson"] != 2 {
		t.Fatalf("summary = %+v, want 2 lessons", sum)
	}
}

func TestBuildSummary_UnknownTZ(t *testing.T) {
	svc := NewService(NewStore(), time.Now)
	if _, err := svc.BuildSummary(User{ID: "u1", TZ: "Mars/Olympus"}); err == nil {
		t.Fatal("want error for unknown tz")
	}
}

func TestRunDaily_SendsOnePerUser(t *testing.T) {
	svc := NewService(NewStore(), func() time.Time { return at("2026-10-27T02:00:00Z") })
	sent := 0
	errs := svc.RunDaily([]User{{ID: "a", TZ: "UTC"}, {ID: "b", TZ: "Europe/London"}}, func(User, Summary) error {
		sent++
		return nil
	})
	if len(errs) != 0 || sent != 2 {
		t.Fatalf("sent=%d errs=%v", sent, errs)
	}
}
