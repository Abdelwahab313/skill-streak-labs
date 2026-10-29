package day

import (
	"encoding/json"
	"os"
	"testing"
	"time"
)

// api/testdata/learner-day.json is written by packages/core/scripts/learner-day.ts from
// its own hand table; core's day.test.ts reads the same file (014 SC-009).
type row struct {
	Zone      string `json:"zone"`
	Instant   string `json:"instant"`
	Day       string `json:"day"`
	NextStart string `json:"nextStart"`
}

func TestFixture(t *testing.T) {
	raw, err := os.ReadFile("../../testdata/learner-day.json")
	if err != nil {
		t.Fatal(err)
	}
	var rows []row
	if err := json.Unmarshal(raw, &rows); err != nil {
		t.Fatal(err)
	}
	if len(rows) < 40 {
		t.Fatalf("%d fixture rows, want at least 40", len(rows))
	}
	for _, r := range rows {
		loc, err := time.LoadLocation(r.Zone)
		if err != nil {
			t.Fatal(err)
		}
		at, err := time.Parse(time.RFC3339, r.Instant)
		if err != nil {
			t.Fatal(err)
		}
		want, err := time.Parse(time.RFC3339, r.NextStart)
		if err != nil {
			t.Fatal(err)
		}
		if got := LearnerDay(at, loc); got != r.Day {
			t.Errorf("%s %s: LearnerDay = %s, want %s", r.Zone, r.Instant, got, r.Day)
		}
		next, _ := time.Parse(time.DateOnly, r.Day)
		if got := Start(next.AddDate(0, 0, 1).Format(time.DateOnly), loc); !got.Equal(want) {
			t.Errorf("%s %s: Start(day after %s) = %s, want %s", r.Zone, r.Instant, r.Day, got.UTC().Format(time.RFC3339), r.NextStart)
		}
		if got := LearnerDay(want, loc); got == r.Day {
			t.Errorf("%s: %s is still %s at its next start", r.Zone, r.NextStart, r.Day)
		}
		if got := LearnerDay(want.Add(-time.Millisecond), loc); got != r.Day {
			t.Errorf("%s: one ms before %s is %s, want %s", r.Zone, r.NextStart, got, r.Day)
		}
	}
}

func TestMinuteOfDay(t *testing.T) {
	berlin, _ := time.LoadLocation("Europe/Berlin")
	for _, c := range []struct {
		clock string
		want  int
	}{{"04:00", 0}, {"19:00", 900}, {"23:59", 1199}, {"00:30", 1230}, {"03:59", 1439}} {
		at, _ := time.ParseInLocation("2006-01-02 15:04", "2026-11-10 "+c.clock, berlin)
		if got := MinuteOfDay(at.Hour()*60 + at.Minute()); got != c.want {
			t.Errorf("%s: MinuteOfDay = %d, want %d", c.clock, got, c.want)
		}
	}
}
